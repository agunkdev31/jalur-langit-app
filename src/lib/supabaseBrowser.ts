'use client';

import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Klien Supabase untuk browser (Auth OTP email pembeli).
 * Env publik: NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY
 * (atau NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY dari integrasi Vercel Marketplace).
 * Sesi disimpan di localStorage dan diperbarui otomatis (refresh token).
 */

let client: SupabaseClient | null = null;

// Ditulis lengkap (bukan dinamis) agar Next.js bisa menanamkan nilainya saat build
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLIC_KEY);
}

export function getSupabaseBrowser(): SupabaseClient | null {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient(
      SUPABASE_URL as string,
      SUPABASE_PUBLIC_KEY as string,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          storageKey: 'jalur-langit-supabase-auth',
        },
      }
    );
  }
  return client;
}

export type SessionCheck =
  | { status: 'valid'; accessToken: string; email: string }
  | { status: 'missing' }
  | { status: 'unknown' }; // gagal dicek (mis. offline): jangan paksa logout

/** Ambil access token sesi Supabase saat ini. */
export async function getSupabaseSession(): Promise<SessionCheck> {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { status: 'unknown' };
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) return { status: 'unknown' };
    const session = data.session;
    if (!session?.access_token || !session.user?.email) return { status: 'missing' };
    return {
      status: 'valid',
      accessToken: session.access_token,
      email: session.user.email.toLowerCase(),
    };
  } catch {
    return { status: 'unknown' };
  }
}
