import { NextResponse } from 'next/server';
import { updateBuyerProfile } from '@/lib/serverBuyerStore';
import { getVerifiedUser } from '@/lib/supabaseServer';

/**
 * Ubah nama tampilan pembeli yang sedang login.
 * Akun yang diubah ditentukan oleh token Supabase, bukan oleh body request.
 * Ganti email (pemindahan lisensi) hanya lewat admin agar lisensi tidak bisa dibajak.
 */
export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const verified = await getVerifiedUser(request);
    if (!verified) {
      return NextResponse.json(
        { success: false, error: 'unauthenticated', message: 'Sesi login tidak valid. Silakan masuk ulang.' },
        { status: 401, headers }
      );
    }

    const body = await request.json().catch(() => ({}));
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : undefined;
    const newEmail = typeof body.newEmail === 'string' ? body.newEmail.trim().toLowerCase() : '';

    if (newEmail && newEmail !== verified.email) {
      return NextResponse.json(
        {
          success: false,
          error: 'email_change_disabled',
          message: 'Demi keamanan lisensi, perubahan email hanya dapat dilakukan oleh admin. Silakan hubungi admin Jalur Langit.'
        },
        { status: 403, headers }
      );
    }

    if (!name) {
      return NextResponse.json(
        { success: false, error: 'invalid_name', message: 'Nama tidak boleh kosong.' },
        { status: 400, headers }
      );
    }

    const result = await updateBuyerProfile(verified.email, { name });
    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error, message: result.message },
        { status: result.error === 'not_found' ? 404 : 400, headers }
      );
    }

    return NextResponse.json(
      { success: true, user: result.user, message: result.message || 'Profil berhasil diperbarui.' },
      { headers }
    );
  } catch (err: unknown) {
    console.error('[Profile Update Error]:', err);
    return NextResponse.json(
      { success: false, error: 'server_error', message: 'Terjadi kesalahan saat menyimpan profil.' },
      { status: 500, headers }
    );
  }
}
