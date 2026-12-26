import type { Peran } from '@prisma/client';
import type { RequestHandler } from 'express';
import { ApiError } from '../errors/api-error.js';

export function requireRole(...allowed: Peran[]): RequestHandler {
  return (req, _res, next) => {
    const peran = req.auth?.peran;
    if (!peran || !allowed.includes(peran)) {
      next(new ApiError(403, 'FORBIDDEN', 'Peran ini hanya memiliki akses baca'));
      return;
    }
    next();
  };
}
