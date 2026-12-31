import { randomBytes } from 'node:crypto';
import type { Peran } from '@prisma/client';
import type { ProductConfig } from '../config/schema.js';
import { ApiError } from '../errors/api-error.js';
import type { Repositories } from '../db/repositories.js';
import { hashPassword, verifyPassword } from './password.js';

export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const SESSION_MAX_AGE = 43200;

export const SEED_ACCOUNTS: ReadonlyArray<{ email: string; peran: Peran }> = [
  { email: 'bendahara@kasmawa.test', peran: 'BENDAHARA' },
  { email: 'ketua@kasmawa.test', peran: 'KETUA' },
  { email: 'anggota@kasmawa.test', peran: 'ANGGOTA' },
];

export const DEFAULT_SEED_PASSWORD = process.env.KASMAWA_SEED_PASSWORD ?? 'KasMawa123!';

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResult {
  token: string;
  body: { akunId: number; email: string; peran: Peran; produk: string };
}

export async function login(
  input: LoginInput,
  config: ProductConfig,
  repos: Repositories,
): Promise<LoginResult> {
  await repos.auth.deleteExpiredSesi(new Date());
  const akun = await repos.auth.findAkunByEmail(input.email.toLowerCase());
  if (!akun || !(await verifyPassword(akun.passwordHash, input.password))) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Email atau kata sandi salah');
  }

  const token = randomBytes(32).toString('hex');
  await repos.auth.createSesi({
    id: token,
    akunId: akun.id,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });

  return {
    token,
    body: {
      akunId: Number(akun.id),
      email: akun.email,
      peran: akun.peran,
      produk: config.product,
    },
  };
}

export interface PasswordInput {
  oldPassword: string;
  newPassword: string;
  targetAkunId?: number;
}

/** FR-USR-03 (ganti sendiri) & FR-USR-04 (reset Ketua/Anggota oleh Bendahara). */
export async function changeOrResetPassword(
  actor: { akunId: bigint; peran: Peran },
  input: PasswordInput,
  repos: Repositories,
): Promise<void> {
  let targetId = actor.akunId;

  if (input.targetAkunId !== undefined) {
    if (actor.peran !== 'BENDAHARA') {
      throw new ApiError(403, 'FORBIDDEN', 'Peran ini hanya memiliki akses baca');
    }
    const target = await repos.auth.findAkunById(BigInt(input.targetAkunId));
    if (!target) {
      throw new ApiError(404, 'NOT_FOUND', 'Akun tidak ditemukan');
    }
    if (target.peran === 'BENDAHARA') {
      throw new ApiError(403, 'FORBIDDEN', 'Bendahara tidak dapat mengatur ulang akun Bendahara');
    }
    targetId = target.id;
  }

  const actorAkun = await repos.auth.findAkunById(actor.akunId);
  if (!actorAkun) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');
  }
  if (!(await verifyPassword(actorAkun.passwordHash, input.oldPassword))) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Kata sandi lama tidak sesuai');
  }

  const passwordHash = await hashPassword(input.newPassword);
  await repos.auth.updatePassword(targetId, passwordHash);
  await repos.auth.deleteSesiByAkunId(targetId);
}

/** Satu akun per peran disiapkan saat instalasi (SRS 2.2); idempoten. */
export async function ensureSeedAccounts(repos: Repositories, organisasiId: bigint): Promise<void> {
  const missing: Array<{ email: string; peran: Peran }> = [];
  for (const akun of SEED_ACCOUNTS) {
    if (!(await repos.auth.findAkunByEmail(akun.email))) missing.push(akun);
  }
  if (missing.length === 0) return;

  const passwordHash = await hashPassword(DEFAULT_SEED_PASSWORD);
  for (const akun of missing) {
    await repos.auth.createAkun({ ...akun, passwordHash, organisasiId });
  }
}
