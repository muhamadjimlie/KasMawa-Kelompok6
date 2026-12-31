import { Router } from 'express';
import { z } from 'zod';
import type { ProductConfig } from '../../config/schema.js';
import type { Repositories } from '../../db/repositories.js';
import { ApiError } from '../../errors/api-error.js';
import { createRequireAuth } from '../../middleware/require-auth.js';
import { requireFeature } from '../../middleware/require-feature.js';
import { getCashflow, getDashboardSummary } from '../../services/dashboard-service.js';
import type { FeatureModule } from '../feature-module.js';

const CashflowQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(12).default(6),
});

/**
 * Modul opsional Dashboard (FR-DSH-01–03).
 * Route dipasang hanya lewat FeatureRegistry agar fitur nonaktif menjawab 404.
 */
export function createDashboardModule(config: ProductConfig, repos: Repositories): FeatureModule {
  const router = Router();
  const requireAuth = createRequireAuth(repos.auth);

  router.get(
    '/dashboard/summary',
    requireAuth,
    requireFeature(config, 'SUMMARY_CARDS'),
    async (_req, res, next) => {
      try {
        const summary = await getDashboardSummary(repos);
        res.status(200).json(summary);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/dashboard/cashflow',
    requireAuth,
    requireFeature(config, 'CHARTS'),
    async (req, res, next) => {
      try {
        const parsed = CashflowQuerySchema.safeParse(req.query);
        if (!parsed.success) {
          throw new ApiError(400, 'VALIDATION_ERROR', 'Parameter months harus bilangan bulat 1-12');
        }
        res.status(200).json(await getCashflow(config, repos, parsed.data.months));
      } catch (err) {
        next(err);
      }
    },
  );

  return { key: 'dashboard', routes: router, menu: ['DASHBOARD'] };
}
