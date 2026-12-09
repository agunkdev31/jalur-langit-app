'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AuthUser, UserTier, TIER_CONFIG } from '@/types/auth';
import { useJalurLangitStore } from '@/store/useJalurLangitStore';

// Cache lokal daftar pembeli (diisi dari server). Tidak ada akun bawaan.
const INITIAL_BUYER_WHITELIST: AuthUser[] = [];

// Akun bawaan versi lama yang harus dibersihkan dari cache browser
const LEGACY_BUILTIN_EMAILS = [
  'agung@gmail.com',
  'pembeli.ultimate@gmail.com',
  'pembeli.starter@gmail.com',
  'pembeli.vip@gmail.com',
  'demo@jalurlangit.com',
  'agung.siswoyo14@gmail.com',
  'agung.siswoyo77@gmail.com',
];

interface AuthState {
  isAuthenticated: boolean;
  isTransitioning: boolean;
  currentUser: AuthUser | null;
  authError: 'not_purchased' | 'invalid_email' | null;
  deniedEmailAttempt: string | null;
  whitelist: AuthUser[];

  // Actions
  loginWithEmail: (emailInput: string) => Promise<boolean>;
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
      deniedEmailAttempt: null,
      whitelist: INITIAL_BUYER_WHITELIST,
      loginWithEmail: async (emailInput: string) => {
        const cleaned = emailInput.trim().toLowerCase();
        if (!cleaned || !cleaned.includes('@')) {
          set({ authError: 'invalid_email', deniedEmailAttempt: emailInput });
          return false;
        }

        // 1. Verifikasi real-time ke Server / Cloud Database (hasil otomatis dari Webhook Lynk.id)
        try {
          const res = await fetch('/api/auth/verify-buyer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: cleaned })
          });

          if (res.ok) {
            const data = await res.json();
            if (data.success && data.user) {
              const activeUser: AuthUser = {
                ...data.user,
                lastActiveAt: new Date().toISOString()
              };

              // PENTING: Isolasi data akun per user di perangkat ini
              try {
                useJalurLangitStore.getState().switchUserScope(activeUser.email);
              } catch (e) {
                console.warn('Gagal isolasi scope user:', e);
              }

              set((state) => ({
                currentUser: activeUser,
                authError: null,
                deniedEmailAttempt: null,
                isTransitioning: true,
                // Simpan juga ke cache offline browser pembeli
                whitelist: [
                  activeUser,
                  ...state.whitelist.filter((b) => b.email.toLowerCase() !== cleaned)
                ]
              }));
              return true;
            }
          }
        } catch (err) {
          console.warn('Gagal menghubungi verifikasi server online, beralih ke cache lokal:', err);
        }

        // 2. Fallback verifikasi ke cache whitelist lokal jika sedang offline
        const match = get().whitelist.find(
          (b) => b.email.toLowerCase() === cleaned
        );

        if (match) {
          const activeMatch: AuthUser = {
            ...match,
            lastActiveAt: new Date().toISOString()
          };

          // PENTING: Isolasi data akun per user di perangkat ini
          try {
            useJalurLangitStore.getState().switchUserScope(activeMatch.email);
          } catch (e) {
            console.warn('Gagal isolasi scope user:', e);
          }

          set((state) => ({
            currentUser: activeMatch,
            authError: null,
            deniedEmailAttempt: null,
            isTransitioning: true,
            whitelist: state.whitelist.map((b) =>
              b.email.toLowerCase() === cleaned ? activeMatch : b
            )
          }));
          return true;
        } else {
          set({
            authError: 'not_purchased',
            deniedEmailAttempt: cleaned
          });
          return false;
        }
      },

      syncLicenseWithServer: async () => {
        const current = get().currentUser;
        if (!current?.email) {
          return { success: false, upgraded: false };
        }

        const email = current.email.trim().toLowerCase();
        const tierOrder: Record<UserTier, number> = { starter: 1, ultimate: 2, vip: 3 };

        try {
          const res = await fetch('/api/auth/verify-buyer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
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

              return {
                success: true,
                upgraded: isUpgraded,
                oldTier,
                newTier,
                user: updatedUser
              };
            }
          }
        } catch (err) {
          console.warn('Gagal sync lisensi dengan server:', err);
        }

        // Fallback jika server offline atau unreachable: periksa whitelist lokal
        const localMatch = get().whitelist.find((b) => b.email.toLowerCase() === email);
        if (localMatch && localMatch.tier !== current.tier) {
          const oldTier = current.tier || 'starter';
          const newTier = localMatch.tier || 'starter';
          const isUpgraded = (tierOrder[newTier] || 1) > (tierOrder[oldTier] || 1);

          const updatedUser: AuthUser = {
            ...current,
            ...localMatch,
            tier: newTier,
            tierLabel: TIER_CONFIG[newTier]?.name || current.tierLabel
          };

          set({ currentUser: updatedUser });
          return { success: true, upgraded: isUpgraded, oldTier, newTier, user: updatedUser };
        }

        return { success: false, upgraded: false, oldTier: current.tier, newTier: current.tier, user: current };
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
        set({
          isAuthenticated: false,
          isTransitioning: false,
          currentUser: null,
          authError: null,
          deniedEmailAttempt: null
        });
      },

      clearAuthError: () => {
        set({
          authError: null,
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
          return { success: false, message: 'Tidak ada sesi pengguna aktif.' };
        }

        const currentEmail = current.email.trim().toLowerCase();
        const trimmedName = updates.name !== undefined ? updates.name.trim() : current.name;
        const targetEmail = updates.email !== undefined ? updates.email.trim().toLowerCase() : currentEmail;

        if (!trimmedName) {
          return { success: false, message: 'Nama tidak boleh kosong.' };
        }
        if (!targetEmail || !targetEmail.includes('@')) {
          return { success: false, message: 'Format email tidak valid.' };
        }

        const isEmailChanged = targetEmail !== currentEmail;

        try {
          const res = await fetch('/api/auth/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              currentEmail,
              name: trimmedName,
              newEmail: isEmailChanged ? targetEmail : undefined,
            }),
          });

          const data = await res.json().catch(() => ({}));

          if (res.ok && data.success && data.user) {
            const updatedUser: AuthUser = {
              ...current,
              ...data.user,
              lastActiveAt: new Date().toISOString(),
            };

            if (isEmailChanged) {
              // Data di store aktif ikut berpindah ke email baru (tanpa salinan ganda di localStorage)
              const newEmail = updatedUser.email.trim().toLowerCase();
              useJalurLangitStore.setState({ currentUserEmail: newEmail, scopeDataOwner: newEmail });
            }

            set((state) => ({
              currentUser: updatedUser,
              whitelist: [
                updatedUser,
                ...state.whitelist.filter(
                  (b) =>
                    b.email.toLowerCase() !== currentEmail &&
                    b.email.toLowerCase() !== updatedUser.email.toLowerCase()
                ),
              ],
            }));

            return { success: true, message: data.message || 'Profil berhasil diperbarui.' };
          }

          // Jika konflik email atau aturan owner, tampilkan pesan server
          if (res.status === 409 || res.status === 403 || res.status === 400) {
            return { success: false, message: data.message || 'Gagal memperbarui profil.' };
          }
        } catch (err) {
          console.warn('Gagal sinkronisasi profil ke server, menyimpan secara lokal:', err);
        }

        // Fallback lokal jika offline atau server cold-start (hanya izinkan update lokal jika nama atau email valid)
        const fallbackUser: AuthUser = {
          ...current,
          name: trimmedName,
          email: targetEmail,
          lastActiveAt: new Date().toISOString(),
        };

        if (isEmailChanged) {
          useJalurLangitStore.setState({ currentUserEmail: targetEmail, scopeDataOwner: targetEmail });
        }

        set((state) => ({
          currentUser: fallbackUser,
          whitelist: [
            fallbackUser,
            ...state.whitelist.filter(
              (b) => b.email.toLowerCase() !== currentEmail && b.email.toLowerCase() !== targetEmail
            ),
          ],
        }));

        return { success: true, message: 'Profil berhasil diperbarui.' };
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
        if (!Array.isArray(serverBuyers)) return;
        // Server adalah sumber kebenaran: daftar lokal diganti, bukan digabung,
        // agar pembeli yang dihapus di server juga hilang dari panel.
        set({ whitelist: serverBuyers });
      }
    }),
    {
      name: 'jalur-langit-auth-storage-v1',
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        if (state && Array.isArray(state.whitelist)) {
          // Bersihkan akun bawaan versi lama (dummy & owner lama) dari cache browser
          state.whitelist = state.whitelist.filter(
            (b) => !LEGACY_BUILTIN_EMAILS.includes(b.email.toLowerCase()) && b.orderId !== 'LYNK-OWNER-VIP'
          );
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
