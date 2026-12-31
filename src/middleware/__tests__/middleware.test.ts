import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler, notFoundHandler } from '../../errors/error-handler.js';
import { redact } from '../../logging/logger.js';
import { buildMenus } from '../../config/menus.js';
import { validateFeatureModel } from '../../config/validator.js';
import { createRequireAuth, SESSION_COOKIE } from '../require-auth.js';
import { requireRole } from '../require-role.js';
import { isFeatureActive, requireFeature } from '../require-feature.js';
import { originCheck } from '../origin-check.js';

const p1 = validateFeatureModel({
  product: 'Kas HMTI',
  organization: { name: 'HMTI', code: 'HMTI', openingBalance: 300000 },
  features: { monthlyBudget: false, dashboard: [], export: [] },
});
const p3 = validateFeatureModel({
  product: 'Kas BEM',
  organization: { name: 'BEM', code: 'BEM', openingBalance: 200000 },
  features: { monthlyBudget: false, dashboard: ['SUMMARY_CARDS'], export: ['PDF'] },
});

function testApp(setup: (app: express.Express) => void): express.Express {
  const app = express();
  app.use(cookieParser());
  setup(app);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

describe('Middleware Fase 1', () => {
  it('requireAuth menolak permintaan tanpa cookie kasmawa_session', async () => {
    const requireAuth = createRequireAuth({
      findSesiById: async (id) =>
        id === 'token-uji'
          ? {
              id,
              akunId: 1n,
              createdAt: new Date(),
              expiresAt: new Date(Date.now() + 60_000),
            }
          : null,
      findAkunById: async (id) => ({
        id,
        email: 'bendahara@kasmawa.test',
        passwordHash: '',
        peran: 'BENDAHARA',
        organisasiId: 1n,
      }),
    } as never);
    const app = testApp((a) =>
      a.get('/protected', requireAuth, (_req, res) => res.sendStatus(200)),
    );
    const res = await request(app).get('/protected');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'UNAUTHENTICATED', message: expect.any(String) });

    const ok = await request(app).get('/protected').set('Cookie', `${SESSION_COOKIE}=token-uji`);
    expect(ok.status).toBe(200);
  });

  it('requireRole mengembalikan 403 bila peran tidak diizinkan', async () => {
    const app = testApp((a) =>
      a.get('/bendahara', requireRole('BENDAHARA'), (_req, res) => res.sendStatus(200)),
    );
    expect((await request(app).get('/bendahara')).status).toBe(403);
    const forbidden = await request(app).get('/bendahara');
    expect(forbidden.body.error).toBe('FORBIDDEN');
  });

  it('requireFeature membedakan fitur aktif dan nonaktif', () => {
    expect(isFeatureActive(p1, 'Data Anggota')).toBe(true);
    expect(isFeatureActive(p1, 'CSV')).toBe(false);
    expect(isFeatureActive(p3, 'PDF')).toBe(true);
    expect(isFeatureActive(p3, 'monthlyBudget')).toBe(false);
    expect(buildMenus(p3)).toContain('DASHBOARD');
  });

  it('requireFeature menjawab 404 NOT_FOUND untuk fitur nonaktif', async () => {
    const app = testApp((a) =>
      a.get('/pdf', requireFeature(p1, 'PDF'), (_req, res) => res.sendStatus(200)),
    );
    const res = await request(app).get('/pdf');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('NOT_FOUND');
  });

  it('originCheck menolak Origin berbeda pada mutasi', async () => {
    const app = testApp((a) => {
      a.use(originCheck('https://kasmawa.example'));
      a.post('/tulis', (_req, res) => res.sendStatus(201));
    });
    const res = await request(app).post('/tulis').set('Origin', 'https://jahat.example');
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('FORBIDDEN');

    const allowed = await request(app).post('/tulis').set('Origin', 'https://kasmawa.example');
    expect(allowed.status).toBe(201);

    const withoutOrigin = await request(app).post('/tulis');
    expect(withoutOrigin.status).toBe(201);
  });

  it('errorHandler menyamarkan error tak terduga sebagai 500 INTERNAL_ERROR', async () => {
    const app = testApp((a) =>
      a.get('/boom', () => {
        throw new Error('postgresql://kasmawa:rahasia@db:5432/kasmawa');
      }),
    );
    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: 'INTERNAL_ERROR',
      message: 'Terjadi kesalahan pada server',
    });
  });

  it('redact menyembunyikan kredensial dan connection string pada log', () => {
    const result = redact({
      passwordHash: 'hash-rahasia',
      DATABASE_URL: 'postgresql://user:pass@host:5432/db',
      msg: 'Gagal terhubung ke postgresql://user:pass@host:5432/db',
      nested: { token: 'abc123', product: 'Kas HMTI' },
    });
    expect(result).toEqual({
      passwordHash: '[REDACTED]',
      DATABASE_URL: '[REDACTED]',
      msg: 'Gagal terhubung ke [REDACTED]',
      nested: { token: '[REDACTED]', product: 'Kas HMTI' },
    });
  });
});
