'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AuthUser, UserTier, TIER_CONFIG } from '@/types/auth';
import { useJalurLangitStore } from '@/store/useJalurLangitStore';
import { getSupabaseBrowser, getSupabaseSession } from '@/lib/supabaseBrowser';

const INITIAL_BUYER_WHITELIST: AuthUser[] = [
  {
    email: 'agung.siswoyo14@gmail.com',
    name: 'Agung Siswoyo (Superuser / Owner)',
    tier: 'vip',
    tierLabel: TIER_CONFIG.vip.name,
    purchasedAt: '2026-11-18T00:00:00.000Z',
    orderId: 'LYNK-OWNER-VIP',
    lastActiveAt: new Date().toISOString()
  },
  {
    email: 'agung.siswoyo77@gmail.com',
    name: 'Agung Siswoyo (Tester Lynk.id)',
    tier: 'vip',
    tierLabel: TIER_CONFIG.vip.name,
    purchasedAt: '2026-11-24T06:05:00.000Z',
    orderId: '37b624a7f67eca8fdba0867396519f43',
    lastActiveAt: new Date().toISOString()
  }
];

interface AuthState {
  isAuthenticated: boolean;
  isTransitioning: boolean;
  currentUser: AuthUser | null;
  authError: 'not_purchased' | 'invalid_email' | 'otp_invalid' | 'auth_failed' | 'session_expired' | null;
  authMessage: string | null;
  deniedEmailAttempt: string | null;
  whitelist: AuthUser[];

  // Actions
  /** Langkah 1: cek status pembeli & kirim kode OTP ke email. */
  requestLoginCode: (emailInput: string) => Promise<boolean>;
  /** Langkah 2: verifikasi kode OTP, lalu masuk. */
  verifyLoginCode: (emailInput: string, code: string) => Promise<boolean>;
  syncLicenseWithServer: () => Promise<{
    success: boolean;
    upgraded: boolean;
    oldTier?: UserTier;
    newTier?: UserTier;
    user?: AuthUser;
  }>;
  completeTransition: () => void;
  logout: () => void;
  clearAuthError: () => void;
  addBuyerToWhitelist: (buyer: AuthUser) => void;
  removeBuyerFromWhitelist: (email: string) => void;
  resetWhitelistToOwnerOnly: () => void;
  updateBuyerTier: (email: string, tier: UserTier) => void;
  updateUserProfile: (updates: { name?: string; email?: string }) => Promise<{
    success: boolean;
    message: string;
  }>;
  touchUserActivity: () => void;
  syncWithServerBuyers: (serverBuyers: AuthUser[]) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      isTransitioning: false,
      currentUser: null,
      authError: null,
      authMessage: null,
      deniedEmailAttempt: null,
      whitelist: INITIAL_BUYER_WHITELIST,
      requestLoginCode: async (emailInput: string) => {
        const email = emailInput.trim().toLowerCase();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          set({ authError: 'invalid_email', authMessage: 'Format email tidak valid.', deniedEmailAttempt: emailInput });
          return false;
        }
        set({ authError: null, authMessage: null, deniedEmailAttempt: null });

        // 1. Server: pastikan email ini pembeli resmi & akun login-nya tersedia
        try {
          const res = await fetch('/api/auth/request-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
          });
          const data = await res.json().catch(() => ({}));
          if (res.status === 404 && data.error === 'not_purchased') {
            set({ authError: 'not_purchased', deniedEmailAttempt: email });
            return false;
          }
          if (!res.ok || !data.success) {
            set({ authError: 'auth_failed', authMessage: data.message || 'Gagal memproses permintaan login.' });
            return false;
          }
        } catch {
          set({ authError: 'auth_failed', authMessage: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.' });
          return false;
        }

        // 2. Kirim kode OTP ke email (langsung dari browser agar batas kirim dihitung per perangkat)
        const supabase = getSupabaseBrowser();
        if (!supabase) {
          set({ authError: 'auth_failed', authMessage: 'Layanan login belum dikonfigurasi. Hubungi admin.' });
          return false;
        }
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { shouldCreateUser: false }
        });
        if (error) {
          console.warn('Gagal mengirim kode OTP:', error.message);
          set({
            authError: 'auth_failed',
            authMessage: error.status === 429
              ? 'Terlalu sering meminta kode. Tunggu sekitar 1 menit, lalu coba lagi.'
              : 'Gagal mengirim kode ke email. Coba lagi sebentar lagi.'
          });
          return false;
        }
        return true;
      },

      verifyLoginCode: async (emailInput: string, code: string) => {
        const email = emailInput.trim().toLowerCase();
        const token = code.replace(/\s/g, '');
        if (!/^\d{6,10}$/.test(token)) {
          set({ authError: 'otp_invalid', authMessage: 'Masukkan kode angka dari email Anda.' });
          return false;
        }

        const supabase = getSupabaseBrowser();
        if (!supabase) {
          set({ authError: 'auth_failed', authMessage: 'Layanan login belum dikonfigurasi. Hubungi admin.' });
          return false;
        }

        const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
        const accessToken = data?.session?.access_token;
        if (error || !accessToken) {
          set({ authError: 'otp_invalid', authMessage: 'Kode salah atau sudah kedaluwarsa. Periksa lagi, atau minta kode baru.' });
          return false;
        }

        // Ambil data lisensi untuk email yang sudah terbukti milik pengguna
        let buyer: AuthUser | null = null;
        try {
          const res = await fetch('/api/auth/verify-buyer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }
          });
          const json = await res.json().catch(() => ({}));
          if (res.ok && json.success && json.user) {
            buyer = json.user as AuthUser;
          } else if (res.status === 404) {
            await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
            set({ authError: 'not_purchased', deniedEmailAttempt: email });
            return false;
          }
        } catch {
          // ditangani di bawah
        }

        if (!buyer) {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
          set({ authError: 'auth_failed', authMessage: 'Gagal memuat data lisensi. Periksa koneksi lalu coba lagi.' });
          return false;
        }

        const activeUser: AuthUser = { ...buyer, lastActiveAt: new Date().toISOString() };

        // PENTING: Isolasi data akun per user di perangkat ini
        try {
          useJalurLangitStore.getState().switchUserScope(activeUser.email);
        } catch (e) {
          console.warn('Gagal isolasi scope user:', e);
        }

        set((state) => ({
          currentUser: activeUser,
          authError: null,
          authMessage: null,
          deniedEmailAttempt: null,
          isTransitioning: true,
          whitelist: [
            activeUser,
            ...state.whitelist.filter((b) => b.email.toLowerCase() !== activeUser.email.toLowerCase())
          ]
        }));
        return true;
      },

      syncLicenseWithServer: async () => {
        const current = get().currentUser;
        if (!current?.email) {
          return { success: false, upgraded: false };
        }

        const email = current.email.trim().toLowerCase();
        const tierOrder: Record<UserTier, number> = { starter: 1, ultimate: 2, vip: 3 };
        const unchanged = { success: false, upgraded: false, oldTier: current.tier, newTier: current.tier, user: current };

        const session = await getSupabaseSession();
        if (session.status === 'missing' || (session.status === 'valid' && session.email !== email)) {
          // Sesi lama (login hanya email) atau sesi milik akun lain: wajib verifikasi kode email sekali lagi.
          get().logout();
          set({
            authError: 'session_expired',
            authMessage: 'Demi keamanan akun, silakan masuk ulang dengan kode yang dikirim ke email Anda. Data Anda tetap aman.'
          });
          return unchanged;
        }
        if (session.status !== 'valid') {
          // Offline / Supabase tidak terjangkau: biarkan tetap login dengan data lokal
          return unchanged;
        }

        try {
          const res = await fetch('/api/auth/verify-buyer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.accessToken}` }
          });

          if (res.ok) {
            const data = await res.json();
            if (data.success && data.user) {
              const serverUser: AuthUser = data.user;
              const oldTier: UserTier = current.tier || 'starter';
              const newTier: UserTier = serverUser.tier || 'starter';
              const isUpgraded = (tierOrder[newTier] || 1) > (tierOrder[oldTier] || 1);

              const updatedUser: AuthUser = {
                ...current,
                ...serverUser,
                tier: newTier,
                tierLabel: TIER_CONFIG[newTier]?.name || serverUser.tierLabel || current.tierLabel,
                lastActiveAt: new Date().toISOString()
              };

              try {
                useJalurLangitStore.getState().switchUserScope(updatedUser.email);
              } catch (e) {
                console.warn('Gagal isolasi scope user saat sync:', e);
              }

              set((state) => ({
                currentUser: updatedUser,
                whitelist: [
                  updatedUser,
                  ...state.whitelist.filter((b) => b.email.toLowerCase() !== email)
                ]
              }));

              return { success: true, upgraded: isUpgraded, oldTier, newTier, user: updatedUser };
            }
          }
        } catch (err) {
          console.warn('Gagal sync lisensi dengan server:', err);
        }

        return unchanged;
      },

      completeTransition: () => {
        set({
          isTransitioning: false,
          isAuthenticated: true
        });
      },

      logout: () => {
        try {
          useJalurLangitStore.getState().switchUserScope('');
        } catch (e) {
          console.warn('Gagal reset scope user saat logout:', e);
        }
        // Hapus sesi Supabase di perangkat ini (tanpa butuh internet)
        getSupabaseBrowser()?.auth.signOut({ scope: 'local' }).catch(() => undefined);
        set({
          isAuthenticated: false,
          isTransitioning: false,
          currentUser: null,
          authError: null,
          authMessage: null,
          deniedEmailAttempt: null
        });
      },

      clearAuthError: () => {
        set({
          authError: null,
          authMessage: null,
          deniedEmailAttempt: null
        });
      },

      addBuyerToWhitelist: (buyer: AuthUser) => {
        set((state) => ({
          whitelist: [
            buyer,
            ...state.whitelist.filter((b) => b.email.toLowerCase() !== buyer.email.toLowerCase())
          ]
        }));
      },

      removeBuyerFromWhitelist: (email: string) => {
        set((state) => ({
          whitelist: state.whitelist.filter(
            (b) => b.email.toLowerCase() !== email.toLowerCase()
          )
        }));
      },

      resetWhitelistToOwnerOnly: () => {
        set({
          whitelist: [
            {
              email: 'agung.siswoyo14@gmail.com',
              name: 'Agung Siswoyo (Superuser / Owner)',
              tier: 'vip',
              tierLabel: TIER_CONFIG.vip.name,
              purchasedAt: '2026-11-18T00:00:00.000Z',
              orderId: 'LYNK-OWNER-VIP',
              lastActiveAt: new Date().toISOString()
            }
          ]
        });
      },

      updateBuyerTier: (email: string, tier: UserTier) => {
        set((state) => ({
          whitelist: state.whitelist.map((b) => {
            if (b.email.toLowerCase() === email.toLowerCase()) {
              return {
                ...b,
                tier,
                tierLabel: TIER_CONFIG[tier].name
              };
            }
            return b;
          })
        }));
      },

      updateUserProfile: async (updates) => {
        const current = get().currentUser;
        if (!current?.email) {
          return { success: false, message: 'Anda belum login.' };
        }

        const currentEmail = current.email.trim().toLowerCase();
        const trimmedName = updates.name !== undefined ? updates.name.trim() : current.name;
        const targetEmail = updates.email !== undefined ? updates.email.trim().toLowerCase() : currentEmail;

        if (!trimmedName) {
          return { success: false, message: 'Nama tidak boleh kosong.' };
        }
        if (targetEmail !== currentEmail) {
          return {
            success: false,
            message: 'Demi keamanan lisensi, perubahan email hanya dapat dilakukan oleh admin. Silakan hubungi admin Jalur Langit.'
          };
        }

        const session = await getSupabaseSession();
        if (session.status !== 'valid') {
          return { success: false, message: 'Tidak dapat memverifikasi sesi. Periksa koneksi internet, lalu coba lagi.' };
        }

        try {
          const res = await fetch('/api/auth/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.accessToken}` },
            body: JSON.stringify({ name: trimmedName })
          });
          const data = await res.json().catch(() => ({}));

          if (res.ok && data.success && data.user) {
            const updatedUser: AuthUser = {
              ...current,
              ...data.user,
              lastActiveAt: new Date().toISOString()
            };
            set((state) => ({
              currentUser: updatedUser,
              whitelist: [
                updatedUser,
                ...state.whitelist.filter((b) => b.email.toLowerCase() !== currentEmail)
              ]
            }));
            return { success: true, message: data.message || 'Profil berhasil diperbarui.' };
          }
          return { success: false, message: data.message || 'Gagal memperbarui profil.' };
        } catch (err) {
          console.warn('Gagal menyimpan profil ke server:', err);
          return { success: false, message: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.' };
        }
      },

      touchUserActivity: () => {
        const current = get().currentUser;
        if (!current) return;
        const now = new Date().toISOString();
        const updated = { ...current, lastActiveAt: now };
        set((state) => ({
          currentUser: updated,
          whitelist: state.whitelist.map((b) =>
            b.email.toLowerCase() === current.email.toLowerCase() ? updated : b
          )
        }));
      },

      syncWithServerBuyers: (serverBuyers: AuthUser[]) => {
        if (!Array.isArray(serverBuyers) || serverBuyers.length === 0) return;
        set((state) => {
          const map = new Map<string, AuthUser>();
          state.whitelist.forEach((b) => map.set(b.email.toLowerCase(), b));
          serverBuyers.forEach((b) => {
            const prev = map.get(b.email.toLowerCase());
            map.set(b.email.toLowerCase(), {
              ...prev,
              ...b
            });
          });
          return {
            whitelist: Array.from(map.values())
          };
        });
      }
    }),
    {
      name: 'jalur-langit-auth-storage-v1',
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        if (state && Array.isArray(state.whitelist)) {
          // Bersihkan akun dummy lama jika masih tersimpan di cache browser pengguna
          const hasDummyAccounts = state.whitelist.some((b) =>
            ['agung@gmail.com', 'pembeli.ultimate@gmail.com', 'pembeli.starter@gmail.com', 'pembeli.vip@gmail.com', 'demo@jalurlangit.com'].includes(b.email.toLowerCase())
          );
          if (hasDummyAccounts) {
            state.whitelist = [
              {
                email: 'agung.siswoyo14@gmail.com',
                name: 'Agung Siswoyo (Superuser / Owner)',
                tier: 'vip',
                tierLabel: TIER_CONFIG.vip.name,
                purchasedAt: '2026-11-18T00:00:00.000Z',
                orderId: 'LYNK-OWNER-VIP',
                lastActiveAt: new Date().toISOString()
              }
            ];
          }
        }
      },
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        currentUser: state.currentUser,
        whitelist: state.whitelist,
      })
    }
  )
);
