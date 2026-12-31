import { Router } from 'express';
import { z } from 'zod';
import type { ProductConfig } from '../../config/schema.js';
import type { Repositories } from '../../db/repositories.js';
import { ApiError } from '../../errors/api-error.js';
import { createRequireAuth } from '../../middleware/require-auth.js';
import { requireFeature } from '../../middleware/require-feature.js';
import { requireRole } from '../../middleware/require-role.js';
import {
  createIncome,
  deleteIncome,
  listIncomes,
  updateIncome,
} from '../../services/income-service.js';

const MonthSchema = z.string().regex(/^\d{4}-\d{2}$/);
const IdSchema = z.coerce.number().int().positive();

const ListQuerySchema = z.object({
  month: MonthSchema.optional(),
  sumber: z.enum(['IURAN', 'SPONSOR', 'DANUS', 'LAINNYA']).optional(),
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

const IncomeBodySchema = z
  .object({
    tanggalPemasukan: z.string(),
    jumlahPemasukan: z.number().int().positive(),
    sumber: z.enum(['IURAN', 'SPONSOR', 'DANUS', 'LAINNYA']),
    keterangan: z.string().trim().max(500).optional().nullable(),
    anggotaId: z.number().int().positive().optional().nullable(),
  })
  .strict();

const IncomePatchSchema = IncomeBodySchema.partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Minimal satu field harus diisi' });

export function createIncomesRouter(config: ProductConfig, repos: Repositories): Router {
  const router = Router();
  const requireAuth = createRequireAuth(repos.auth);
  const feature = requireFeature(config, 'Pemasukan');
  const bendahara = requireRole('BENDAHARA');

  router.get('/incomes', requireAuth, feature, async (req, res, next) => {
    try {
      const parsed = ListQuerySchema.safeParse(req.query);
      if (!parsed.success)
        throw new ApiError(400, 'VALIDATION_ERROR', 'Parameter pencarian tidak valid');
      const q = parsed.data;
      const result = await listIncomes(
        {
          month: q.month,
          sumber: q.sumber,
          anggotaId: q.anggotaId ? BigInt(q.anggotaId) : undefined,
          q: q.q,
          page: q.page,
          pageSize: q.pageSize,
        },
        repos.incomes,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/incomes', requireAuth, bendahara, feature, async (req, res, next) => {
    try {
      const parsed = IncomeBodySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Data pemasukan tidak valid',
        );
      }
      const created = await createIncome(parsed.data, repos);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/incomes/:id', requireAuth, bendahara, feature, async (req, res, next) => {
    try {
      const id = IdSchema.safeParse(req.params.id);
      if (!id.success) throw new ApiError(400, 'VALIDATION_ERROR', 'ID pemasukan tidak valid');
      const parsed = IncomePatchSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Data pemasukan tidak valid',
        );
      }
      const updated = await updateIncome(BigInt(id.data), parsed.data, repos);
      res.status(200).json(updated);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/incomes/:id', requireAuth, bendahara, feature, async (req, res, next) => {
    try {
      const id = IdSchema.safeParse(req.params.id);
      if (!id.success) throw new ApiError(400, 'VALIDATION_ERROR', 'ID pemasukan tidak valid');
      await deleteIncome(BigInt(id.data), repos);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
