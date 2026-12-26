import type { RequestHandler } from 'express';
import { ApiError } from '../errors/api-error.js';

export const SESSION_COOKIE = 'kasmawa_session';

/** Penjaga 401 pada Fase 1; verifikasi token ke tabel Sesi ditambahkan pada Fase 2. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== 'string' || token.length === 0) {
    next(new ApiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu'));
    return;
  }
  next();
};
