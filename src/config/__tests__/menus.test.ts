import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildMenus, configToResponse } from '../menus.js';
import { validateFeatureModel } from '../validator.js';

function fixture(name: string) {
  return JSON.parse(
    readFileSync(
      fileURLToPath(new URL(`../../../config/products/${name}`, import.meta.url)),
      'utf8',
    ),
  );
}

const CORE = ['DATA_ANGGOTA', 'PEMASUKAN', 'PENGELUARAN', 'LAPORAN_KAS'];

describe('buildMenus & configToResponse (FR-CFG-02)', () => {
  it('P1 menyembunyikan seluruh fitur opsional', () => {
    const config = validateFeatureModel(fixture('p1-kas-hmti.json'));
    expect(buildMenus(config)).toEqual([...CORE, 'PENGATURAN_AKUN']);
    expect(configToResponse(config)).toEqual({
      product: 'Kas HMTI',
      organization: { name: 'HMTI', code: 'HMTI' },
      features: { monthlyBudget: false, dashboard: [], export: [] },
      menus: [...CORE, 'PENGATURAN_AKUN'],
      monthlyBudgetLimit: null,
    });
  });

  it('P2 menampilkan Dashboard & Anggaran Bulanan beserta limitnya', () => {
    const config = validateFeatureModel(fixture('p2-kas-hmif.json'));
    expect(buildMenus(config)).toEqual([
      'DASHBOARD',
      ...CORE,
      'ANGGARAN_BULANAN',
      'PENGATURAN_AKUN',
    ]);
    expect(configToResponse(config).monthlyBudgetLimit).toBe(1000000);
  });

  it('P3 menampilkan Dashboard tanpa Anggaran Bulanan', () => {
    const config = validateFeatureModel(fixture('p3-kas-bem.json'));
    expect(buildMenus(config)).toEqual(['DASHBOARD', ...CORE, 'PENGATURAN_AKUN']);
    expect(configToResponse(config).features.export).toEqual(['PDF']);
  });
});
