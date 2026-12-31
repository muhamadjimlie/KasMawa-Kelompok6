import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { validateFeatureModel } from '../config/validator.js';

function fixture(path: string) {
  return JSON.parse(
    readFileSync(fileURLToPath(new URL(`../../config/${path}`, import.meta.url)), 'utf8'),
  );
}

const p1 = validateFeatureModel(fixture('products/p1-kas-hmti.json'));
const p2 = validateFeatureModel(fixture('products/p2-kas-hmif.json'));
const p3 = validateFeatureModel(fixture('products/p3-kas-bem.json'));

describe('GET /api/config & skeleton Fase 1', () => {
  it('TC-CFG-02-01: P1 mengembalikan 200 dengan menu tanpa fitur opsional', async () => {
    const res = await request(createApp(p1)).get('/api/config');
    expect(res.status).toBe(200);
    expect(res.body.product).toBe('Kas HMTI');
    expect(res.body.menus).toEqual([
      'DATA_ANGGOTA',
      'PEMASUKAN',
      'PENGELUARAN',
      'LAPORAN_KAS',
      'PENGATURAN_AKUN',
    ]);
    expect(res.body.features).toEqual({ monthlyBudget: false, dashboard: [], export: [] });
    expect(res.body.monthlyBudgetLimit).toBeNull();
  });

  it('P2 mengembalikan limit anggaran & menu Anggaran Bulanan', async () => {
    const res = await request(createApp(p2)).get('/api/config');
    expect(res.status).toBe(200);
    expect(res.body.menus).toContain('ANGGARAN_BULANAN');
    expect(res.body.monthlyBudgetLimit).toBe(1000000);
  });

  it('P3 mengembalikan ekspor PDF & Dashboard', async () => {
    const res = await request(createApp(p3)).get('/api/config');
    expect(res.status).toBe(200);
    expect(res.body.features.export).toEqual(['PDF']);
    expect(res.body.menus).toContain('DASHBOARD');
    expect(res.body.menus).not.toContain('ANGGARAN_BULANAN');
  });

  it('TC-CFG-02-02: endpoint fitur nonaktif menjawab 404 NOT_FOUND', async () => {
    const res = await request(createApp(p1)).get('/api/dashboard/summary');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('NOT_FOUND');
    expect(res.body.message).toBe('Fitur tidak tersedia pada produk ini');
  });

  it('menyembunyikan header x-powered-by', async () => {
    const res = await request(createApp(p1)).get('/api/config');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('mendaftarkan route modul opsional hanya lewat FeatureRegistry (NFR-09)', async () => {
    const routes = Router();
    routes.get('/dashboard/summary', (_req, res) => res.status(200).json({ saldoKas: 0 }));
    const features = new Map([
      ['dashboard' as const, { key: 'dashboard' as const, routes, menu: ['DASHBOARD'] }],
    ]);

    expect((await request(createApp(p3, features)).get('/api/dashboard/summary')).status).toBe(200);
    // Tanpa registri kustom, modul Dashboard P3 terpasang lewat buildFeatureRegistry (butuh sesi).
    expect((await request(createApp(p3)).get('/api/dashboard/summary')).status).toBe(401);
  });
});
