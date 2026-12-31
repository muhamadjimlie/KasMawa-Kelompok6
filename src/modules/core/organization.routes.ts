import { Router } from 'express';
import type { Repositories } from '../../db/repositories.js';
import { ApiError } from '../../errors/api-error.js';
import { createRequireAuth } from '../../middleware/require-auth.js';

export function createOrganizationRouter(repos: Repositories): Router {
  const router = Router();
  const requireAuth = createRequireAuth(repos.auth);

  router.get('/organization', requireAuth, async (_req, res, next) => {
    try {
      const org = await repos.auth.findOrganisasi();
      if (!org) {
        throw new ApiError(404, 'NOT_FOUND', 'Organisasi tidak ditemukan');
      }
      // Fase 3 menyempurnakan saldoKas dengan Σ pemasukan − Σ pengeluaran (AB-1).
      const saldoAwal = Number(org.saldoAwal);
      res.status(200).json({ nama: org.nama, kode: org.kode, saldoAwal, saldoKas: saldoAwal });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
