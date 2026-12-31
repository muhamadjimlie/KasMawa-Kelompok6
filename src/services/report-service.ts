import { ApiError } from '../errors/api-error.js';
import type { Repositories } from '../db/repositories.js';
import { formatDateOnly, monthRangeUtc } from './transaction-service.js';

export interface ReportRow {
  tanggal: string;
  jenis: 'PEMASUKAN' | 'PENGELUARAN';
  nomor: string;
  keterangan: string;
  sumber: 'IURAN' | 'SPONSOR' | 'DANUS' | 'LAINNYA' | null;
  anggota: string | null;
  jumlah: number;
  saldoBerjalan: number;
}

export interface MonthlyReport {
  bulan: string;
  saldoAwal: number;
  totalPemasukan: number;
  totalPengeluaran: number;
  saldoAkhir: number;
  rincianPemasukanPerSumber: {
    IURAN: number;
    SPONSOR: number;
    DANUS: number;
    LAINNYA: number;
  };
  transaksi: ReportRow[];
}

function parseMonth(month: string): { y: number; m: number } {
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Parameter month harus berformat YYYY-MM');
  }
  const parts = month.split('-').map(Number);
  const y = parts[0];
  const m = parts[1];
  if (y === undefined || m === undefined || m < 1 || m > 12) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Bulan tidak valid');
  }
  return { y, m };
}

export function previousMonth(month: string): string {
  const { y, m } = parseMonth(month);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export async function getMonthlyReport(
  month: string,
  repos: Repositories,
  filter: {
    q?: string;
    jenis?: 'PEMASUKAN' | 'PENGELUARAN';
    sumber?: string;
    anggotaId?: number;
  } = {},
): Promise<MonthlyReport> {
  parseMonth(month);
  const org = await repos.auth.findOrganisasi();
  if (!org) throw new ApiError(404, 'NOT_FOUND', 'Organisasi tidak ditemukan');

  const range = monthRangeUtc(month);
  const [incomes, expenses] = await Promise.all([
    repos.client.pemasukan.findMany({
      where: { tanggalPemasukan: range },
      include: { anggota: { select: { id: true, namaAnggota: true } } },
      orderBy: [{ tanggalPemasukan: 'asc' }, { id: 'asc' }],
    }),
    repos.client.pengeluaran.findMany({
      where: { tanggalPengeluaran: range },
      include: { anggota: { select: { id: true, namaAnggota: true } } },
      orderBy: [{ tanggalPengeluaran: 'asc' }, { id: 'asc' }],
    }),
  ]);

  // AB-6: saldoAwal = saldo akhir bulan sebelumnya, atau saldoAwal organisasi untuk bulan pertama.
  const before = { lt: range.gte };
  const [inBefore, outBefore, anyBeforeIncome, anyBeforeExpense] = await Promise.all([
    repos.client.pemasukan.aggregate({
      where: { tanggalPemasukan: before },
      _sum: { jumlahPemasukan: true },
    }),
    repos.client.pengeluaran.aggregate({
      where: { tanggalPengeluaran: before },
      _sum: { jumlahPengeluaran: true },
    }),
    repos.client.pemasukan.findFirst({ where: { tanggalPemasukan: before }, select: { id: true } }),
    repos.client.pengeluaran.findFirst({
      where: { tanggalPengeluaran: before },
      select: { id: true },
    }),
  ]);
  const hasPrev = Boolean(anyBeforeIncome || anyBeforeExpense);
  const saldoAwal = hasPrev
    ? org.saldoAwal +
      (inBefore._sum.jumlahPemasukan ?? 0n) -
      (outBefore._sum.jumlahPengeluaran ?? 0n)
    : org.saldoAwal;

  const totalPemasukan = incomes.reduce((a, r) => a + r.jumlahPemasukan, 0n);
  const totalPengeluaran = expenses.reduce((a, r) => a + r.jumlahPengeluaran, 0n);
  const saldoAkhir = saldoAwal + totalPemasukan - totalPengeluaran;

  const rincian = { IURAN: 0n, SPONSOR: 0n, DANUS: 0n, LAINNYA: 0n };
  for (const row of incomes) rincian[row.sumber] += row.jumlahPemasukan;

  type Row = ReportRow & {
    _ts: number;
    _id: bigint;
    _jenis: 'PEMASUKAN' | 'PENGELUARAN';
    _sumberRaw: string | null;
    _anggotaId: number | null;
  };
  const merged: Row[] = [
    ...incomes.map((r) => ({
      _ts: r.tanggalPemasukan.getTime(),
      _id: r.id,
      _jenis: 'PEMASUKAN' as const,
      _sumberRaw: r.sumber,
      _anggotaId: r.anggotaId ? Number(r.anggotaId) : null,
      tanggal: formatDateOnly(r.tanggalPemasukan),
      jenis: 'PEMASUKAN' as const,
      nomor: r.nomorPemasukan,
      keterangan: r.keterangan ?? '',
      sumber: r.sumber,
      anggota: r.anggota?.namaAnggota ?? null,
      jumlah: Number(r.jumlahPemasukan),
      saldoBerjalan: 0,
    })),
    ...expenses.map((r) => ({
      _ts: r.tanggalPengeluaran.getTime(),
      _id: r.id,
      _jenis: 'PENGELUARAN' as const,
      _sumberRaw: null,
      _anggotaId: Number(r.anggotaId),
      tanggal: formatDateOnly(r.tanggalPengeluaran),
      jenis: 'PENGELUARAN' as const,
      nomor: r.nomorPengeluaran,
      keterangan: r.keperluan,
      sumber: null,
      anggota: r.anggota.namaAnggota,
      jumlah: Number(r.jumlahPengeluaran),
      saldoBerjalan: 0,
    })),
  ].sort((a, b) => a._ts - b._ts || (a._id < b._id ? -1 : a._id > b._id ? 1 : 0));

  let running = saldoAwal;
  for (const row of merged) {
    running =
      row.jenis === 'PEMASUKAN' ? running + BigInt(row.jumlah) : running - BigInt(row.jumlah);
    row.saldoBerjalan = Number(running);
  }

  const q = filter.q?.trim().toLowerCase();
  const filtered = merged.filter((row) => {
    if (filter.jenis && row._jenis !== filter.jenis) return false;
    if (filter.sumber && row._sumberRaw !== filter.sumber) return false;
    if (filter.anggotaId !== undefined && row._anggotaId !== filter.anggotaId) return false;
    if (q && !row.keterangan.toLowerCase().includes(q)) return false;
    return true;
  });

  return {
    bulan: month,
    saldoAwal: Number(saldoAwal),
    totalPemasukan: Number(totalPemasukan),
    totalPengeluaran: Number(totalPengeluaran),
    saldoAkhir: Number(saldoAkhir),
    rincianPemasukanPerSumber: {
      IURAN: Number(rincian.IURAN),
      SPONSOR: Number(rincian.SPONSOR),
      DANUS: Number(rincian.DANUS),
      LAINNYA: Number(rincian.LAINNYA),
    },
    transaksi: filtered.map(({ _ts, _id, _jenis, _sumberRaw, _anggotaId, ...row }) => row),
  };
}
