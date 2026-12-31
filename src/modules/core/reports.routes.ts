import { Router } from 'express';
import { z } from 'zod';
import type { Repositories } from '../../db/repositories.js';
import { ApiError } from '../../errors/api-error.js';
import { createRequireAuth } from '../../middleware/require-auth.js';
import { requireFeature } from '../../middleware/require-feature.js';
import type { ProductConfig } from '../../config/schema.js';
import { getMonthlyReport } from '../../services/report-service.js';

const QuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  q: z.string().trim().optional(),
  jenis: z.enum(['PEMASUKAN', 'PENGELUARAN']).optional(),
  sumber: z.enum(['IURAN', 'SPONSOR', 'DANUS', 'LAINNYA']).optional(),
  anggotaId: z.coerce.number().int().positive().optional(),
});

export function createReportsRouter(config: ProductConfig, repos: Repositories): Router {
  const router = Router();
  const requireAuth = createRequireAuth(repos.auth);
  const feature = requireFeature(config, 'Laporan Kas');

  router.get('/reports/monthly', requireAuth, feature, async (req, res, next) => {
    try {
      const parsed = QuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'Parameter laporan tidak valid (month=YYYY-MM)',
        );
      }
      const report = await getMonthlyReport(parsed.data.month, repos, {
        q: parsed.data.q,
        jenis: parsed.data.jenis,
        sumber: parsed.data.sumber,
        anggotaId: parsed.data.anggotaId,
      });
      res.status(200).json(report);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
