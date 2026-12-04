import { createHash, timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { addOrUpdateBuyer, determineTierFromLynkData, findBuyerByEmail } from '@/lib/serverBuyerStore';
import { isAdminRequest } from '@/lib/adminAuth';
import { AuthUser, TIER_CONFIG, UserTier } from '@/types/auth';

/**
 * Endpoint Webhook Lynk.id Otomatis:
 * URL: https://jalur-langit-app.vercel.app/api/webhook/lynkid
 *
 * Keamanan:
 * - Setiap webhook dari Lynk.id membawa header `X-Lynk-Signature`
 *   = sha256_hex(grandTotal + refId + message_id + MERCHANT_KEY).
 * - MERCHANT_KEY diambil dari dashboard Lynk.id (muncul setelah URL webhook disimpan)
 *   dan diisi di Environment Variable `LYNK_MERCHANT_KEY`.
 * - Webhook tanpa signature valid DITOLAK, kecuali dikirim admin yang login
 *   (tombol simulasi di Panel Admin) atau dengan `Authorization: Bearer ADMIN_API_SECRET`.
 *
 * Alur:
 * 1. Pembeli membeli paket di Lynk.id.
 * 2. Lynk.id mengirim HTTP POST ke URL ini dengan rincian pembelian.
 * 3. Server memverifikasi signature, lalu mendeteksi paketnya (Starter/Ultimate/VIP).
 * 4. Pembeli otomatis tercatat di Whitelist Server (tier tidak pernah diturunkan).
 */

const TIER_RANK: Record<UserTier, number> = { starter: 1, ultimate: 2, vip: 3 };
const UNPAID_STATUSES = ['pending', 'failed', 'failure', 'expired', 'cancelled', 'canceled', 'unpaid', 'refunded', 'void'];

export async function GET() {
  return NextResponse.json({
    status: 'online',
    service: 'Lynk.id Automatic Access Webhook - Jalur Langit PWA',
    timestamp: new Date().toISOString(),
    message: 'Webhook endpoint aktif dan siap menerima data pembelian dari Lynk.id.'
  });
}

type Json = Record<string, unknown>;

function get(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const key of path.split('.')) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) {
      cur = cur[Number(key)];
    } else if (typeof cur === 'object') {
      cur = (cur as Json)[key];
    } else {
      return undefined;
    }
  }
  return cur;
}

/** Ambil nilai pertama yang berupa string/angka tidak kosong dari daftar path. */
function pick(obj: unknown, paths: string[]): string | undefined {
  for (const p of paths) {
    const v = get(obj, p);
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  }
  return undefined;
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim().toLowerCase(), 'utf8');
  const bufB = Buffer.from(b.trim().toLowerCase(), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** Verifikasi `X-Lynk-Signature` sesuai dokumentasi Lynk.id. */
function verifyLynkSignature(payload: unknown, received: string | null, merchantKey: string): boolean {
  if (!received || !merchantKey) return false;

  const refId = pick(payload, ['data.message_data.refId']);
  const messageId = pick(payload, ['data.message_id']);
  const rawAmount = get(payload, 'data.message_data.totals.grandTotal');
  if (!refId || !messageId || rawAmount === undefined || rawAmount === null) return false;

  // Toleransi format angka (mis. 149000 vs "149000" vs 149000.0)
  const amountCandidates = new Set<string>([String(rawAmount)]);
  const numeric = Number(rawAmount);
  if (Number.isFinite(numeric)) {
    amountCandidates.add(String(numeric));
    if (Number.isInteger(numeric)) amountCandidates.add(numeric.toFixed(0));
  }

  for (const amount of amountCandidates) {
    const expected = createHash('sha256')
      .update(amount + refId + messageId + merchantKey)
      .digest('hex');
    if (safeEqualHex(expected, received)) return true;
  }
  return false;
}

function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!domain) return '***';
  return `${user.slice(0, 2)}***@${domain}`;
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    let payload: Json = {};
    try {
      const parsed = JSON.parse(rawBody || '{}');
      if (parsed && typeof parsed === 'object') payload = parsed as Json;
    } catch {
      return NextResponse.json({ success: false, error: 'invalid_json' }, { status: 400 });
    }

    // 0. Tombol "Test URL" / ping dari Lynk.id: balas 200 tanpa mengubah data apa pun
    const eventName = String(payload.event ?? payload.type ?? payload.action ?? '').toLowerCase();
    if (eventName === 'test' || eventName === 'ping' || payload.is_test === true) {
      return NextResponse.json({
        success: true,
        message: 'Lynk.id Webhook Test Ping berhasil diterima dengan baik (HTTP 200 OK).'
      });
    }

    // Email pembeli (hanya dari field pelanggan yang jelas, tanpa menebak dari seluruh payload)
    const email = (pick(payload, [
      'data.message_data.customer.email',
      'data.customer.email',
      'customer.email',
      'customer_email',
      'buyer_email',
      'email',
      'data.email'
    ]) || '').toLowerCase();

    // Payload tanpa email pembeli (mis. tombol "Test URL"): tidak ada yang diproses, balas 200
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({
        success: true,
        processed: false,
        message: 'Webhook URL terverifikasi aktif. Payload tidak berisi email pembeli, tidak ada akses yang diberikan.'
      });
    }

    // 1. Autentikasi: signature Lynk.id ATAU admin (simulasi Panel Admin / skrip)
    const merchantKey = (process.env.LYNK_MERCHANT_KEY || '').trim();
    const signature = request.headers.get('x-lynk-signature');
    const signatureValid = verifyLynkSignature(payload, signature, merchantKey);
    const isAdmin = isAdminRequest(request);

    if (!signatureValid && !isAdmin) {
      if (!merchantKey) {
        console.error('[Lynk.id Webhook] LYNK_MERCHANT_KEY belum diisi; webhook ditolak.');
        return NextResponse.json(
          {
            success: false,
            error: 'webhook_not_configured',
            message: 'Webhook belum dikonfigurasi di server (LYNK_MERCHANT_KEY).'
          },
          { status: 503 }
        );
      }
      console.warn(`[Lynk.id Webhook] Signature tidak valid ditolak (header ${signature ? 'ada' : 'tidak ada'}).`);
      return NextResponse.json(
        { success: false, error: 'invalid_signature', message: 'Signature webhook tidak valid.' },
        { status: 401 }
      );
    }

    // 2. Abaikan transaksi yang belum/tidak lunas
    const status = (pick(payload, [
      'data.message_data.status',
      'data.message_data.payment_status',
      'data.status',
      'status',
      'payment_status'
    ]) || '').toLowerCase();
    if (status && UNPAID_STATUSES.includes(status)) {
      console.log(`[Lynk.id Webhook] Diabaikan: status transaksi "${status}".`);
      return NextResponse.json({
        success: true,
        processed: false,
        message: `Transaksi berstatus "${status}" tidak memberikan akses.`
      });
    }

    // 3. Nama, produk, harga
    const name =
      pick(payload, [
        'data.message_data.customer.name',
        'data.customer.name',
        'customer.name',
        'customer_name',
        'buyer_name',
        'name'
      ]) || email.split('@')[0];

    const productName =
      pick(payload, [
        'data.message_data.items.0.title',
        'data.message_data.items.0.name',
        'items.0.title',
        'items.0.name',
        'product_name',
        'item_name'
      ]) || '';

    const amount =
      Number(
        pick(payload, [
          'data.message_data.totals.grandTotal',
          'data.message_data.totals.totalPrice',
          'data.message_data.items.0.price',
          'amount',
          'price',
          'total',
          'items.0.price'
        ])
      ) || 0;

    const purchasedTier = determineTierFromLynkData(productName, amount);

    // 4. Jangan pernah menurunkan tier (mis. pembeli VIP membeli paket Starter / webhook lama terkirim ulang)
    const existing = await findBuyerByEmail(email);
    const tier: UserTier =
      existing && TIER_RANK[existing.tier] > TIER_RANK[purchasedTier] ? existing.tier : purchasedTier;

    const orderId =
      pick(payload, ['data.message_data.refId', 'data.message_id', 'order_id', 'invoice_number', 'id']) ||
      `LYNK-AUTO-${Date.now().toString().slice(-6)}`;

    const newBuyer: AuthUser = {
      email,
      name: String(name),
      tier,
      tierLabel: TIER_CONFIG[tier].name,
      purchasedAt: existing?.purchasedAt || new Date().toISOString(),
      orderId: String(orderId)
    };

    const savedBuyer = await addOrUpdateBuyer(newBuyer);

    console.log(
      `[Lynk.id Webhook Sukses] ${maskEmail(email)} -> ${tier}` +
        `${tier !== purchasedTier ? ` (pembelian ${purchasedTier}, tier dipertahankan)` : ''}` +
        ` via ${signatureValid ? 'signature' : 'admin'}`
    );

    return NextResponse.json({
      success: true,
      message: `Alhamdulillah! Akses ${TIER_CONFIG[tier].name} untuk ${email} berhasil diaktifkan otomatis.`,
      buyer: savedBuyer
    });
  } catch (err: unknown) {
    console.error('[Lynk.id Webhook Error]:', err);
    return NextResponse.json(
      {
        success: false,
        error: 'server_error',
        message: 'Terjadi kesalahan saat memproses webhook Lynk.id.'
      },
      { status: 500 }
    );
  }
}
