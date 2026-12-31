import { Router } from 'express';
import { z } from 'zod';
import type { ProductConfig } from '../../config/schema.js';
import type { Repositories } from '../../db/repositories.js';
import { ApiError } from '../../errors/api-error.js';
import { createRequireAuth } from '../../middleware/require-auth.js';
import { requireFeature } from '../../middleware/require-feature.js';
import { requireRole } from '../../middleware/require-role.js';
import { createMember, listMembers, updateMember } from '../../services/member-service.js';

const ListQuerySchema = z.object({
  q: z.string().trim().optional(),
  aktif: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce
    .number()
    .int()
    .positive()
    .transform((n) => Math.min(n, 200))
    .default(50),
});

const MemberFields = z.object({
  nim: z.string().trim().min(1),
  namaAnggota: z.string().trim().min(1),
  jabatan: z.string().trim().min(1),
  aktif: z.boolean().default(true),
});

const CreateMemberSchema = MemberFields.strict();
const UpdateMemberSchema = MemberFields.partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Minimal satu field harus diisi' });
const IdSchema = z.coerce.number().int().positive();

export function createMembersRouter(config: ProductConfig, repos: Repositories): Router {
  const router = Router();
  const requireAuth = createRequireAuth(repos.auth);
  const feature = requireFeature(config, 'Data Anggota');
  const bendahara = requireRole('BENDAHARA');

  router.get('/members', requireAuth, feature, async (req, res, next) => {
    try {
      const parsed = ListQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Parameter pencarian tidak valid');
      }
      const { q, aktif, page, pageSize } = parsed.data;
      const result = await listMembers(
        { q, aktif: aktif === undefined ? undefined : aktif === 'true', page, pageSize },
        repos.members,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/members', requireAuth, bendahara, feature, async (req, res, next) => {
    try {
      const parsed = CreateMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Data anggota tidak valid',
        );
      }
      const org = await repos.auth.findOrganisasi();
      if (!org) {
        throw new ApiError(404, 'NOT_FOUND', 'Organisasi tidak ditemukan');
      }
      const created = await createMember(parsed.data, org.id, repos.members);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/members/:id', requireAuth, bendahara, feature, async (req, res, next) => {
    try {
      const id = IdSchema.safeParse(req.params.id);
      if (!id.success) throw new ApiError(400, 'VALIDATION_ERROR', 'ID anggota tidak valid');
      const parsed = UpdateMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Data anggota tidak valid',
        );
      }
      const updated = await updateMember(BigInt(id.data), parsed.data, repos.members);
      res.status(200).json(updated);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
