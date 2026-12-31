import { formatRupiah } from '../format';
import type { BudgetUsage } from '../types';

export function BudgetBar({ batas, terpakai, sisa }: BudgetUsage) {
  const percent = batas > 0 ? Math.min(100, Math.max(0, (terpakai / batas) * 100)) : 0;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-medium text-slate-800">Pemakaian anggaran</span>
        <span className="text-slate-700">
          {formatRupiah(terpakai)} dari {formatRupiah(batas)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Pemakaian anggaran"
        aria-valuemin={0}
        aria-valuemax={batas}
        aria-valuenow={terpakai}
        className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className={`h-full rounded-full ${percent >= 100 ? 'bg-red-700' : 'bg-brand-700'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2 text-sm text-slate-700">
        Sisa anggaran: <span className="font-semibold text-slate-900">{formatRupiah(sisa)}</span>
      </p>
    </div>
  );
}
