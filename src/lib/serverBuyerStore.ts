import fs from 'fs';
import path from 'path';
import os from 'os';
import { AuthUser, UserTier, TIER_CONFIG } from '@/types/auth';
import { readCloudJson, writeCloudJson } from '@/lib/cloudStorage';

const BUYERS_CLOUD_KEY = 'jalur_langit_buyers_v1';
const BUYERS_TEMP_FILE_NAME = 'jalur_langit_server_buyers_v1.json';
// File temporary lokal untuk menyimpan data pembeli antar serverless invocations
const TEMP_BUYERS_FILE = path.join(os.tmpdir(), BUYERS_TEMP_FILE_NAME);

function loadBuyersFromDisk(): AuthUser[] | null {
  try {
    if (fs.existsSync(TEMP_BUYERS_FILE)) {
      const raw = fs.readFileSync(TEMP_BUYERS_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Gagal membaca temporary buyers file:', err);
  }
  return null;
}

// Initial default buyers (Owner Superuser + Akun Pembeli Terverifikasi)
const DEFAULT_BUYERS: AuthUser[] = [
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

// Global in-memory cache preserved across serverless function warm runs
declare global {
  var __globalBuyersList: AuthUser[] | undefined;
}

if (!globalThis.__globalBuyersList) {
  const diskData = loadBuyersFromDisk();
  globalThis.__globalBuyersList = diskData || [...DEFAULT_BUYERS];
}

/**
 * Get all buyers from the server store.
 */
export async function getAllBuyers(): Promise<AuthUser[]> {
  // Sumber data pembeli: Cloud Storage (Upstash Redis / Vercel KV), fallback disk /tmp.
  // Supabase hanya dipakai untuk Auth (OTP), bukan untuk menyimpan whitelist pembeli.
  // Fallback Cloud Storage (Upstash Redis / Vercel KV atau disk /tmp)
  const cloudRes = await readCloudJson<AuthUser[]>(BUYERS_CLOUD_KEY, BUYERS_TEMP_FILE_NAME);
  if (cloudRes.data && Array.isArray(cloudRes.data) && cloudRes.data.length > 0) {
    globalThis.__globalBuyersList = cloudRes.data;
    return cloudRes.data;
  }

  return globalThis.__globalBuyersList || DEFAULT_BUYERS;
}

/**
 * Find a buyer by email (case-insensitive).
 */
export async function findBuyerByEmail(email: string): Promise<AuthUser | null> {
  const cleaned = email.trim().toLowerCase();
  const buyers = await getAllBuyers();
  const match = buyers.find((b) => b.email.toLowerCase() === cleaned);
  return match || null;
}

/**
 * Add or update a buyer automatically when Lynk.id webhook fires.
 */
export async function addOrUpdateBuyer(buyer: AuthUser): Promise<AuthUser> {
  const normalizedEmail = buyer.email.trim().toLowerCase();
  const currentList = await getAllBuyers();
  const existing = currentList.find((b) => b.email.toLowerCase() === normalizedEmail);

  const updatedBuyer: AuthUser = {
    ...(existing || {}),
    ...buyer,
    email: normalizedEmail,
    tierLabel: TIER_CONFIG[buyer.tier]?.name || 'Paket Jalur Langit',
    lastActiveAt: new Date().toISOString()
  };

  // Also update in-memory global cache, Cloud KV (jika tersedia), dan disk cache
  const filtered = currentList.filter((b) => b.email.toLowerCase() !== normalizedEmail);
  const finalList = [updatedBuyer, ...filtered];
  globalThis.__globalBuyersList = finalList;
  await writeCloudJson(BUYERS_CLOUD_KEY, BUYERS_TEMP_FILE_NAME, finalList);

  return updatedBuyer;
}

/**
 * Remove a buyer.
 */
export async function removeBuyer(email: string): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();

  const currentList = await getAllBuyers();
  const filtered = currentList.filter((b) => b.email.toLowerCase() !== normalizedEmail);
  globalThis.__globalBuyersList = filtered;
  await writeCloudJson(BUYERS_CLOUD_KEY, BUYERS_TEMP_FILE_NAME, filtered);

  return true;
}

/**
 * Update buyer's display name and/or migrate email safely while preserving tier & orderId.
 */
export async function updateBuyerProfile(
  currentEmail: string,
  updates: { name?: string; newEmail?: string }
): Promise<{ success: boolean; user?: AuthUser; error?: string; message?: string }> {
  const normalizedCurrent = currentEmail.trim().toLowerCase();
  const existing = await findBuyerByEmail(normalizedCurrent);

  if (!existing) {
    return {
      success: false,
      error: 'not_found',
      message: 'Akun tidak ditemukan di server.'
    };
  }

  const cleanedName = updates.name !== undefined ? updates.name.trim() : existing.name;
  const normalizedNew = updates.newEmail ? updates.newEmail.trim().toLowerCase() : normalizedCurrent;

  if (updates.newEmail && (!normalizedNew || !normalizedNew.includes('@'))) {
    return {
      success: false,
      error: 'invalid_email',
      message: 'Format email baru tidak valid.'
    };
  }

  // Lindungi email Owner utama agar tidak berpindah
  if (normalizedCurrent === 'agung.siswoyo14@gmail.com' && normalizedNew !== normalizedCurrent) {
    return {
      success: false,
      error: 'owner_protected',
      message: 'Email akun Owner utama tidak dapat diubah.'
    };
  }

  // Jika user ingin mengganti email, pastikan email baru belum dipakai akun lain
  if (normalizedNew !== normalizedCurrent) {
    const conflict = await findBuyerByEmail(normalizedNew);
    if (conflict) {
      return {
        success: false,
        error: 'email_exists',
        message: `Email ${normalizedNew} sudah terdaftar di sistem.`
      };
    }

    const migratedUser = await addOrUpdateBuyer({
      ...existing,
      email: normalizedNew,
      name: cleanedName || existing.name,
    });
    await removeBuyer(normalizedCurrent);

    return {
      success: true,
      user: migratedUser,
      message: 'Nama dan email profil berhasil diperbarui.'
    };
  }

  const updatedUser = await addOrUpdateBuyer({
    ...existing,
    name: cleanedName || existing.name,
  });

  return {
    success: true,
    user: updatedUser,
    message: 'Profil berhasil diperbarui.'
  };
}

/**
 * Determine tier automatically from Lynk.id package price or name.
 */
export function determineTierFromLynkData(productName = '', amount = 0): UserTier {
  const lowerName = productName.toLowerCase();

  // Tier VIP (Rp 149.000)
  if (lowerName.includes('vip') || lowerName.includes('ultimate +') || amount >= 140000) {
    return 'vip';
  }

  // Tier Full Bundling / Ultimate (Rp 89.000)
  if (
    lowerName.includes('full') || 
    lowerName.includes('bundling') || 
    lowerName.includes('ultimate') || 
    lowerName.includes('lengkap') ||
    amount >= 80000
  ) {
    return 'ultimate';
  }

  // Tier Starter (Rp 49.000)
  return 'starter';
}
