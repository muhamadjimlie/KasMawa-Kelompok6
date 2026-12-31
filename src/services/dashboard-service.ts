import type { ProductConfig } from '../config/schema.js';
import type { Repositories } from '../db/repositories.js';
import { ApiError } from '../errors/api-error.js';
import { monthRangeUtc } from './transaction-service.js';

export interface DashboardSummary {
  saldoKas: number;
  pemasukanBulanIni: number;
  pengeluaranBulanIni: number;
  jumlahAnggotaAktif: number;
}

export interface CashflowPoint {
  bulan: string;
  pemasukan: number;
  pengeluaran: number;
}

export interface CashflowResponse {
  months: number;
  series: CashflowPoint[];
  anggaran?: { batas: number; terpakai: number; sisa: number };
}

/**
 * FR-DSH-01: saldo kas (AB-1), pemasukan & pengeluaran bulan berjalan, jumlah anggota aktif.
 * Tanggal transaksi disimpan sebagai DATE UTC sehingga batas bulan dihitung dalam UTC.
 */
export async function getDashboardSummary(
  repos: Repositories,
  now: Date = new Date(),
): Promise<DashboardSummary> {
  const org = await repos.auth.findOrganisasi();
  if (!org) throw new ApiError(404, 'NOT_FOUND', 'Organisasi tidak ditemukan');

  const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const range = monthRangeUtc(month);

  const [inAll, outAll, inMonth, outMonth, jumlahAnggotaAktif] = await Promise.all([
    repos.client.pemasukan.aggregate({ _sum: { jumlahPemasukan: true } }),
    repos.client.pengeluaran.aggregate({ _sum: { jumlahPengeluaran: true } }),
    repos.client.pemasukan.aggregate({
      where: { tanggalPemasukan: range },
      _sum: { jumlahPemasukan: true },
    }),
    repos.client.pengeluaran.aggregate({
      where: { tanggalPengeluaran: range },
      _sum: { jumlahPengeluaran: true },
    }),
    repos.client.anggota.count({ where: { aktif: true } }),
  ]);

  const saldoKas =
    org.saldoAwal + (inAll._sum.jumlahPemasukan ?? 0n) - (outAll._sum.jumlahPengeluaran ?? 0n);

  return {
    saldoKas: Number(saldoKas),
    pemasukanBulanIni: Number(inMonth._sum.jumlahPemasukan ?? 0n),
    pengeluaranBulanIni: Number(outMonth._sum.jumlahPengeluaran ?? 0n),
    jumlahAnggotaAktif,
  };
}

function monthKey(year: number, monthIndex: number): string {
  const d = new Date(Date.UTC(year, monthIndex, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * FR-DSH-02/03: arus kas N bulan terakhir (termasuk bulan berjalan) dan pemakaian anggaran
 * bulan berjalan bila Anggaran Bulanan + Grafik sama-sama aktif.
 */
export async function getCashflow(
  config: ProductConfig,
  repos: Repositories,
  months = 6,
  now: Date = new Date(),
): Promise<CashflowResponse> {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const start = new Date(Date.UTC(y, m - (months - 1), 1));
  const end = new Date(Date.UTC(y, m + 1, 1));

  const [incomes, expenses] = await Promise.all([
    repos.client.pemasukan.findMany({
      where: { tanggalPemasukan: { gte: start, lt: end } },
      select: { tanggalPemasukan: true, jumlahPemasukan: true },
    }),
    repos.client.pengeluaran.findMany({
      where: { tanggalPengeluaran: { gte: start, lt: end } },
      select: { tanggalPengeluaran: true, jumlahPengeluaran: true },
    }),
  ]);

  const buckets = new Map<string, { pemasukan: bigint; pengeluaran: bigint }>();
  const keys: string[] = [];
  for (let offset = -(months - 1); offset <= 0; offset += 1) {
    const d = new Date(Date.UTC(y, m + offset, 1));
    const key = monthKey(d.getUTCFullYear(), d.getUTCMonth());
    keys.push(key);
    buckets.set(key, { pemasukan: 0n, pengeluaran: 0n });
  }
  for (const row of incomes) {
    const key = `${row.tanggalPemasukan.getUTCFullYear()}-${String(
      row.tanggalPemasukan.getUTCMonth() + 1,
    ).padStart(2, '0')}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.pemasukan += row.jumlahPemasukan;
  }
  for (const row of expenses) {
    const key = `${row.tanggalPengeluaran.getUTCFullYear()}-${String(
      row.tanggalPengeluaran.getUTCMonth() + 1,
    ).padStart(2, '0')}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.pengeluaran += row.jumlahPengeluaran;
  }

  const series: CashflowPoint[] = keys.map((bulan) => {
    const bucket = buckets.get(bulan)!;
    return {
      bulan,
      pemasukan: Number(bucket.pemasukan),
      pengeluaran: Number(bucket.pengeluaran),
    };
  });

  const result: CashflowResponse = { months, series };
  if (
    config.features.monthlyBudget &&
    config.features.dashboard.includes('CHARTS') &&
    config.monthlyBudget
  ) {
    const batas = config.monthlyBudget.limit;
    const terpakai = series[series.length - 1]?.pengeluaran ?? 0;
    result.anggaran = { batas, terpakai, sisa: batas - terpakai };
  }
  return result;
}
