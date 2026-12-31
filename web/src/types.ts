export type Peran = 'BENDAHARA' | 'KETUA' | 'ANGGOTA';

export type MenuKey =
  | 'DASHBOARD'
  | 'DATA_ANGGOTA'
  | 'PEMASUKAN'
  | 'PENGELUARAN'
  | 'LAPORAN_KAS'
  | 'ANGGARAN_BULANAN'
  | 'PENGATURAN_AKUN';

export interface ConfigResponse {
  product: string;
  organization: { name: string; code: string };
  features: {
    monthlyBudget: boolean;
    dashboard: string[];
    export: string[];
  };
  menus: MenuKey[];
  monthlyBudgetLimit: number | null;
}

export interface LoginResponse {
  akunId: number;
  email: string;
  peran: Peran;
  produk: string;
}

export interface OrganizationResponse {
  nama: string;
  kode: string;
  saldoAwal: number;
  saldoKas: number;
}

export interface Member {
  id: number;
  nim: string;
  namaAnggota: string;
  jabatan: string;
  aktif: boolean;
}

export type MemberInput = Omit<Member, 'id'>;

export interface Paged<T> {
  data: T[];
  meta: { page: number; pageSize: number; total: number };
}

export interface AccountSummary {
  id: number;
  email: string;
  peran: Peran;
}

export interface ApiErrorBody {
  error: string;
  message: string;
}

export const MENU_META: Record<MenuKey, { label: string; path: string }> = {
  DASHBOARD: { label: 'Dashboard', path: '/dashboard' },
  DATA_ANGGOTA: { label: 'Data Anggota', path: '/members' },
  PEMASUKAN: { label: 'Pemasukan', path: '/incomes' },
  PENGELUARAN: { label: 'Pengeluaran', path: '/expenses' },
  LAPORAN_KAS: { label: 'Laporan Kas', path: '/reports' },
  ANGGARAN_BULANAN: { label: 'Anggaran Bulanan', path: '/budget' },
  PENGATURAN_AKUN: { label: 'Pengaturan akun', path: '/account' },
};

export const PERAN_LABEL: Record<Peran, string> = {
  BENDAHARA: 'Bendahara',
  KETUA: 'Ketua',
  ANGGOTA: 'Anggota',
};
