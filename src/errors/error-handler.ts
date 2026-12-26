import type { ErrorRequestHandler, RequestHandler } from 'express';
import { log } from '../logging/logger.js';
import { ApiError } from './api-error.js';

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new ApiError(404, 'NOT_FOUND', 'Fitur tidak tersedia pada produk ini'));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  log('error', 'Error tak terduga', { detail: err instanceof Error ? err.message : String(err) });
  res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server' });
};
