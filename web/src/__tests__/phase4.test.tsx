import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import type { ConfigResponse, DashboardSummary, MonthlyReport, Paged, Member } from '../types';

const CONFIG: ConfigResponse = {
  product: 'Kas HMIF',
  organization: { name: 'HMIF', code: 'HMIF' },
  features: { monthlyBudget: false, dashboard: ['SUMMARY_CARDS'], export: [] },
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
  pemasukanBulanIni: 750000,
  pengeluaranBulanIni: 400000,
  jumlahAnggotaAktif: 42,
};

const MEMBERS: Member[] = [
  { id: 1, nim: '10223001', namaAnggota: 'Budi Santoso', jabatan: 'Anggota', aktif: true },
  { id: 2, nim: '10223002', namaAnggota: 'Siti Rahmawati', jabatan: 'Sekretaris', aktif: true },
];

const REPORT: MonthlyReport = {
  bulan: '2026-12',
  saldoAwal: 200000,
  totalPemasukan: 750000,
  totalPengeluaran: 400000,
  saldoAkhir: 550000,
  rincianPemasukanPerSumber: { IURAN: 500000, SPONSOR: 150000, DANUS: 80000, LAINNYA: 20000 },
  transaksi: [
    {
      tanggal: '2026-12-03',
      jenis: 'PEMASUKAN',
      nomor: 'MSK-0001',
      keterangan: 'Iuran kas Desember',
      sumber: 'IURAN',
      anggota: 'Budi Santoso',
      jumlah: 500000,
      saldoBerjalan: 700000,
    },
  ],
};

function json(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const fetchMock = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>();

beforeEach(() => {
  sessionStorage.clear();
  window.history.pushState({}, '', '/');
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input, init = {}) => {
    const url = new URL(input, 'http://localhost');
    const method = (init.method ?? 'GET').toUpperCase();
    if (url.pathname === '/api/config') return json(CONFIG);
    if (url.pathname === '/api/auth/login' && method === 'POST') {
      return json({
        akunId: 2,
        email: 'ketua@kasmawa.test',
        peran: 'KETUA',
        produk: CONFIG.product,
      });
    }
    if (url.pathname === '/api/organization') {
      return json({ nama: 'HMIF', kode: 'HMIF', saldoAwal: 200000, saldoKas: 1250000 });
    }
    if (url.pathname === '/api/dashboard/summary') return json(SUMMARY);
    if (url.pathname === '/api/members') {
      const paged: Paged<Member> = {
        data: MEMBERS.map((m) => ({ ...m })),
        meta: { page: 1, pageSize: 200, total: MEMBERS.length },
      };
      return json(paged);
    }
    if (url.pathname === '/api/reports/monthly') return json(REPORT);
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

describe('Fase 4 — Dashboard & filter Laporan Kas', () => {
  it('TC-DSH-01: login dengan menu Dashboard menampilkan kartu ringkasan dari API', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    await login();

    await screen.findByRole('heading', { name: 'Dashboard' });
    expect(await screen.findByText(/1\.250\.000/)).toBeInTheDocument();
    expect(screen.getByText('Pemasukan bulan ini')).toBeInTheDocument();
    expect(screen.getAllByText(/750\.000/).length).toBeGreaterThan(0);
    expect(screen.getByText('Pengeluaran bulan ini')).toBeInTheDocument();
    expect(screen.getAllByText(/400\.000/).length).toBeGreaterThan(0);
    expect(screen.getByText('Anggota aktif')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/dashboard/summary')).toBe(true);
  });

  it('filter Laporan Kas mengirim q/jenis/sumber/anggota dan rekap tetap tampil', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    const user = await login();
    await screen.findByRole('heading', { name: 'Dashboard' });

    await user.click(screen.getByRole('link', { name: 'Laporan Kas' }));
    await screen.findByRole('heading', { name: 'Laporan Kas' });
    await waitFor(() => expect(screen.getByLabelText('Anggota')).toHaveTextContent('Budi Santoso'));

    await user.type(screen.getByLabelText('Cari keterangan'), 'iuran');
    await user.selectOptions(screen.getByLabelText('Jenis transaksi'), 'PEMASUKAN');
    await user.selectOptions(screen.getByLabelText('Sumber pemasukan'), 'IURAN');
    await user.selectOptions(screen.getByLabelText('Anggota'), '1');
    await user.click(screen.getByRole('button', { name: 'Tampilkan' }));

    await waitFor(() => {
      const reportCall = fetchMock.mock.calls
        .map(([url]) => url)
        .filter((url) => url.startsWith('/api/reports/monthly?'))
        .at(-1);
      expect(reportCall).toBeDefined();
      const params = new URL(reportCall!, 'http://localhost').searchParams;
      expect(params.get('q')).toBe('iuran');
      expect(params.get('jenis')).toBe('PEMASUKAN');
      expect(params.get('sumber')).toBe('IURAN');
      expect(params.get('anggotaId')).toBe('1');
    });

    expect(screen.getByText('Rincian pemasukan per sumber')).toBeInTheDocument();
    expect(screen.getAllByText(/550\.000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Iuran kas Desember').length).toBeGreaterThan(0);
  });
});
