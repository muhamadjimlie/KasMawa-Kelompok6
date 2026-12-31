import type { RequestHandler } from 'express';
import type { AuthRepository } from '../db/repositories.js';
import { ApiError } from '../errors/api-error.js';

export const SESSION_COOKIE = 'kasmawa_session';

/** NFR-06 / NFR-07: verifikasi token sesi ke tabel Sesi, berlaku 12 jam. */
export function createRequireAuth(repo: AuthRepository): RequestHandler {
  return (req, _res, next) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (typeof token !== 'string' || token.length === 0) {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu'));
      return;
    }

    void (async () => {
      const sesi = await repo.findSesiById(token);
      if (!sesi || sesi.expiresAt.getTime() <= Date.now()) {
        if (sesi) await repo.deleteSesiById(token);
        next(new ApiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu'));
        return;
      }
      const akun = await repo.findAkunById(sesi.akunId);
      if (!akun) {
        next(new ApiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu'));
        return;
      }
      req.auth = { akunId: akun.id, peran: akun.peran };
      next();
    })().catch(next);
  };
}
