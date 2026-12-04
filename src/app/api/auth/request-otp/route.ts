import { NextResponse } from 'next/server';
import { findBuyerByEmail } from '@/lib/serverBuyerStore';
import { ensureAuthUser } from '@/lib/supabaseServer';
import { getClientIp } from '@/lib/adminAuth';

/**
 * Langkah 1 login pembeli:
 * - Pastikan email terdaftar sebagai pembeli (whitelist dari webhook Lynk.id).
 * - Pastikan akun Supabase Auth untuk email tsb ada.
 * Setelah itu browser memanggil supabase.auth.signInWithOtp() untuk mengirim kode ke email.
 */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 10;

declare global {
  var __otpRequestLog: Map<string, { count: number; firstAt: number }> | undefined;
}

function isRateLimited(ip: string): boolean {
  if (!globalThis.__otpRequestLog) globalThis.__otpRequestLog = new Map();
  const map = globalThis.__otpRequestLog;
  const now = Date.now();
  const rec = map.get(ip);
  if (!rec || now - rec.firstAt > WINDOW_MS) {
    map.set(ip, { count: 1, firstAt: now });
    return false;
  }
  rec.count += 1;
  return rec.count > MAX_REQUESTS;
}

export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    if (isRateLimited(getClientIp(request))) {
      return NextResponse.json(
        { success: false, error: 'too_many_requests', message: 'Terlalu banyak permintaan. Coba lagi dalam beberapa menit.' },
        { status: 429, headers }
      );
    }

    const body = await request.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: 'invalid_email', message: 'Format email tidak valid.' },
        { status: 400, headers }
      );
    }

    const buyer = await findBuyerByEmail(email);
    if (!buyer) {
      return NextResponse.json(
        {
          success: false,
          error: 'not_purchased',
          message: `Email ${email} belum tercatat dalam sistem pembelian Lynk.id kami.`
        },
        { status: 404, headers }
      );
    }

    const ensured = await ensureAuthUser(email);
    if (!ensured.ok) {
      return NextResponse.json(
        {
          success: false,
          error: ensured.error === 'not_configured' ? 'auth_not_configured' : 'server_error',
          message: 'Layanan login sedang bermasalah. Silakan coba lagi sebentar lagi.'
        },
        { status: 503, headers }
      );
    }

    return NextResponse.json({ success: true }, { headers });
  } catch (err) {
    console.error('[Request OTP Error]:', err);
    return NextResponse.json(
      { success: false, error: 'server_error', message: 'Terjadi kesalahan pada server.' },
      { status: 500, headers }
    );
  }
}
