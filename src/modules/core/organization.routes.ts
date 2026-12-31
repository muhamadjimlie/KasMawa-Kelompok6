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
      // AB-1: saldoKas = saldoAwal + Σpemasukan - Σpengeluaran.
      const [inAgg, outAgg] = await Promise.all([
        repos.client.pemasukan.aggregate({ _sum: { jumlahPemasukan: true } }),
        repos.client.pengeluaran.aggregate({ _sum: { jumlahPengeluaran: true } }),
      ]);
      const saldoAwal = org.saldoAwal;
      const saldoKas =
        saldoAwal + (inAgg._sum.jumlahPemasukan ?? 0n) - (outAgg._sum.jumlahPengeluaran ?? 0n);
      res.status(200).json({
        nama: org.nama,
        kode: org.kode,
        saldoAwal: Number(saldoAwal),
        saldoKas: Number(saldoKas),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
