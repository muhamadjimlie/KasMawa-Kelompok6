import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ConfigurationError, validateFeatureModel } from '../validator.js';

function fixture(path: string): unknown {
  return JSON.parse(
    readFileSync(fileURLToPath(new URL(`../../../config/${path}`, import.meta.url)), 'utf8'),
  );
}

const p1 = fixture('products/p1-kas-hmti.json') as Record<string, unknown>;
const p2 = fixture('products/p2-kas-hmif.json') as Record<string, unknown>;
const p3 = fixture('products/p3-kas-bem.json') as Record<string, unknown>;

function withFeatures(base: Record<string, unknown>, features: Record<string, unknown>) {
  return { ...base, features };
}

describe('FR-CFG-01 / FR-CFG-03 — FeatureValidator', () => {
  it('TC-CFG-01-01: PDF tanpa Kartu Ringkasan ditolak (C1)', () => {
    expect(() =>
      validateFeatureModel(
        withFeatures(p1, { monthlyBudget: false, dashboard: [], export: ['PDF'] }),
      ),
    ).toThrow(new ConfigurationError('PDF membutuhkan Kartu Ringkasan (C1)'));
  });

  it('TC-CFG-01-02: Anggaran Bulanan tanpa Grafik ditolak (C2)', () => {
    expect(() =>
      validateFeatureModel(
        withFeatures(p1, {
          monthlyBudget: true,
          dashboard: ['SUMMARY_CARDS'],
          export: [],
        }),
      ),
    ).toThrow(new ConfigurationError('Anggaran Bulanan membutuhkan Grafik (C2)'));
  });

  it('TC-CFG-01-03: Dashboard dipilih tanpa turunan ditolak', () => {
    expect(() =>
      validateFeatureModel(
        withFeatures(p1, {
          dashboardEnabled: true,
          dashboard: [],
        }),
      ),
    ).toThrow(
      new ConfigurationError('Dashboard membutuhkan minimal satu dari Kartu Ringkasan atau Grafik'),
    );
  });

  it('TC-CFG-01-04: Ekspor dipilih tanpa turunan ditolak', () => {
    expect(() =>
      validateFeatureModel(
        withFeatures(p1, {
          exportEnabled: true,
          export: [],
        }),
      ),
    ).toThrow(new ConfigurationError('Ekspor membutuhkan minimal satu dari CSV atau PDF'));
  });

  it('TC-CFG-01-05: fitur wajib tidak boleh dinonaktifkan', () => {
    expect(() => validateFeatureModel(withFeatures(p1, { dataAnggota: false }))).toThrow(
      new ConfigurationError('Fitur wajib tidak boleh dinonaktifkan: Data Anggota'),
    );
  });

  it('TC-CFG-03-01: saldoAwal negatif ditolak', () => {
    expect(() =>
      validateFeatureModel({
        ...p1,
        organization: { ...(p1.organization as object), openingBalance: -1 },
      }),
    ).toThrow(new ConfigurationError('saldoAwal tidak boleh negatif'));
  });

  it('TC-CFG-03-02: batas anggaran 0 bila Anggaran Bulanan aktif ditolak', () => {
    expect(() =>
      validateFeatureModel({
        ...p2,
        features: { monthlyBudget: true, dashboard: ['CHARTS'], export: [] },
        monthlyBudget: { limit: 0 },
      }),
    ).toThrow(
      new ConfigurationError(
        'Batas anggaran harus lebih besar dari 0 bila Anggaran Bulanan dipilih',
      ),
    );
  });

  it('TC-CFG-03-03: nama/kode organisasi kosong ditolak', () => {
    expect(() =>
      validateFeatureModel({ ...p1, organization: { ...(p1.organization as object), name: '  ' } }),
    ).toThrow(new ConfigurationError('Nama dan kode organisasi wajib diisi'));
  });

  it('TC-CFG-01-06: P1, P2 awal, dan P3 valid', () => {
    expect(validateFeatureModel(p1).product).toBe('Kas HMTI');
    expect(validateFeatureModel(p2).features.monthlyBudget).toBe(true);
    expect(validateFeatureModel(p3).features.export).toContain('PDF');
  });

  it('menolak kunci tak dikenal dan tipe salah', () => {
    expect(() => validateFeatureModel({ ...p1, kunciTambahan: 1 })).toThrow(ConfigurationError);
    expect(() => validateFeatureModel(withFeatures(p1, { dashboard: ['INVALID_OPTION'] }))).toThrow(
      ConfigurationError,
    );
  });

  it('menerapkan default features bila bagian features dihilangkan', () => {
    const tanpaFeatures = { ...p1 };
    delete tanpaFeatures.features;
    const config = validateFeatureModel(tanpaFeatures);
    expect(config.features).toEqual({ monthlyBudget: false, dashboard: [], export: [] });
  });
});
