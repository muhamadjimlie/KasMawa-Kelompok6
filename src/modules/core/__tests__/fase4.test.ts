import type {
  Akun,
  Anggota,
  Organisasi,
  Pemasukan,
  Pengeluaran,
  Peran,
  Sesi,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../app.js';
import { validateFeatureModel } from '../../../config/validator.js';
import type { Repositories } from '../../../db/repositories.js';
import { hashPassword } from '../../../services/password.js';

const PASSWORD = 'KasMawa123!';

function makeConfig(dashboard: Array<'SUMMARY_CARDS' | 'CHARTS'>) {
  return validateFeatureModel({
    product: 'Kas Uji',
    organization: { name: 'HMIF', code: 'HMIF', openingBalance: 200000 },
    features: { monthlyBudget: false, dashboard, export: [] },
  });
}

const P1 = makeConfig([]);
const P2 = makeConfig(['SUMMARY_CARDS', 'CHARTS']);
const P3 = makeConfig(['SUMMARY_CARDS']);
const CHARTS_ONLY = makeConfig(['CHARTS']);

function dateRange(cond: { gte?: Date; lt?: Date } | undefined, value: Date): boolean {
  if (!cond) return true;
  if (cond.gte && value < cond.gte) return false;
  if (cond.lt && value >= cond.lt) return false;
  return true;
}

function monthBounds(offset: number): { month: string; date: (day: number) => Date } {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + offset;
  const first = new Date(Date.UTC(y, m, 1));
  const month = `${first.getUTCFullYear()}-${String(first.getUTCMonth() + 1).padStart(2, '0')}`;
  return {
    month,
    date: (day: number) => new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), day)),
  };
}

class FakeRepositories implements Repositories {
  org: Organisasi = { id: 1n, nama: 'HMIF', kode: 'HMIF', saldoAwal: 200000n };
  akun: Akun[] = [];
  sesi: Sesi[] = [];
  anggota: Anggota[] = [];
  pemasukan: Pemasukan[] = [];
  pengeluaran: Pengeluaran[] = [];
  private nextAkunId = 1n;
  private nextAnggotaId = 1n;
  private nextIncomeId = 1n;
  private nextExpenseId = 1n;

  constructor() {
    for (const [email, peran] of [
      ['bendahara@kasmawa.test', 'BENDAHARA'],
      ['ketua@kasmawa.test', 'KETUA'],
      ['anggota@kasmawa.test', 'ANGGOTA'],
    ] as Array<[string, Peran]>) {
      this.akun.push({
        id: this.nextAkunId++,
        email,
        passwordHash: '',
        peran,
        organisasiId: 1n,
      });
    }
    this.addMember('10223001', 'Budi Santoso', true);
    this.addMember('10223002', 'Siti Rahmawati', true);
    this.addMember('10223003', 'Asep Mulyanuddin', false);
  }

  addMember(nim: string, namaAnggota: string, aktif: boolean): Anggota {
    const row: Anggota = {
      id: this.nextAnggotaId++,
      nim,
      namaAnggota,
      jabatan: 'Anggota',
      aktif,
      organisasiId: 1n,
    };
    this.anggota.push(row);
    return row;
  }

  addIncome(
    tanggal: Date,
    jumlah: bigint,
    sumber: Pemasukan['sumber'],
    keterangan: string | null = null,
    anggotaId: bigint | null = null,
  ): Pemasukan {
    const row: Pemasukan = {
      id: this.nextIncomeId++,
      nomorPemasukan: `MSK-${String(this.nextIncomeId).padStart(4, '0')}`,
      tanggalPemasukan: tanggal,
      jumlahPemasukan: jumlah,
      sumber,
      keterangan,
      anggotaId,
      organisasiId: 1n,
    };
    this.pemasukan.push(row);
    return row;
  }

  addExpense(tanggal: Date, jumlah: bigint, keperluan: string, anggotaId = 1n): Pengeluaran {
    const row: Pengeluaran = {
      id: this.nextExpenseId++,
      nomorPengeluaran: `KLR-${String(this.nextExpenseId).padStart(4, '0')}`,
      tanggalPengeluaran: tanggal,
      jumlahPengeluaran: jumlah,
      keperluan,
      anggotaId,
      organisasiId: 1n,
    };
    this.pengeluaran.push(row);
    return row;
  }

  private withMember<T extends { anggotaId: bigint | null }>(row: T) {
    const member = row.anggotaId
      ? (this.anggota.find((a) => a.id === row.anggotaId) ?? null)
      : null;
    return { ...row, anggota: member ? { id: member.id, namaAnggota: member.namaAnggota } : null };
  }

  client = {
    anggota: {
      count: async ({ where }: { where?: { aktif?: boolean } } = {}) =>
        this.anggota.filter((a) => where?.aktif === undefined || a.aktif === where.aktif).length,
    },
    pemasukan: {
      aggregate: async ({
        where,
      }: {
        where?: { tanggalPemasukan?: { gte?: Date; lt?: Date } };
      }) => {
        const rows = this.pemasukan.filter((r) =>
          dateRange(where?.tanggalPemasukan, r.tanggalPemasukan),
        );
        return {
          _sum: {
            jumlahPemasukan: rows.length
              ? rows.reduce((sum, r) => sum + r.jumlahPemasukan, 0n)
              : null,
          },
        };
      },
      findMany: async ({ where }: { where?: { tanggalPemasukan?: { gte?: Date; lt?: Date } } }) =>
        this.pemasukan
          .filter((r) => dateRange(where?.tanggalPemasukan, r.tanggalPemasukan))
          .sort(
            (a, b) =>
              a.tanggalPemasukan.getTime() - b.tanggalPemasukan.getTime() || Number(a.id - b.id),
          )
          .map((r) => this.withMember(r)),
      findFirst: async ({ where }: { where?: { tanggalPemasukan?: { gte?: Date; lt?: Date } } }) =>
        this.pemasukan.find((r) => dateRange(where?.tanggalPemasukan, r.tanggalPemasukan)) ?? null,
    },
    pengeluaran: {
      aggregate: async ({
        where,
      }: {
        where?: { tanggalPengeluaran?: { gte?: Date; lt?: Date } };
      }) => {
        const rows = this.pengeluaran.filter((r) =>
          dateRange(where?.tanggalPengeluaran, r.tanggalPengeluaran),
        );
        return {
          _sum: {
            jumlahPengeluaran: rows.length
              ? rows.reduce((sum, r) => sum + r.jumlahPengeluaran, 0n)
              : null,
          },
        };
      },
      findMany: async ({ where }: { where?: { tanggalPengeluaran?: { gte?: Date; lt?: Date } } }) =>
        this.pengeluaran
          .filter((r) => dateRange(where?.tanggalPengeluaran, r.tanggalPengeluaran))
          .sort(
            (a, b) =>
              a.tanggalPengeluaran.getTime() - b.tanggalPengeluaran.getTime() ||
              Number(a.id - b.id),
          )
          .map((r) => this.withMember(r)),
      findFirst: async ({
        where,
      }: {
        where?: { tanggalPengeluaran?: { gte?: Date; lt?: Date } };
      }) =>
        this.pengeluaran.find((r) => dateRange(where?.tanggalPengeluaran, r.tanggalPengeluaran)) ??
        null,
    },
  } as unknown as Repositories['client'];

  auth: Repositories['auth'] = {
    findOrganisasi: async () => this.org,
    findAkunByEmail: async (email) => this.akun.find((a) => a.email === email) ?? null,
    findAkunById: async (id) => this.akun.find((a) => a.id === id) ?? null,
    listAkun: async () => [...this.akun],
    findSesiById: async (id) => this.sesi.find((s) => s.id === id) ?? null,
    createSesi: async (data) => {
      this.sesi.push({ ...data, createdAt: new Date() });
    },
    deleteSesiById: async (id) => {
      this.sesi = this.sesi.filter((s) => s.id !== id);
    },
    deleteSesiByAkunId: async (akunId) => {
      this.sesi = this.sesi.filter((s) => s.akunId !== akunId);
    },
    deleteExpiredSesi: async (now) => {
      this.sesi = this.sesi.filter((s) => s.expiresAt > now);
    },
    updatePassword: async (akunId, passwordHash) => {
      const akun = this.akun.find((a) => a.id === akunId);
      if (akun) akun.passwordHash = passwordHash;
    },
    createAkun: async (data) => {
      const akun: Akun = { ...data, id: this.nextAkunId++ };
      this.akun.push(akun);
      return akun;
    },
  };

  members: Repositories['members'] = {
    findMany: async () => ({ data: [], total: 0 }),
    findById: async () => null,
    findByNim: async () => null,
    create: async () => {
      throw new Error('tidak dipakai');
    },
    update: async () => {
      throw new Error('tidak dipakai');
    },
  };

  incomes: Repositories['incomes'] = {
    findMany: async () => ({ data: [], total: 0 }),
    findById: async () => null,
  };

  expenses: Repositories['expenses'] = {
    findMany: async () => ({ data: [], total: 0 }),
    findById: async () => null,
  };
}

let repo: FakeRepositories;

const app = (config = P1, repos: Repositories = repo) => createApp(config, undefined, repos);

async function loginAs(email: string): Promise<string> {
  const res = await request(app()).post('/api/auth/login').send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  return (res.headers['set-cookie']?.[0] ?? '').split(';')[0]!;
}

beforeEach(async () => {
  repo = new FakeRepositories();
  const hash = await hashPassword(PASSWORD);
  for (const akun of repo.akun) akun.passwordHash = hash;
});

describe('Fase 4 — Laporan Kas lengkap & Kartu Ringkasan', () => {
  it('TC-LAP-01-01: laporan bulanan memenuhi skenario saldo 200000 + 750000 - 400000 = 550000', async () => {
    repo.org.saldoAwal = 200000n;
    repo.pemasukan = [];
    repo.pengeluaran = [];
    repo.addIncome(new Date('2026-10-03T00:00:00.000Z'), 500000n, 'IURAN', 'Iuran', 1n);
    repo.addIncome(new Date('2026-10-04T00:00:00.000Z'), 250000n, 'SPONSOR', 'Sponsor');
    repo.addExpense(new Date('2026-10-11T00:00:00.000Z'), 400000n, 'Konsumsi rapat');
    const cookie = await loginAs('anggota@kasmawa.test');

    const res = await request(app(P1))
      .get('/api/reports/monthly?month=2026-10')
      .set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      bulan: '2026-10',
      saldoAwal: 200000,
      totalPemasukan: 750000,
      totalPengeluaran: 400000,
      saldoAkhir: 550000,
    });
    expect(res.body.rincianPemasukanPerSumber).toEqual({
      IURAN: 500000,
      SPONSOR: 250000,
      DANUS: 0,
      LAINNYA: 0,
    });
    const rincianTotal = Object.values(
      res.body.rincianPemasukanPerSumber as Record<string, number>,
    ).reduce((sum, value) => sum + value, 0);
    expect(rincianTotal).toBe(res.body.totalPemasukan);
  });

  it('TC-LAP-02: saldo awal bulan kedua sama dengan saldo akhir bulan pertama (AB-6)', async () => {
    repo.org.saldoAwal = 200000n;
    repo.pemasukan = [];
    repo.pengeluaran = [];
    repo.addIncome(new Date('2026-10-03T00:00:00.000Z'), 500000n, 'IURAN', 'Iuran', 1n);
    repo.addExpense(new Date('2026-10-11T00:00:00.000Z'), 400000n, 'Konsumsi');
    repo.addIncome(new Date('2026-11-02T00:00:00.000Z'), 100000n, 'DANUS', 'Donasi');
    const cookie = await loginAs('bendahara@kasmawa.test');

    const oct = await request(app(P1))
      .get('/api/reports/monthly?month=2026-10')
      .set('Cookie', cookie);
    const nov = await request(app(P1))
      .get('/api/reports/monthly?month=2026-11')
      .set('Cookie', cookie);
    expect(oct.body.saldoAkhir).toBe(300000);
    expect(nov.body.saldoAwal).toBe(oct.body.saldoAkhir);
    expect(nov.body.saldoAkhir).toBe(400000);
  });

  it('TC-LAP-03/04: filter transaksi tidak mengubah rekap dan rincian per sumber', async () => {
    repo.org.saldoAwal = 200000n;
    repo.pemasukan = [];
    repo.pengeluaran = [];
    repo.addIncome(new Date('2026-11-10T00:00:00.000Z'), 100000n, 'SPONSOR', 'Sponsor lama');
    repo.addIncome(new Date('2026-12-01T00:00:00.000Z'), 500000n, 'IURAN', 'Iuran Desember', 1n);
    repo.addIncome(new Date('2026-12-05T00:00:00.000Z'), 250000n, 'DANUS', 'Donasi');
    repo.addExpense(new Date('2026-12-10T00:00:00.000Z'), 400000n, 'Sewa Gedung', 2n);
    const cookie = await loginAs('ketua@kasmawa.test');

    const base = await request(app(P1))
      .get('/api/reports/monthly?month=2026-12')
      .set('Cookie', cookie);
    expect(base.status).toBe(200);
    expect(base.body.saldoAwal).toBe(300000);
    expect(base.body.transaksi).toHaveLength(3);

    const byJenis = await request(app(P1))
      .get('/api/reports/monthly?month=2026-12&jenis=PEMASUKAN')
      .set('Cookie', cookie);
    expect(byJenis.body.transaksi).toHaveLength(2);
    expect(byJenis.body.transaksi.every((r: { jenis: string }) => r.jenis === 'PEMASUKAN')).toBe(
      true,
    );

    const bySumber = await request(app(P1))
      .get('/api/reports/monthly?month=2026-12&sumber=DANUS')
      .set('Cookie', cookie);
    expect(bySumber.body.transaksi).toHaveLength(1);
    expect(bySumber.body.transaksi[0].sumber).toBe('DANUS');

    const byAnggota = await request(app(P1))
      .get('/api/reports/monthly?month=2026-12&anggotaId=2')
      .set('Cookie', cookie);
    expect(byAnggota.body.transaksi).toHaveLength(1);
    expect(byAnggota.body.transaksi[0].jenis).toBe('PENGELUARAN');

    const byQuery = await request(app(P1))
      .get('/api/reports/monthly?month=2026-12&q=sewa')
      .set('Cookie', cookie);
    expect(byQuery.body.transaksi).toHaveLength(1);
    expect(byQuery.body.transaksi[0].keterangan).toBe('Sewa Gedung');

    for (const res of [byJenis, bySumber, byAnggota, byQuery]) {
      expect(res.body.saldoAwal).toBe(base.body.saldoAwal);
      expect(res.body.totalPemasukan).toBe(base.body.totalPemasukan);
      expect(res.body.totalPengeluaran).toBe(base.body.totalPengeluaran);
      expect(res.body.saldoAkhir).toBe(base.body.saldoAkhir);
      expect(res.body.rincianPemasukanPerSumber).toEqual(base.body.rincianPemasukanPerSumber);
    }
  });

  it('TC-DSH-01: kartu ringkasan menghitung saldo, mutasi bulan berjalan, dan anggota aktif', async () => {
    const prev = monthBounds(-1);
    const cur = monthBounds(0);
    const next = monthBounds(1);
    repo.org.saldoAwal = 200000n;
    repo.pemasukan = [];
    repo.pengeluaran = [];
    repo.addIncome(prev.date(10), 100000n, 'SPONSOR', 'Bulan lalu');
    repo.addIncome(cur.date(2), 500000n, 'IURAN', 'Iuran', 1n);
    repo.addIncome(cur.date(5), 250000n, 'DANUS', 'Donasi');
    repo.addExpense(cur.date(7), 400000n, 'Sewa', 2n);
    repo.addIncome(next.date(1), 50000n, 'LAINNYA', 'Bulan depan');
    const cookie = await loginAs('anggota@kasmawa.test');

    const res = await request(app(P2)).get('/api/dashboard/summary').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      saldoKas: 700000,
      pemasukanBulanIni: 750000,
      pengeluaranBulanIni: 400000,
      jumlahAnggotaAktif: 2,
    });
  });

  it('kartu ringkasan tersedia untuk P2/P3, tetapi 404 pada P1 dan tanpa fitur Kartu Ringkasan', async () => {
    const cookie = await loginAs('bendahara@kasmawa.test');

    const p3 = await request(app(P3)).get('/api/dashboard/summary').set('Cookie', cookie);
    expect(p3.status).toBe(200);

    const p1 = await request(app(P1)).get('/api/dashboard/summary').set('Cookie', cookie);
    expect(p1.status).toBe(404);
    expect(p1.body.error).toBe('NOT_FOUND');

    const chartsOnly = await request(app(CHARTS_ONLY))
      .get('/api/dashboard/summary')
      .set('Cookie', cookie);
    expect(chartsOnly.status).toBe(404);

    const noSession = await request(app(P2)).get('/api/dashboard/summary');
    expect(noSession.status).toBe(401);
  });
});
