import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import type { CashflowResponse, ConfigResponse, DashboardSummary, MonthlyBudget } from '../types';

const P2_CONFIG: ConfigResponse = {
  product: 'Kas HMIF',
  organization: { name: 'HMIF', code: 'HMIF' },
  features: { monthlyBudget: true, dashboard: ['SUMMARY_CARDS', 'CHARTS'], export: [] },
  menus: [
    'DASHBOARD',
    'DATA_ANGGOTA',
    'PEMASUKAN',
    'PENGELUARAN',
    'LAPORAN_KAS',
    'ANGGARAN_BULANAN',
    'PENGATURAN_AKUN',
  ],
  monthlyBudgetLimit: 1000000,
};

const P3_CONFIG: ConfigResponse = {
  product: 'Kas BEM',
  organization: { name: 'BEM', code: 'BEM' },
  features: { monthlyBudget: false, dashboard: ['SUMMARY_CARDS'], export: ['PDF'] },
  menus: [
    'DASHBOARD',
    'DATA_ANGGOTA',
    'PEMASUKAN',
    'PENGELUARAN',
    'LAPORAN_KAS',
    'PENGATURAN_AKUN',
  ],
  monthlyBudgetLimit: null,
};

const SUMMARY: DashboardSummary = {
  saldoKas: 1250000,
  pemasukanBulanIni: 700000,
  pengeluaranBulanIni: 400000,
  jumlahAnggotaAktif: 42,
};

const CASHFLOW: CashflowResponse = {
  months: 6,
  series: [
    { bulan: '2026-07', pemasukan: 100000, pengeluaran: 50000 },
    { bulan: '2026-08', pemasukan: 200000, pengeluaran: 100000 },
    { bulan: '2026-09', pemasukan: 300000, pengeluaran: 150000 },
    { bulan: '2026-10', pemasukan: 400000, pengeluaran: 200000 },
    { bulan: '2026-11', pemasukan: 600000, pengeluaran: 350000 },
    { bulan: '2026-12', pemasukan: 700000, pengeluaran: 400000 },
  ],
  anggaran: { batas: 1000000, terpakai: 400000, sisa: 600000 },
};

const BUDGET: MonthlyBudget = {
  bulan: '2026-12',
  batas: 1000000,
  terpakai: 400000,
  sisa: 600000,
};

function json(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

let currentConfig: ConfigResponse;
const fetchMock = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>();

beforeEach(() => {
  currentConfig = P2_CONFIG;
  sessionStorage.clear();
  window.history.pushState({}, '', '/');
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input, init = {}) => {
    const url = new URL(input, 'http://localhost');
    const method = (init.method ?? 'GET').toUpperCase();
    if (url.pathname === '/api/config') return json(currentConfig);
    if (url.pathname === '/api/auth/login' && method === 'POST') {
      return json({
        akunId: 2,
        email: 'ketua@kasmawa.test',
        peran: 'KETUA',
        produk: currentConfig.product,
      });
    }
    if (url.pathname === '/api/organization') {
      return json({ nama: 'HMIF', kode: 'HMIF', saldoAwal: 200000, saldoKas: 1250000 });
    }
    if (url.pathname === '/api/dashboard/summary') return json(SUMMARY);
    if (url.pathname === '/api/dashboard/cashflow') {
      return currentConfig.features.dashboard.includes('CHARTS')
        ? json(CASHFLOW)
        : json({ error: 'NOT_FOUND', message: 'Fitur tidak tersedia' }, 404);
    }
    if (url.pathname === '/api/budgets/monthly') {
      return currentConfig.features.monthlyBudget
        ? json(BUDGET)
        : json({ error: 'NOT_FOUND', message: 'Fitur tidak tersedia' }, 404);
    }
    return json({ error: 'NOT_FOUND', message: 'Tidak ditemukan' }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
});

async function login() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email'), 'ketua@kasmawa.test');
  await user.type(screen.getByLabelText('Kata sandi'), 'KasMawa123!');
  await user.click(screen.getByRole('button', { name: 'Masuk' }));
  return user;
}

describe('Fase 5 — Grafik & Anggaran Bulanan', () => {
  it('P2 menampilkan grafik arus kas, pemakaian anggaran, dan layar Anggaran Bulanan', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    const user = await login();

    await screen.findByRole('heading', { name: 'Dashboard' });
    await screen.findByText('Arus kas 6 bulan terakhir');
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/dashboard/cashflow?months=6')).toBe(
      true,
    );
    expect(screen.getByText('Anggaran bulan ini')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Pemakaian anggaran' })).toHaveAttribute(
      'aria-valuenow',
      '400000',
    );
    expect(screen.getByRole('link', { name: 'Anggaran Bulanan' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Anggaran Bulanan' }));
    await screen.findByRole('heading', { name: 'Anggaran Bulanan' });
    expect((await screen.findAllByText(/1\.000\.000/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/400\.000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/600\.000/).length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([url]) => url.startsWith('/api/budgets/monthly?month=')),
      ).toBe(true),
    );
  });

  it('P3 hanya menampilkan kartu ringkasan tanpa grafik dan tanpa menu anggaran', async () => {
    currentConfig = P3_CONFIG;
    render(<App />);
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    await login();

    await screen.findByRole('heading', { name: 'Dashboard' });
    expect(await screen.findByText(/1\.250\.000/)).toBeInTheDocument();
    expect(screen.queryByText('Arus kas 6 bulan terakhir')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Anggaran Bulanan' })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => url.startsWith('/api/dashboard/cashflow'))).toBe(
      false,
    );
  });
});
