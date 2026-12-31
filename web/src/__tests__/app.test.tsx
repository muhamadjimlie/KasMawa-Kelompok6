import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import type { AccountSummary, ConfigResponse, Member, Paged } from '../types';

const CONFIG: ConfigResponse = {
  product: 'Kas HMTI',
  organization: { name: 'HMTI', code: 'HMTI' },
  features: { monthlyBudget: false, dashboard: [], export: [] },
  menus: ['DATA_ANGGOTA', 'PEMASUKAN', 'PENGELUARAN', 'LAPORAN_KAS', 'PENGATURAN_AKUN'],
  monthlyBudgetLimit: null,
};

const MEMBERS: Member[] = [
  { id: 1, nim: '10223001', namaAnggota: 'Budi Santoso', jabatan: 'Anggota', aktif: true },
  { id: 2, nim: '10223002', namaAnggota: 'Siti Rahmawati', jabatan: 'Sekretaris', aktif: false },
];

const ACCOUNTS: AccountSummary[] = [
  { id: 1, email: 'bendahara@kasmawa.test', peran: 'BENDAHARA' },
  { id: 2, email: 'ketua@kasmawa.test', peran: 'KETUA' },
  { id: 3, email: 'anggota@kasmawa.test', peran: 'ANGGOTA' },
];

function json(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

let currentAkun: { akunId: number; email: string; peran: 'BENDAHARA' | 'KETUA' | 'ANGGOTA' } | null;
let memberList: Member[];
const fetchMock = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>();

beforeEach(() => {
  currentAkun = null;
  memberList = MEMBERS.map((m) => ({ ...m }));
  sessionStorage.clear();
  window.history.pushState({}, '', '/');
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input, init = {}) => {
    const url = new URL(input, 'http://localhost');
    const method = (init.method ?? 'GET').toUpperCase();
    const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};

    if (url.pathname === '/api/config') return json(CONFIG);
    if (url.pathname === '/api/auth/login' && method === 'POST') {
      const peran =
        body.email === 'bendahara@kasmawa.test'
          ? 'BENDAHARA'
          : body.email === 'ketua@kasmawa.test'
            ? 'KETUA'
            : 'ANGGOTA';
      currentAkun = {
        akunId: peran === 'BENDAHARA' ? 1 : peran === 'KETUA' ? 2 : 3,
        email: String(body.email),
        peran,
      };
      return json({ ...currentAkun, produk: CONFIG.product });
    }
    if (url.pathname === '/api/auth/logout' && method === 'POST') {
      currentAkun = null;
      return json(null, 204);
    }
    if (url.pathname === '/api/organization') {
      return currentAkun
        ? json({ nama: 'HMTI', kode: 'HMTI', saldoAwal: 300000, saldoKas: 300000 })
        : json({ error: 'UNAUTHENTICATED', message: 'Silakan login terlebih dahulu' }, 401);
    }
    if (url.pathname === '/api/accounts') {
      if (currentAkun?.peran !== 'BENDAHARA') {
        return json({ error: 'FORBIDDEN', message: 'Akses ditolak' }, 403);
      }
      return json({ data: ACCOUNTS });
    }
    if (url.pathname === '/api/members' && method === 'GET') {
      const q = url.searchParams.get('q')?.toLowerCase() ?? '';
      const aktif = url.searchParams.get('aktif');
      const filtered = memberList.filter(
        (m) =>
          (!q || m.nim.toLowerCase().includes(q) || m.namaAnggota.toLowerCase().includes(q)) &&
          (aktif === null || String(m.aktif) === aktif),
      );
      const page = Number(url.searchParams.get('page') ?? '1');
      const pageSize = Number(url.searchParams.get('pageSize') ?? '10');
      const paged: Paged<Member> = {
        data: filtered.slice((page - 1) * pageSize, page * pageSize).map((m) => ({ ...m })),
        meta: { page, pageSize, total: filtered.length },
      };
      return currentAkun ? json(paged) : json({ error: 'UNAUTHENTICATED', message: 'Login' }, 401);
    }
    if (url.pathname === '/api/members' && method === 'POST') {
      if (memberList.some((m) => m.nim === body.nim)) {
        return json({ error: 'CONFLICT', message: 'NIM sudah terdaftar' }, 409);
      }
      const created: Member = {
        id: memberList.length + 1,
        nim: String(body.nim),
        namaAnggota: String(body.namaAnggota),
        jabatan: String(body.jabatan),
        aktif: Boolean(body.aktif),
      };
      memberList.push(created);
      return json({ ...created }, 201);
    }
    const patchMatch = /^\/api\/members\/(\d+)$/.exec(url.pathname);
    if (patchMatch && method === 'PATCH') {
      const member = memberList.find((m) => m.id === Number(patchMatch[1]));
      if (!member) return json({ error: 'NOT_FOUND', message: 'Anggota tidak ditemukan' }, 404);
      Object.assign(member, body);
      return json({ ...member });
    }
    if (url.pathname === '/api/auth/password' && method === 'PATCH') {
      if (body.oldPassword !== 'KasMawa123!') {
        return json({ error: 'VALIDATION_ERROR', message: 'Kata sandi lama tidak sesuai' }, 400);
      }
      return json(null, 204);
    }
    return json({ error: 'NOT_FOUND', message: 'Tidak ditemukan' }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
});

async function loginAs(email: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Kata sandi'), 'KasMawa123!');
  await user.click(screen.getByRole('button', { name: 'Masuk' }));
  await screen.findByRole('heading', { name: 'Data Anggota' });
  return user;
}

describe('Fase 2 — SPA KasMawa', () => {
  it('mengarahkan ke Login, menandai isian invalid, dan memindahkan fokus', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    const email = screen.getByLabelText('Email');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveFocus();
    expect(screen.getByText('Email wajib diisi')).toBeInTheDocument();
    expect(screen.getByText('Kata sandi wajib diisi')).toBeInTheDocument();
  });

  it('menu berasal dari /api/config dan login Bendahara membuka Data Anggota', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    const user = await loginAs('bendahara@kasmawa.test');

    expect(screen.getByText('Kas HMTI')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Menu utama' })).toHaveTextContent(
      'Data Anggota',
    );
    expect(screen.getByRole('navigation', { name: 'Menu utama' })).not.toHaveTextContent(
      'Anggaran Bulanan',
    );
    expect(screen.getByRole('button', { name: 'Tambah anggota' })).toBeInTheDocument();
    expect(screen.getAllByText('Budi Santoso').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Siti Rahmawati').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Keluar' }));
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
  });

  it('peran read-only tidak melihat tombol tulis dan ditolak pada rute Bendahara', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    await loginAs('ketua@kasmawa.test');

    expect(screen.queryByRole('button', { name: 'Tambah anggota' })).not.toBeInTheDocument();
    expect(screen.getByText(/Anda memiliki akses baca/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nonaktifkan' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hapus' })).not.toBeInTheDocument();

    window.history.pushState({}, '', '/account/reset');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await screen.findByRole('heading', { name: 'Akses ditolak' });
  });

  it('Bendahara menambah anggota dan menolak NIM duplikat dengan aria-invalid', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    const user = await loginAs('bendahara@kasmawa.test');

    await user.click(screen.getByRole('button', { name: 'Tambah anggota' }));
    await user.type(screen.getByLabelText('NIM'), '10223002');
    await user.type(screen.getByLabelText('Nama anggota'), 'Duplikat');
    await user.type(screen.getByLabelText('Jabatan'), 'Anggota');
    await user.click(screen.getByRole('button', { name: 'Simpan anggota' }));
    await screen.findByText('NIM sudah terdaftar');
    expect(screen.getByLabelText('NIM')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('NIM')).toHaveFocus();

    await user.clear(screen.getByLabelText('NIM'));
    await user.type(screen.getByLabelText('NIM'), '10223099');
    await user.clear(screen.getByLabelText('Nama anggota'));
    await user.type(screen.getByLabelText('Nama anggota'), 'Revany');
    await user.click(screen.getByRole('button', { name: 'Simpan anggota' }));
    await screen.findByText('Anggota berhasil ditambahkan.');
    expect(screen.getAllByText('Revany').length).toBeGreaterThan(0);
    expect(
      fetchMock.mock.calls.some(([url, init]) => url === '/api/members' && init?.method === 'POST'),
    ).toBe(true);
  });

  it('menonaktifkan anggota melalui PATCH tanpa penghapusan permanen', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    const user = await loginAs('bendahara@kasmawa.test');

    const buttons = screen.getAllByRole('button', { name: 'Nonaktifkan' });
    await user.click(buttons[0]!);
    await screen.findByText('Budi Santoso dinonaktifkan.');
    expect(memberList.find((m) => m.id === 1)?.aktif).toBe(false);
    expect(screen.queryByRole('button', { name: 'Hapus' })).not.toBeInTheDocument();
  });

  it('ganti kata sandi sendiri mencabut sesi lokal dan mengarahkan ke Login', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    const user = await loginAs('anggota@kasmawa.test');

    await user.click(screen.getByRole('link', { name: 'Pengaturan akun' }));
    await screen.findByRole('heading', { name: 'Pengaturan akun' });
    await user.type(screen.getByLabelText('Kata sandi lama'), 'KasMawa123!');
    await user.type(screen.getByLabelText('Kata sandi baru'), 'PasswordBaru123');
    await user.type(screen.getByLabelText('Konfirmasi kata sandi baru'), 'PasswordBaru123');
    await user.click(screen.getByRole('button', { name: 'Simpan kata sandi' }));

    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    expect(screen.getByText(/Kata sandi berhasil diubah/)).toBeInTheDocument();
    expect(sessionStorage.getItem('kasmawa_akun')).toBeNull();
  });

  it('Bendahara mengatur ulang kata sandi Ketua lewat rute terlindungi', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);
    await screen.findByRole('heading', { name: 'Masuk ke KasMawa' });
    const user = await loginAs('bendahara@kasmawa.test');

    await user.click(screen.getByRole('link', { name: 'Pengaturan akun' }));
    await screen.findByRole('heading', { name: 'Pengaturan akun' });
    await user.click(screen.getByRole('link', { name: 'Buka pengaturan ulang' }));
    await screen.findByRole('heading', { name: 'Atur ulang kata sandi anggota' });

    await user.selectOptions(screen.getByLabelText('Akun yang diatur ulang'), '2');
    await user.type(screen.getByLabelText('Kata sandi Bendahara saat ini'), 'KasMawa123!');
    await user.type(screen.getByLabelText('Kata sandi baru untuk akun target'), 'ResetKetua123');
    await user.type(screen.getByLabelText('Konfirmasi kata sandi baru'), 'ResetKetua123');
    await user.click(screen.getByRole('button', { name: 'Atur ulang kata sandi' }));

    await screen.findByText(/Seluruh sesi akun tersebut telah dicabut/);
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            url === '/api/auth/password' &&
            init?.method === 'PATCH' &&
            String(init.body).includes('"targetAkunId":2'),
        ),
      ).toBe(true),
    );
  });
});
