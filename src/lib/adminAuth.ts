// Modul khusus server: jangan diimpor dari komponen client.
import { createHmac, timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';

/**
 * Autentikasi Admin di sisi server.
 *
 * Kredensial TIDAK lagi tersimpan di kode/browser. Atur di Environment Variables (Vercel):
 *   ADMIN_EMAIL       email login admin
 *   ADMIN_PASSWORD    password login admin
 *   ADMIN_PIN         PIN keamanan admin
 *   ADMIN_API_SECRET  kunci rahasia acak (min. 32 karakter) untuk menandatangani sesi
 *                     dan untuk akses skrip via header `Authorization: Bearer <secret>`
 */

export const ADMIN_SESSION_COOKIE = 'jl_admin_session';
const SESSION_MAX_AGE_REMEMBER = 30 * 24 * 60 * 60; // 30 hari (detik)
const SESSION_MAX_AGE_DEFAULT = 12 * 60 * 60; // 12 jam (detik)
const MIN_SECRET_LENGTH = 32;

interface AdminConfig {
  email: string;
  password: string;
  pin: string;
  secret: string;
}

export function getAdminConfig(): AdminConfig | null {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const pin = (process.env.ADMIN_PIN || '').trim();
  const secret = process.env.ADMIN_API_SECRET || '';
  if (!email || !password || !pin || secret.length < MIN_SECRET_LENGTH) {
    return null;
  }
  return { email, password, pin, secret };
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Tetap lakukan perbandingan agar waktu respons tidak membocorkan panjang
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

export type AdminCredentialCheck =
  | { success: true; email: string }
  | { success: false; error: 'not_configured' | 'invalid_credentials' };

export function verifyAdminCredentials(email: string, password: string, pin: string): AdminCredentialCheck {
  const config = getAdminConfig();
  if (!config) return { success: false, error: 'not_configured' };

  // Selalu cek ketiganya (tanpa short-circuit) dan jangan beri tahu field mana yang salah
  const emailOk = safeEqual(email.trim().toLowerCase(), config.email);
  const passwordOk = safeEqual(password, config.password);
  const pinOk = safeEqual(pin.trim(), config.pin);

  if (emailOk && passwordOk && pinOk) {
    return { success: true, email: config.email };
  }
  return { success: false, error: 'invalid_credentials' };
}

export function createAdminSessionToken(email: string, remember: boolean): { token: string; maxAge: number } | null {
  const config = getAdminConfig();
  if (!config) return null;
  const maxAge = remember ? SESSION_MAX_AGE_REMEMBER : SESSION_MAX_AGE_DEFAULT;
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + maxAge * 1000 }),
    'utf8'
  ).toString('base64url');
  return { token: `${payload}.${sign(payload, config.secret)}`, maxAge };
}

export function verifyAdminSessionToken(token: string | undefined): { email: string } | null {
  const config = getAdminConfig();
  if (!config || !token) return null;

  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  if (!safeEqual(signature, sign(payload, config.secret))) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof data?.exp !== 'number' || data.exp < Date.now()) return null;
    // Sesi gugur otomatis bila ADMIN_EMAIL diganti
    if (data.email !== config.email) return null;
    return { email: data.email };
  } catch {
    return null;
  }
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

/** True bila request membawa sesi admin yang sah (cookie) atau `Authorization: Bearer ADMIN_API_SECRET`. */
export function isAdminRequest(request: Request): boolean {
  const config = getAdminConfig();
  if (!config) return false;

  const auth = request.headers.get('authorization') || '';
  if (auth.startsWith('Bearer ') && safeEqual(auth.slice(7).trim(), config.secret)) {
    return true;
  }

  return verifyAdminSessionToken(readCookie(request, ADMIN_SESSION_COOKIE)) !== null;
}

export function getAdminSession(request: Request): { email: string } | null {
  return verifyAdminSessionToken(readCookie(request, ADMIN_SESSION_COOKIE));
}

export function adminUnauthorizedResponse(): NextResponse {
  const configured = getAdminConfig() !== null;
  return NextResponse.json(
    {
      success: false,
      error: configured ? 'unauthorized' : 'admin_not_configured',
      message: configured
        ? 'Sesi admin tidak valid atau sudah berakhir. Silakan login ulang.'
        : 'Autentikasi admin belum dikonfigurasi di server (ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PIN, ADMIN_API_SECRET).',
    },
    { status: 401, headers: { 'Cache-Control': 'no-store' } }
  );
}

// ── Pembatas percobaan login sederhana (per instance server) ─────────────────
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;

declare global {
  var __adminLoginAttempts: Map<string, { count: number; firstAt: number }> | undefined;
}

function attempts() {
  if (!globalThis.__adminLoginAttempts) globalThis.__adminLoginAttempts = new Map();
  return globalThis.__adminLoginAttempts;
}

export function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}

/** Mengembalikan sisa detik tunggu bila diblokir, atau 0 bila boleh mencoba. */
export function loginBlockedSeconds(ip: string): number {
  const rec = attempts().get(ip);
  if (!rec) return 0;
  const elapsed = Date.now() - rec.firstAt;
  if (elapsed > LOGIN_WINDOW_MS) {
    attempts().delete(ip);
    return 0;
  }
  return rec.count >= LOGIN_MAX_ATTEMPTS ? Math.ceil((LOGIN_WINDOW_MS - elapsed) / 1000) : 0;
}

export function recordLoginFailure(ip: string): void {
  const map = attempts();
  const rec = map.get(ip);
  if (!rec || Date.now() - rec.firstAt > LOGIN_WINDOW_MS) {
    map.set(ip, { count: 1, firstAt: Date.now() });
  } else {
    rec.count += 1;
  }
}

export function clearLoginFailures(ip: string): void {
  attempts().delete(ip);
}

export const ADMIN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
};
