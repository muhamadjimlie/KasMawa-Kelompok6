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

export type SumberPemasukan = 'IURAN' | 'SPONSOR' | 'DANUS' | 'LAINNYA';

export interface Income {
  id: number;
  nomorPemasukan: string;
  tanggalPemasukan: string;
  jumlahPemasukan: number;
  sumber: SumberPemasukan;
  keterangan: string | null;
  anggotaId: number | null;
  anggota: { id: number; namaAnggota: string } | null;
}

export interface Expense {
  id: number;
  nomorPengeluaran: string;
  tanggalPengeluaran: string;
  jumlahPengeluaran: number;
  keperluan: string;
  anggotaId: number;
  anggota: { id: number; namaAnggota: string };
}

export interface ReportRow {
  tanggal: string;
  jenis: 'PEMASUKAN' | 'PENGELUARAN';
  nomor: string;
  keterangan: string;
  sumber: SumberPemasukan | null;
  anggota: string | null;
  jumlah: number;
  saldoBerjalan: number;
}

export interface MonthlyReport {
  bulan: string;
  saldoAwal: number;
  totalPemasukan: number;
  totalPengeluaran: number;
  saldoAkhir: number;
  rincianPemasukanPerSumber: Record<SumberPemasukan, number>;
  transaksi: ReportRow[];
}

export interface DashboardSummary {
  saldoKas: number;
  pemasukanBulanIni: number;
  pengeluaranBulanIni: number;
  jumlahAnggotaAktif: number;
}

export interface BudgetUsage {
  batas: number;
  terpakai: number;
  sisa: number;
}

export interface MonthlyBudget extends BudgetUsage {
  bulan: string;
}

export interface CashflowPoint {
  bulan: string;
  pemasukan: number;
  pengeluaran: number;
}

export interface CashflowResponse {
  months: number;
  series: CashflowPoint[];
  anggaran?: BudgetUsage;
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
