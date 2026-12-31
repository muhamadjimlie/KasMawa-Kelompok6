import { Router } from 'express';
import { z } from 'zod';
import type { ProductConfig } from '../../config/schema.js';
import type { Repositories } from '../../db/repositories.js';
import { ApiError } from '../../errors/api-error.js';
import { createRequireAuth } from '../../middleware/require-auth.js';
import { requireFeature } from '../../middleware/require-feature.js';
import { requireRole } from '../../middleware/require-role.js';
import type { BudgetPolicy } from '../../services/budget-policy.js';
import {
  createExpense,
  deleteExpense,
  listExpenses,
  updateExpense,
} from '../../services/expense-service.js';

const MonthSchema = z.string().regex(/^\d{4}-\d{2}$/);
const IdSchema = z.coerce.number().int().positive();

const ListQuerySchema = z.object({
  month: MonthSchema.optional(),
  anggotaId: z.coerce.number().int().positive().optional(),
  q: z.string().trim().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce
    .number()
    .int()
    .positive()
    .transform((n) => Math.min(n, 200))
    .default(50),
});

const ExpenseBodySchema = z
  .object({
    tanggalPengeluaran: z.string(),
    jumlahPengeluaran: z.number().int().positive(),
    keperluan: z.string().trim().min(1),
    anggotaId: z.number().int().positive(),
  })
  .strict();

const ExpensePatchSchema = ExpenseBodySchema.partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Minimal satu field harus diisi' });

export function createExpensesRouter(
  config: ProductConfig,
  repos: Repositories,
  budgetPolicy?: BudgetPolicy,
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(repos.auth);
  const feature = requireFeature(config, 'Pengeluaran');
  const bendahara = requireRole('BENDAHARA');

  router.get('/expenses', requireAuth, feature, async (req, res, next) => {
    try {
      const parsed = ListQuerySchema.safeParse(req.query);
      if (!parsed.success)
        throw new ApiError(400, 'VALIDATION_ERROR', 'Parameter pencarian tidak valid');
      const q = parsed.data;
      const result = await listExpenses(
        {
          month: q.month,
          anggotaId: q.anggotaId ? BigInt(q.anggotaId) : undefined,
          q: q.q,
          page: q.page,
          pageSize: q.pageSize,
        },
        repos.expenses,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/expenses', requireAuth, bendahara, feature, async (req, res, next) => {
    try {
      const parsed = ExpenseBodySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Data pengeluaran tidak valid',
        );
      }
      const created = await createExpense(parsed.data, repos, budgetPolicy);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/expenses/:id', requireAuth, bendahara, feature, async (req, res, next) => {
    try {
      const id = IdSchema.safeParse(req.params.id);
      if (!id.success) throw new ApiError(400, 'VALIDATION_ERROR', 'ID pengeluaran tidak valid');
      const parsed = ExpensePatchSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Data pengeluaran tidak valid',
        );
      }
      const updated = await updateExpense(BigInt(id.data), parsed.data, repos, budgetPolicy);
      res.status(200).json(updated);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/expenses/:id', requireAuth, bendahara, feature, async (req, res, next) => {
    try {
      const id = IdSchema.safeParse(req.params.id);
      if (!id.success) throw new ApiError(400, 'VALIDATION_ERROR', 'ID pengeluaran tidak valid');
      await deleteExpense(BigInt(id.data), repos);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
