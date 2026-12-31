import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorMessage } from '../api';
import { BudgetBar } from '../components/BudgetBar';
import { currentMonth, formatRupiah } from '../format';
import type { MonthlyBudget } from '../types';

export function BudgetPage() {
  const [month, setMonth] = useState(currentMonth());
  const [budget, setBudget] = useState<MonthlyBudget | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setBudget(
        await apiFetch<MonthlyBudget>(`/budgets/monthly?month=${encodeURIComponent(month)}`),
      );
    } catch (err) {
      setError(errorMessage(err));
      setBudget(null);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Anggaran Bulanan</h1>
        <p className="text-sm text-slate-700">
          Batas anggaran berasal dari konfigurasi produk; pantau pemakaian dan sisa anggaran per
          bulan.
        </p>
      </div>

      <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
        <div className="space-y-1">
          <label htmlFor="budget-month" className="block text-sm font-medium text-slate-800">
            Bulan anggaran
          </label>
          <input
            id="budget-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-slate-900"
          />
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      {loading && <p className="text-sm text-slate-700">Memuat anggaran...</p>}

      {budget && !loading && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">Batas anggaran</p>
              <p className="mt-1 text-xl font-bold text-slate-900">{formatRupiah(budget.batas)}</p>
            </div>
            <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">Terpakai</p>
              <p className="mt-1 text-xl font-bold text-red-800">{formatRupiah(budget.terpakai)}</p>
            </div>
            <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-600">Sisa anggaran</p>
              <p className="mt-1 text-xl font-bold text-green-800">{formatRupiah(budget.sisa)}</p>
            </div>
          </div>
          <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-base font-semibold text-slate-900">
              Pemakaian anggaran {budget.bulan}
            </h2>
            <BudgetBar batas={budget.batas} terpakai={budget.terpakai} sisa={budget.sisa} />
          </div>
        </>
      )}
    </div>
  );
}
