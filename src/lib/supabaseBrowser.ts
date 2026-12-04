'use client';

import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Klien Supabase untuk browser (Auth OTP email pembeli).
 * Env publik: NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY.
 * Sesi disimpan di localStorage dan diperbarui otomatis (refresh token).
 */

let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function getSupabaseBrowser(): SupabaseClient | null {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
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
