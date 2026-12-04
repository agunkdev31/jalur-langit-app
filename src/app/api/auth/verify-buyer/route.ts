import { NextResponse } from 'next/server';
import { findBuyerByEmail } from '@/lib/serverBuyerStore';
import { getVerifiedUser } from '@/lib/supabaseServer';

/**
 * Ambil data lisensi pembeli untuk sesi yang sudah login.
 * Email diambil dari token Supabase (hasil verifikasi OTP), BUKAN dari body,
 * sehingga orang lain tidak bisa masuk hanya dengan mengetik email pembeli.
 */
export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const verified = await getVerifiedUser(request);
    if (!verified) {
      return NextResponse.json(
        {
          success: false,
          error: 'unauthenticated',
          message: 'Sesi login tidak valid atau sudah berakhir. Silakan masuk ulang dengan kode email.'
        },
        { status: 401, headers }
      );
    }

    const buyer = await findBuyerByEmail(verified.email);
    if (buyer) {
      return NextResponse.json(
        { success: true, user: buyer, message: 'Email pembeli terverifikasi aktif.' },
        { headers }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: 'not_purchased',
        message: `Email ${verified.email} belum tercatat dalam sistem pembelian Lynk.id kami.`
      },
      { status: 404, headers }
    );
  } catch (err: unknown) {
    console.error('[Verify Buyer Error]:', err);
    return NextResponse.json(
      { success: false, error: 'server_error', message: 'Terjadi kesalahan pada server.' },
      { status: 500, headers }
    );
  }
}
