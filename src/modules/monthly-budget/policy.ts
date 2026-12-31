import type { ProductConfig } from '../../config/schema.js';
import { ApiError } from '../../errors/api-error.js';
import type { BudgetPolicy } from '../../services/budget-policy.js';
import { monthRangeUtc } from '../../services/transaction-service.js';

function monthOf(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatRupiah(value: number): string {
  return `Rp${value.toLocaleString('id-ID')}`;
}

/**
 * AB-4 / FR-ANG-02: tolak pengeluaran bila total bulan target melebihi batas konfigurasi.
 * Dipanggil di dalam transaksi yang sudah mengunci baris Organisasi.
 */
export function createBudgetPolicy(config: ProductConfig): BudgetPolicy | undefined {
  const limit = config.monthlyBudget?.limit;
  if (!config.features.monthlyBudget || limit === undefined) return undefined;
  const batas = BigInt(limit);

  return {
    async assertCanSpend(tx, { tanggal, jumlah, excludeId }) {
      const range = monthRangeUtc(monthOf(tanggal));
      const agg = await tx.pengeluaran.aggregate({
        where: {
          tanggalPengeluaran: range,
          ...(excludeId === undefined ? {} : { id: { not: excludeId } }),
        },
        _sum: { jumlahPengeluaran: true },
      });
      const terpakai = agg._sum.jumlahPengeluaran ?? 0n;
      if (terpakai + jumlah > batas) {
        const sisa = batas - terpakai;
        throw new ApiError(
          400,
          'BUDGET_EXCEEDED',
          `Anggaran bulanan tidak cukup, sisa anggaran ${formatRupiah(Number(sisa))}`,
        );
      }
    },
  };
}
