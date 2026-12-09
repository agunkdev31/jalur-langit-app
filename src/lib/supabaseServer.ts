// Modul khusus server: jangan diimpor dari komponen client (memakai service role key).
import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Env server:
 *   NEXT_PUBLIC_SUPABASE_URL (atau SUPABASE_URL)            URL project Supabase
 *   SUPABASE_SERVICE_ROLE_KEY (atau SUPABASE_SECRET_KEY)    kunci rahasia (HANYA di server)
 * Nama alternatif mengikuti env bawaan integrasi Supabase di Vercel Marketplace.
 */

let adminClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    console.error(
      `[Supabase] Env server belum lengkap: URL ${url ? 'ada' : 'TIDAK ADA'}, kunci rahasia ${key ? 'ada' : 'TIDAK ADA'}.`
    );
    return null;
  }
  if (!adminClient) {
    adminClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

export type VerifiedUser = { email: string; userId: string };

/**
 * Verifikasi `Authorization: Bearer <access_token>` dari sesi Supabase pembeli.
 * Mengembalikan email yang sudah diverifikasi lewat OTP, atau null.
 */
export async function getVerifiedUser(request: Request): Promise<VerifiedUser | null> {
  const auth = request.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;

  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase.auth.getUser(token);
    const email = data?.user?.email;
    if (error || !email) return null;
    return { email: email.toLowerCase(), userId: data.user.id };
  } catch (err) {
    console.warn('[Supabase] Gagal memverifikasi token:', err);
    return null;
  }
}

/**
 * Pastikan pembeli punya akun di Supabase Auth (signup publik dimatikan,
 * jadi akun hanya dibuat server untuk email yang sudah membeli).
 */
export async function ensureAuthUser(email: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { ok: false, error: 'not_configured' };

  const { error } = await supabase.auth.admin.createUser({ email, email_confirm: true });
  if (!error) return { ok: true };

  // Akun sudah ada -> aman
  const msg = (error.message || '').toLowerCase();
  if (
    error.status === 422 ||
    (error as { code?: string }).code === 'email_exists' ||
    msg.includes('already') ||
    msg.includes('registered') ||
    msg.includes('exists')
  ) {
    return { ok: true };
  }

  console.error('[Supabase] Gagal membuat akun auth pembeli:', error.message);
  return { ok: false, error: 'create_failed' };
}
