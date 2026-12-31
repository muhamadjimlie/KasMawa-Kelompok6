import { Link, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { MENU_META, type MenuKey } from '../types';

export function LoadingScreen() {
  return <p className="p-6 text-sm text-slate-700">Memuat KasMawa…</p>;
}

export function BootScreen() {
  const { booting, configError } = useAuth();
  if (booting) return <LoadingScreen />;
  if (configError) {
    return (
      <div
        role="alert"
        className="mx-auto mt-10 max-w-md rounded-lg border border-red-300 bg-red-50 p-6"
      >
        <h1 className="text-lg font-bold text-red-800">Konfigurasi produk tidak valid</h1>
        <p className="mt-2 text-sm text-red-700">{configError}</p>
      </div>
    );
  }
  return <Outlet />;
}

export function RequireAuth() {
  const { akun, booting } = useAuth();
  if (booting) return <LoadingScreen />;
  if (!akun) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export function ForbiddenPage() {
  return (
    <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-5">
      <h1 className="text-lg font-bold text-amber-900">Akses ditolak</h1>
      <p className="mt-1 text-sm text-amber-900">
        Peran ini hanya memiliki akses baca. Hubungi Bendahara bila memerlukan hak tulis.
      </p>
      <Link
        to="/members"
        className="mt-3 inline-block text-sm font-semibold text-brand-700 underline"
      >
        Kembali ke Data Anggota
      </Link>
    </div>
  );
}

export function RequireBendahara() {
  const { akun } = useAuth();
  if (akun?.peran !== 'BENDAHARA') return <ForbiddenPage />;
  return <Outlet />;
}

export function RequireMenu({ menu }: { menu: MenuKey }) {
  const { config } = useAuth();
  if (config && !config.menus.includes(menu)) {
    return (
      <div role="alert" className="rounded-lg border border-slate-300 bg-white p-5">
        <h1 className="text-lg font-bold text-slate-900">Fitur tidak tersedia</h1>
        <p className="mt-1 text-sm text-slate-700">
          Menu {MENU_META[menu].label} tidak diaktifkan pada produk ini.
        </p>
        <Link
          to="/members"
          className="mt-3 inline-block text-sm font-semibold text-brand-700 underline"
        >
          Kembali ke Data Anggota
        </Link>
      </div>
    );
  }
  return <Outlet />;
}
