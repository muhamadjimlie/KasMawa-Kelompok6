import type { ProductConfig } from '../../config/schema.js';
import type { Repositories } from '../../db/repositories.js';
import { ApiError } from '../../errors/api-error.js';
import { monthRangeUtc } from '../../services/transaction-service.js';

export interface MonthlyBudget {
  bulan: string;
  batas: number;
  terpakai: number;
  sisa: number;
}

function isValidMonth(month: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(month)) return false;
  const m = Number(month.slice(5, 7));
  return m >= 1 && m <= 12;
}

/** FR-ANG-01: batas dari konfigurasi, terpakai dari total pengeluaran bulan terpilih. */
export async function getMonthlyBudget(
  month: string,
  config: ProductConfig,
  repos: Repositories,
): Promise<MonthlyBudget> {
  if (!isValidMonth(month)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Parameter bulan tidak valid (month=YYYY-MM)');
  }
  const limit = config.monthlyBudget?.limit;
  if (!config.features.monthlyBudget || limit === undefined) {
    throw new ApiError(404, 'NOT_FOUND', 'Fitur tidak tersedia pada produk ini');
  }
  const org = await repos.auth.findOrganisasi();
  if (!org) throw new ApiError(404, 'NOT_FOUND', 'Organisasi tidak ditemukan');

  const agg = await repos.client.pengeluaran.aggregate({
    where: { tanggalPengeluaran: monthRangeUtc(month) },
    _sum: { jumlahPengeluaran: true },
  });
  const terpakai = Number(agg._sum.jumlahPengeluaran ?? 0n);
  return { bulan: month, batas: limit, terpakai, sisa: limit - terpakai };
}
