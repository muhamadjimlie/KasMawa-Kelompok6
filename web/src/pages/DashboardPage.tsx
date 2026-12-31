import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch, errorMessage } from '../api';
import { useAuth } from '../auth/AuthContext';
import { BudgetBar } from '../components/BudgetBar';
import { formatRupiah } from '../format';
import type { CashflowResponse, DashboardSummary } from '../types';

export function DashboardPage() {
  const { config } = useAuth();
  const hasSummary = config?.features.dashboard.includes('SUMMARY_CARDS') ?? false;
  const hasCharts = config?.features.dashboard.includes('CHARTS') ?? false;

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(hasSummary);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [cashflow, setCashflow] = useState<CashflowResponse | null>(null);
  const [cashflowLoading, setCashflowLoading] = useState(hasCharts);
  const [cashflowError, setCashflowError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasSummary) return;
    let active = true;
    setSummaryLoading(true);
    setSummaryError(null);
    void apiFetch<DashboardSummary>('/dashboard/summary')
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((err: unknown) => {
        if (active) setSummaryError(errorMessage(err));
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hasSummary]);

  useEffect(() => {
    if (!hasCharts) return;
    let active = true;
    setCashflowLoading(true);
    setCashflowError(null);
    void apiFetch<CashflowResponse>('/dashboard/cashflow?months=6')
      .then((data) => {
        if (active) setCashflow(data);
      })
      .catch((err: unknown) => {
        if (active) setCashflowError(errorMessage(err));
      })
      .finally(() => {
        if (active) setCashflowLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hasCharts]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-700">Ringkasan posisi kas dan aktivitas bulan berjalan.</p>
      </div>

      {hasSummary && (
        <section aria-label="Kartu ringkasan" className="space-y-3">
          {summaryError && (
            <p
              role="alert"
              className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {summaryError}
            </p>
          )}
          {summaryLoading && <p className="text-sm text-slate-700">Memuat ringkasan...</p>}
          {summary && !summaryLoading && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
                <p className="text-sm text-slate-600">Saldo kas</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {formatRupiah(summary.saldoKas)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
                <p className="text-sm text-slate-600">Pemasukan bulan ini</p>
                <p className="mt-1 text-2xl font-bold text-green-800">
                  {formatRupiah(summary.pemasukanBulanIni)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
                <p className="text-sm text-slate-600">Pengeluaran bulan ini</p>
                <p className="mt-1 text-2xl font-bold text-red-800">
                  {formatRupiah(summary.pengeluaranBulanIni)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
                <p className="text-sm text-slate-600">Anggota aktif</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {summary.jumlahAnggotaAktif}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {hasCharts && (
        <section className="space-y-4">
          {cashflowError && (
            <p
              role="alert"
              className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {cashflowError}
            </p>
          )}
          {cashflowLoading && <p className="text-sm text-slate-700">Memuat grafik arus kas...</p>}
          {cashflow && !cashflowLoading && (
            <>
              <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  Arus kas 6 bulan terakhir
                </h2>
                <div className="mt-3 h-72 w-full" aria-label="Grafik arus kas 6 bulan">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={cashflow.series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" />
                      <XAxis dataKey="bulan" tick={{ fontSize: 12 }} />
                      <YAxis
                        tick={{ fontSize: 12 }}
                        tickFormatter={(value: number) =>
                          new Intl.NumberFormat('id-ID').format(value)
                        }
                      />
                      <Tooltip formatter={(value) => formatRupiah(Number(value))} />
                      <Legend />
                      <Bar dataKey="pemasukan" name="Pemasukan" fill="#15803d" />
                      <Bar dataKey="pengeluaran" name="Pengeluaran" fill="#b91c1c" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              {cashflow.anggaran && (
                <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
                  <h2 className="mb-3 text-base font-semibold text-slate-900">
                    Anggaran bulan ini
                  </h2>
                  <BudgetBar {...cashflow.anggaran} />
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
