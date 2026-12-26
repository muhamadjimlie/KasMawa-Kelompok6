import type { RequestHandler } from 'express';
import { ApiError } from '../errors/api-error.js';

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/** Perlindungan CSRF berbasis header Origin (NFR-06). */
export function originCheck(expectedOrigin = process.env.APP_ORIGIN): RequestHandler {
  return (req, _res, next) => {
    if (!MUTATING_METHODS.has(req.method)) {
      next();
      return;
    }
    const origin = req.headers.origin;
    if (expectedOrigin && origin && origin !== expectedOrigin) {
      next(new ApiError(403, 'FORBIDDEN', 'Origin permintaan tidak diizinkan'));
      return;
    }
    next();
  };
}
