import { Router } from 'express';
import { z } from 'zod';
import type { ProductConfig } from '../../config/schema.js';
import type { Repositories } from '../../db/repositories.js';
import { ApiError } from '../../errors/api-error.js';
import { createRequireAuth, SESSION_COOKIE } from '../../middleware/require-auth.js';
import { requireRole } from '../../middleware/require-role.js';
import { changeOrResetPassword, login, SESSION_TTL_MS } from '../../services/auth-service.js';

const LoginSchema = z
  .object({ email: z.string().trim().email(), password: z.string().min(1) })
  .strict();

const PasswordSchema = z
  .object({
    oldPassword: z.string().min(1),
    newPassword: z.string().min(8, 'Kata sandi baru minimal 8 karakter'),
    targetAkunId: z.number().int().positive().optional(),
  })
  .strict();

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax' as const,
  path: '/',
};

export function createAuthRouter(config: ProductConfig, repos: Repositories): Router {
  const router = Router();
  const requireAuth = createRequireAuth(repos.auth);

  router.post('/auth/login', async (req, res, next) => {
    try {
      const parsed = LoginSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Email atau kata sandi tidak valid');
      }
      const result = await login(parsed.data, config, repos);
      res.cookie(SESSION_COOKIE, result.token, { ...COOKIE_OPTIONS, maxAge: SESSION_TTL_MS });
      res.status(200).json(result.body);
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/logout', requireAuth, async (req, res, next) => {
    try {
      await repos.auth.deleteSesiById(req.cookies[SESSION_COOKIE] as string);
      res.clearCookie(SESSION_COOKIE, COOKIE_OPTIONS);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  /**
   * Daftar akun untuk pemilihan target reset password di layar Pengaturan akun (FR-USR-04).
   * Hanya Bendahara; tidak pernah mengembalikan passwordHash.
   */
  router.get('/accounts', requireAuth, requireRole('BENDAHARA'), async (_req, res, next) => {
    try {
      const akun = await repos.auth.listAkun();
      res.status(200).json({
        data: akun.map((a) => ({ id: Number(a.id), email: a.email, peran: a.peran })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/auth/password', requireAuth, async (req, res, next) => {
    try {
      const parsed = PasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Data kata sandi tidak valid',
        );
      }
      await changeOrResetPassword(req.auth!, parsed.data, repos);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
