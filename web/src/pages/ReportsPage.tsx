import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiFetch, errorMessage } from '../api';
import { currentMonth, formatRupiah } from '../format';
import type { Member, MonthlyReport, Paged, SumberPemasukan } from '../types';

const SUMBER_OPTIONS: SumberPemasukan[] = ['IURAN', 'SPONSOR', 'DANUS', 'LAINNYA'];

interface ReportFilters {
  q: string;
  jenis: '' | 'PEMASUKAN' | 'PENGELUARAN';
  sumber: '' | SumberPemasukan;
  anggotaId: string;
}

const EMPTY_FILTERS: ReportFilters = { q: '', jenis: '', sumber: '', anggotaId: '' };

export function ReportsPage() {
  const [month, setMonth] = useState(currentMonth());
  const [filters, setFilters] = useState<ReportFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<ReportFilters>(EMPTY_FILTERS);
  const [members, setMembers] = useState<Member[]>([]);
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<Paged<Member>>('/members?pageSize=200')
      .then((res) => setMembers(res.data))
      .catch(() => setMembers([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ month });
      if (applied.q) params.set('q', applied.q);
      if (applied.jenis) params.set('jenis', applied.jenis);
      if (applied.sumber) params.set('sumber', applied.sumber);
      if (applied.anggotaId) params.set('anggotaId', applied.anggotaId);
      const res = await apiFetch<MonthlyReport>(`/reports/monthly?${params.toString()}`);
      setReport(res);
    } catch (err) {
      setError(errorMessage(err));
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [month, applied]);

  useEffect(() => {
    void load();
  }, [load]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: ReportFilters = {
      q: filters.q.trim(),
      jenis: filters.jenis,
      sumber: filters.sumber,
      anggotaId: filters.anggotaId,
    };
    if (
      next.q === applied.q &&
      next.jenis === applied.jenis &&
      next.sumber === applied.sumber &&
      next.anggotaId === applied.anggotaId
    ) {
      void load();
    } else {
      setApplied(next);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Laporan Kas</h1>
        <p className="text-sm text-slate-700">
          Rekap pemasukan, pengeluaran, dan saldo berjalan per bulan.
        </p>
      </div>

      <form
        onSubmit={applyFilters}
        className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label htmlFor="rep-month" className="block text-sm font-medium text-slate-800">
              Bulan laporan
            </label>
            <input
              id="rep-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-slate-900"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="rep-q" className="block text-sm font-medium text-slate-800">
              Cari keterangan
            </label>
            <input
              id="rep-q"
              type="search"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              className="rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-slate-900"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="rep-jenis" className="block text-sm font-medium text-slate-800">
              Jenis transaksi
            </label>
            <select
              id="rep-jenis"
              value={filters.jenis}
              onChange={(e) =>
                setFilters({ ...filters, jenis: e.target.value as ReportFilters['jenis'] })
              }
              className="rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-slate-900"
            >
              <option value="">Semua jenis</option>
              <option value="PEMASUKAN">Pemasukan</option>
              <option value="PENGELUARAN">Pengeluaran</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="rep-sumber" className="block text-sm font-medium text-slate-800">
              Sumber pemasukan
            </label>
            <select
              id="rep-sumber"
              value={filters.sumber}
              onChange={(e) =>
                setFilters({ ...filters, sumber: e.target.value as ReportFilters['sumber'] })
              }
              className="rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-slate-900"
            >
              <option value="">Semua sumber</option>
              {SUMBER_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="rep-anggota" className="block text-sm font-medium text-slate-800">
              Anggota
            </label>
            <select
              id="rep-anggota"
              value={filters.anggotaId}
              onChange={(e) => setFilters({ ...filters, anggotaId: e.target.value })}
              className="rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-slate-900"
            >
              <option value="">Semua anggota</option>
              {members.map((m) => (
                <option key={m.id} value={String(m.id)}>
                  {m.namaAnggota}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900"
          >
            Tampilkan
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-600">
          Filter hanya menyaring daftar transaksi; angka rekap dan rincian per sumber tetap dihitung
          untuk seluruh bulan.
        </p>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      {loading && <p className="text-sm text-slate-700">Memuat laporan...</p>}

      {report && !loading && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">Saldo awal</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {formatRupiah(report.saldoAwal)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">Total pemasukan</p>
              <p className="mt-1 text-xl font-bold text-green-800">
                {formatRupiah(report.totalPemasukan)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">Total pengeluaran</p>
              <p className="mt-1 text-xl font-bold text-red-800">
                {formatRupiah(report.totalPengeluaran)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">Saldo akhir</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {formatRupiah(report.saldoAkhir)}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">Rincian pemasukan per sumber</h2>
            <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-sm">
              {(['IURAN', 'SPONSOR', 'DANUS', 'LAINNYA'] as const).map((k) => (
                <div
                  key={k}
                  className="flex items-center justify-between rounded border border-slate-200 px-3 py-2"
                >
                  <dt className="text-slate-700">{k}</dt>
                  <dd className="font-medium text-slate-900">
                    {formatRupiah(report.rincianPemasukanPerSumber[k])}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-300 bg-white shadow-sm">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-900">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tanggal</th>
                  <th className="px-4 py-3 font-semibold">Jenis</th>
                  <th className="px-4 py-3 font-semibold">Nomor</th>
                  <th className="px-4 py-3 font-semibold">Keterangan</th>
                  <th className="px-4 py-3 font-semibold">Sumber</th>
                  <th className="px-4 py-3 font-semibold">Anggota</th>
                  <th className="px-4 py-3 font-semibold text-right">Jumlah</th>
                  <th className="px-4 py-3 font-semibold text-right">Saldo berjalan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.transaksi.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-slate-700">
                      Belum ada transaksi pada bulan ini.
                    </td>
                  </tr>
                ) : (
                  report.transaksi.map((row, i) => (
                    <tr key={`${row.nomor}-${i}`}>
                      <td className="px-4 py-2">{row.tanggal}</td>
                      <td className="px-4 py-2">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${row.jenis === 'PEMASUKAN' ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900'}`}
                        >
                          {row.jenis === 'PEMASUKAN' ? 'Pemasukan' : 'Pengeluaran'}
                        </span>
                      </td>
                      <td className="px-4 py-2 font-mono text-xs">{row.nomor}</td>
                      <td className="px-4 py-2">
                        {row.keterangan || <span className="text-slate-500">—</span>}
                      </td>
                      <td className="px-4 py-2">
                        {row.sumber ?? <span className="text-slate-500">—</span>}
                      </td>
                      <td className="px-4 py-2">
                        {row.anggota ?? <span className="text-slate-500">—</span>}
                      </td>
                      <td
                        className={`px-4 py-2 text-right font-medium ${row.jenis === 'PEMASUKAN' ? 'text-green-800' : 'text-red-800'}`}
                      >
                        {row.jenis === 'PEMASUKAN' ? '+' : '-'}
                        {formatRupiah(row.jumlah)}
                      </td>
                      <td className="px-4 py-2 text-right font-medium text-slate-900">
                        {formatRupiah(row.saldoBerjalan)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
