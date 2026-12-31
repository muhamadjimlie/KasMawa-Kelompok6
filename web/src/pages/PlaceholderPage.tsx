import { Link } from 'react-router-dom';

export function PlaceholderPage({ title, phase }: { title: string; phase: string }) {
  return (
    <div className="rounded-lg border border-slate-300 bg-white p-5">
      <h1 className="text-xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-700">
        Layar {title} dijadwalkan selesai pada {phase}. Menu ini tampil karena termasuk fitur wajib
        pada konfigurasi produk aktif.
      </p>
      <Link
        to="/members"
        className="mt-3 inline-block text-sm font-semibold text-brand-700 underline"
      >
        Buka Data Anggota
      </Link>
    </div>
  );
}
