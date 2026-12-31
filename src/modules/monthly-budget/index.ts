import { Router } from 'express';
import { z } from 'zod';
import type { ProductConfig } from '../../config/schema.js';
import type { Repositories } from '../../db/repositories.js';
import { ApiError } from '../../errors/api-error.js';
import { createRequireAuth } from '../../middleware/require-auth.js';
import { requireFeature } from '../../middleware/require-feature.js';
import type { FeatureModule } from '../feature-module.js';
import { createBudgetPolicy } from './policy.js';
import { getMonthlyBudget } from './service.js';

const QuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
});

/** Modul opsional Anggaran Bulanan (FR-ANG-01–03, AB-4). */
export function createMonthlyBudgetModule(
  config: ProductConfig,
  repos: Repositories,
): FeatureModule {
  const router = Router();
  const requireAuth = createRequireAuth(repos.auth);

  router.get(
    '/budgets/monthly',
    requireAuth,
    requireFeature(config, 'monthlyBudget'),
    async (req, res, next) => {
      try {
        const parsed = QuerySchema.safeParse(req.query);
        if (!parsed.success) {
          throw new ApiError(
            400,
            'VALIDATION_ERROR',
            'Parameter bulan tidak valid (month=YYYY-MM)',
          );
        }
        res.status(200).json(await getMonthlyBudget(parsed.data.month, config, repos));
      } catch (err) {
        next(err);
      }
    },
  );

  return {
    key: 'monthlyBudget',
    routes: router,
    menu: ['ANGGARAN_BULANAN'],
    budgetPolicy: createBudgetPolicy(config),
  };
}
