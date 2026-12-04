import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_OPTIONS,
  ADMIN_SESSION_COOKIE,
  clearLoginFailures,
  createAdminSessionToken,
  getAdminConfig,
  getAdminSession,
  getClientIp,
  loginBlockedSeconds,
  recordLoginFailure,
  verifyAdminCredentials,
} from '@/lib/adminAuth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** Cek status sesi admin saat ini. */
export async function GET(request: Request) {
  const session = getAdminSession(request);
  return NextResponse.json(
    {
      success: true,
      authenticated: session !== null,
      email: session?.email ?? null,
      configured: getAdminConfig() !== null,
    },
    { headers: NO_STORE }
  );
}

/** Login admin: verifikasi email + password + PIN di server, lalu set cookie sesi httpOnly. */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const blocked = loginBlockedSeconds(ip);
  if (blocked > 0) {
    return NextResponse.json(
      {
        success: false,
        error: 'too_many_attempts',
        message: `Terlalu banyak percobaan login. Coba lagi dalam ${Math.ceil(blocked / 60)} menit.`,
      },
      { status: 429, headers: { ...NO_STORE, 'Retry-After': String(blocked) } }
    );
  }

  const body = await request.json().catch(() => ({}));
  const email = typeof body.email === 'string' ? body.email : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const pin = typeof body.pin === 'string' ? body.pin : '';
  const remember = body.remember !== false;

  const result = verifyAdminCredentials(email, password, pin);

  if (!result.success) {
    if (result.error === 'not_configured') {
      return NextResponse.json(
        {
          success: false,
          error: 'admin_not_configured',
          message:
            'Login admin belum dikonfigurasi di server. Isi ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PIN, dan ADMIN_API_SECRET (min. 32 karakter) di Environment Variables.',
        },
        { status: 503, headers: NO_STORE }
      );
    }
    recordLoginFailure(ip);
    return NextResponse.json(
      {
        success: false,
        error: 'invalid_credentials',
        message: 'Email, password, atau PIN admin salah.',
      },
      { status: 401, headers: NO_STORE }
    );
  }

  const session = createAdminSessionToken(result.email, remember);
  if (!session) {
    return NextResponse.json(
      { success: false, error: 'admin_not_configured', message: 'Konfigurasi sesi admin tidak lengkap.' },
      { status: 503, headers: NO_STORE }
    );
  }

  clearLoginFailures(ip);
  const response = NextResponse.json(
    { success: true, authenticated: true, email: result.email },
    { headers: NO_STORE }
  );
  response.cookies.set(ADMIN_SESSION_COOKIE, session.token, {
    ...ADMIN_COOKIE_OPTIONS,
    maxAge: session.maxAge,
  });
  return response;
}

/** Logout admin: hapus cookie sesi. */
export async function DELETE() {
  const response = NextResponse.json({ success: true, authenticated: false }, { headers: NO_STORE });
  response.cookies.set(ADMIN_SESSION_COOKIE, '', { ...ADMIN_COOKIE_OPTIONS, maxAge: 0 });
  return response;
}
