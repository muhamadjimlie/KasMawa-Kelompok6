import { ProductConfigSchema, type ProductConfig } from './schema.js';

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

/** Kunci yang dipakai untuk mencoba menonaktifkan fitur inti (selalu aktif). */
export const CORE_DISABLE_KEYS: Record<string, string> = {
  dataAnggota: 'Data Anggota',
  pemasukan: 'Pemasukan',
  pengeluaran: 'Pengeluaran',
  laporanKas: 'Laporan Kas',
};

/** Petunjuk grup OR: induk "Dashboard"/"Ekspor" dipilih tanpa turunan. */
const GROUP_HINT_KEYS = new Set(['dashboardEnabled', 'exportEnabled']);

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function stripGroupHints(raw: unknown): unknown {
  const root = asRecord(raw);
  const features = asRecord(root?.features);
  if (!root || !features) return raw;
  const cleanedFeatures: Record<string, unknown> = { ...features };
  for (const key of GROUP_HINT_KEYS) delete cleanedFeatures[key];
  if (cleanedFeatures.dashboard === true) delete cleanedFeatures.dashboard;
  if (cleanedFeatures.export === true) delete cleanedFeatures.export;
  return { ...root, features: cleanedFeatures };
}

function formatZodIssues(issues: { path: (string | number)[]; message: string }[]): string {
  return issues
    .slice(0, 3)
    .map((issue) => `${issue.path.join('.') || 'konfigurasi'}: ${issue.message}`)
    .join('; ');
}

/**
 * Validasi model fitur sesuai urutan §5.4 dokumen arsitektur:
 * fitur wajib → grup OR → C1/C2 → organisasi → monthlyBudget.limit.
 */
export function validateFeatureModel(raw: unknown): ProductConfig {
  const root = asRecord(raw);
  const features = asRecord(root?.features);

  // 1. Fitur wajib tidak boleh dinonaktifkan
  for (const [key, label] of Object.entries(CORE_DISABLE_KEYS)) {
    if (features?.[key] === false) {
      throw new ConfigurationError(`Fitur wajib tidak boleh dinonaktifkan: ${label}`);
    }
  }

  // 2. Grup OR bila induk dipilih tanpa satu pun turunan
  const dashboardSelected =
    features?.dashboardEnabled === true ||
    features?.dashboard === true ||
    (Array.isArray(features?.dashboard) && features.dashboard.length > 0);
  const exportSelected =
    features?.exportEnabled === true ||
    features?.export === true ||
    (Array.isArray(features?.export) && features.export.length > 0);

  const parsed = ProductConfigSchema.safeParse(stripGroupHints(raw));
  if (!parsed.success) {
    throw new ConfigurationError(
      `Konfigurasi tidak valid: ${formatZodIssues(parsed.error.issues)}`,
    );
  }

  const config = parsed.data;
  const { monthlyBudget, dashboard, export: exp } = config.features;

  if (dashboardSelected && dashboard.length === 0) {
    throw new ConfigurationError(
      'Dashboard membutuhkan minimal satu dari Kartu Ringkasan atau Grafik',
    );
  }
  if (exportSelected && exp.length === 0) {
    throw new ConfigurationError('Ekspor membutuhkan minimal satu dari CSV atau PDF');
  }

  // 3. Batasan lintas-pohon C1 & C2
  if (exp.includes('PDF') && !dashboard.includes('SUMMARY_CARDS')) {
    throw new ConfigurationError('PDF membutuhkan Kartu Ringkasan (C1)');
  }
  if (monthlyBudget && !dashboard.includes('CHARTS')) {
    throw new ConfigurationError('Anggaran Bulanan membutuhkan Grafik (C2)');
  }

  // 4. Data organisasi
  if (!config.organization.name.trim() || !config.organization.code.trim()) {
    throw new ConfigurationError('Nama dan kode organisasi wajib diisi');
  }
  if (config.organization.openingBalance < 0) {
    throw new ConfigurationError('saldoAwal tidak boleh negatif');
  }

  // 5. Batas anggaran (FR-CFG-03)
  if (monthlyBudget && (!config.monthlyBudget || config.monthlyBudget.limit <= 0)) {
    throw new ConfigurationError(
      'Batas anggaran harus lebih besar dari 0 bila Anggaran Bulanan dipilih',
    );
  }

  return config;
}
