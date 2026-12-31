import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { MENU_META, PERAN_LABEL, type ConfigResponse, type MenuKey } from '../types';

function MenuList({ config, onSelect }: { config: ConfigResponse; onSelect?: () => void }) {
  return (
    <ul className="space-y-1 p-3">
      {config.menus.map((menu: MenuKey) => {
        const meta = MENU_META[menu];
        if (!meta) return null;
        return (
          <li key={menu}>
            <NavLink
              to={meta.path}
              onClick={onSelect}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-brand-700 text-white' : 'text-slate-800 hover:bg-slate-200'
                }`
              }
            >
              {meta.label}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );
}

export function Shell() {
  const { config, akun, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  if (!config || !akun) return null;

  const onLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-slate-900"
      >
        Lewati ke konten utama
      </a>

      <header className="flex items-center justify-between gap-2 border-b border-slate-300 bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            className="rounded-md border border-slate-400 px-3 py-1.5 text-sm font-medium text-slate-800 md:hidden"
            aria-label="Buka menu"
            aria-expanded={drawerOpen}
            aria-controls="drawer-menu"
            onClick={() => setDrawerOpen(true)}
          >
            Menu
          </button>
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-slate-900">{config.product}</p>
            <p className="truncate text-xs text-slate-600">{config.organization.name}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <div className="hidden text-right sm:block">
            <p className="truncate text-xs font-medium text-slate-900">{akun.email}</p>
            <p className="text-xs text-slate-600">{PERAN_LABEL[akun.peran]}</p>
          </div>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="rounded-md border border-slate-400 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
          >
            Keluar
          </button>
        </div>
      </header>

      <div className="flex">
        <nav
          aria-label="Menu utama"
          className="hidden w-60 shrink-0 border-r border-slate-300 bg-white md:block"
        >
          <MenuList config={config} />
        </nav>

        {drawerOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div
              className="absolute inset-0 bg-slate-900/50"
              aria-hidden="true"
              onClick={() => setDrawerOpen(false)}
            />
            <nav
              id="drawer-menu"
              aria-label="Menu navigasi"
              className="absolute inset-y-0 left-0 flex w-[min(360px,85vw)] flex-col bg-white shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
                <span className="text-sm font-bold text-slate-900">Menu</span>
                <button
                  type="button"
                  aria-label="Tutup menu"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-md px-2 py-1 text-sm font-medium text-slate-800 hover:bg-slate-100"
                >
                  Tutup
                </button>
              </div>
              <div className="overflow-y-auto">
                <MenuList config={config} onSelect={() => setDrawerOpen(false)} />
              </div>
              <p className="mt-auto border-t border-slate-200 p-3 text-xs text-slate-700">
                {akun.email} · {PERAN_LABEL[akun.peran]}
              </p>
            </nav>
          </div>
        )}

        <main id="main" tabIndex={-1} className="min-w-0 flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
