import type { Prisma } from '@prisma/client';
import { ApiError } from '../errors/api-error.js';

export type TxClient = Prisma.TransactionClient;

export const TX_OPTIONS = {
  isolationLevel: 'Serializable' as const,
  maxWait: 5000,
  timeout: 10000,
};

/** Kunci baris organisasi + hitung saldo berjalan secara atomik. */
export async function lockedSaldoKas(tx: TxClient): Promise<bigint> {
  const rows = await tx.$queryRaw<Array<{ saldo_awal: bigint }>>`
    SELECT "saldoAwal" AS saldo_awal FROM "Organisasi" LIMIT 1 FOR UPDATE
  `;
  const saldoAwal = rows[0]?.saldo_awal;
  if (saldoAwal === undefined) throw new ApiError(404, 'NOT_FOUND', 'Organisasi tidak ditemukan');
  const totalMasuk = await tx.pemasukan.aggregate({ _sum: { jumlahPemasukan: true } });
  const totalKeluar = await tx.pengeluaran.aggregate({ _sum: { jumlahPengeluaran: true } });
  return (
    saldoAwal + (totalMasuk._sum.jumlahPemasukan ?? 0n) - (totalKeluar._sum.jumlahPengeluaran ?? 0n)
  );
}

export function parseDateOnly(value: string, field: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ApiError(400, 'VALIDATION_ERROR', `${field} harus berformat YYYY-MM-DD`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, 'VALIDATION_ERROR', `${field} tidak valid`);
  }
  return date;
}

export function formatDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function monthRangeUtc(month: string): { gte: Date; lt: Date } {
  const parts = month.split('-').map(Number);
  const y = parts[0];
  const m = parts[1];
  if (y === undefined || m === undefined)
    throw new ApiError(400, 'VALIDATION_ERROR', 'Bulan tidak valid');
  return {
    gte: new Date(Date.UTC(y, m - 1, 1)),
    lt: new Date(Date.UTC(y, m, 1)),
  };
}

export async function nextIncomeNumber(tx: TxClient): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ n: bigint }>>`SELECT nextval('kasmawa_incomes_seq') AS n`;
  const n = rows[0]?.n;
  if (n === undefined) throw new ApiError(500, 'INTERNAL_ERROR', 'Gagal membuat nomor pemasukan');
  return `MSK-${String(n).padStart(4, '0')}`;
}

export async function nextExpenseNumber(tx: TxClient): Promise<string> {
  const rows = await tx.$queryRaw<
    Array<{ n: bigint }>
  >`SELECT nextval('kasmawa_expenses_seq') AS n`;
  const n = rows[0]?.n;
  if (n === undefined) throw new ApiError(500, 'INTERNAL_ERROR', 'Gagal membuat nomor pengeluaran');
  return `KLR-${String(n).padStart(4, '0')}`;
}

export function assertPositiveAmount(amount: number): void {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Jumlah harus bilangan bulat lebih dari 0');
  }
}
