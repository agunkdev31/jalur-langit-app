import { NextResponse } from 'next/server';
import { isAdminRequest, adminUnauthorizedResponse } from '@/lib/adminAuth';
import { getSupabaseAdmin } from '@/lib/supabaseServer';

/**
 * Diagnostik konfigurasi login (khusus admin). Hanya menampilkan ada/tidaknya env,
 * TIDAK pernah menampilkan nilainya.
 */
export async function GET(request: Request) {
  if (!isAdminRequest(request)) return adminUnauthorizedResponse();

  const has = (name: string) => Boolean(process.env[name]);
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: has('NEXT_PUBLIC_SUPABASE_URL'),
    SUPABASE_URL: has('SUPABASE_URL'),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: has('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: has('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
    SUPABASE_SERVICE_ROLE_KEY: has('SUPABASE_SERVICE_ROLE_KEY'),
    SUPABASE_SECRET_KEY: has('SUPABASE_SECRET_KEY'),
  };

  const urlValue = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const urlFormatOk = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(urlValue.trim());

  // Uji koneksi ke Supabase Auth dengan kunci rahasia (baca 1 user saja)
  let adminApi: { ok: boolean; message: string } = { ok: false, message: 'Klien admin tidak dibuat (env kurang).' };
  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1 });
      adminApi = error
        ? { ok: false, message: `${error.status ?? ''} ${error.message}`.trim() }
        : { ok: true, message: 'Terhubung ke Supabase Auth.' };
    } catch (err) {
      adminApi = { ok: false, message: err instanceof Error ? err.message : 'Gagal terhubung.' };
    }
  }

  return NextResponse.json(
    {
      env,
      urlFormatOk,
      urlHint: urlValue ? `${urlValue.slice(0, 12)}...${urlValue.slice(-12)}` : null,
      adminApi,
      vercelEnv: process.env.VERCEL_ENV || 'local',
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
