/* eslint-disable @typescript-eslint/no-explicit-any */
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

const P1 = validateFeatureModel({
  product: 'Kas HMTI',
  organization: { name: 'HMTI', code: 'HMTI', openingBalance: 2000000 },
  features: { monthlyBudget: false, dashboard: [], export: [] },
});

const P2 = validateFeatureModel({
  product: 'Kas HMIF',
  organization: { name: 'HMIF', code: 'HMIF', openingBalance: 2000000 },
  features: { monthlyBudget: true, dashboard: ['SUMMARY_CARDS', 'CHARTS'], export: [] },
  monthlyBudget: { limit: 1000000 },
});

const P2_LIMIT_500K = validateFeatureModel({
  product: 'Kas HMIF',
  organization: { name: 'HMIF', code: 'HMIF', openingBalance: 2000000 },
  features: { monthlyBudget: true, dashboard: ['SUMMARY_CARDS', 'CHARTS'], export: [] },
  monthlyBudget: { limit: 500000 },
});

const P3 = validateFeatureModel({
  product: 'Kas BEM',
  organization: { name: 'BEM', code: 'BEM', openingBalance: 2000000 },
  features: { monthlyBudget: false, dashboard: ['SUMMARY_CARDS'], export: ['PDF'] },
});

const CHARTS_ONLY = validateFeatureModel({
  product: 'Kas Grafik',
  organization: { name: 'OR', code: 'OR', openingBalance: 2000000 },
  features: { monthlyBudget: false, dashboard: ['CHARTS'], export: [] },
});

function inRange(
  value: Date,
  cond: { gte?: Date; lt?: Date; not?: bigint } | undefined,
  id?: bigint,
): boolean {
  if (cond?.not !== undefined && id === cond.not) return false;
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
  org: Organisasi = { id: 1n, nama: 'HMIF', kode: 'HMIF', saldoAwal: 2000000n };
  akun: Akun[] = [];
  sesi: Sesi[] = [];
  anggota: Anggota[] = [];
  pemasukan: Pemasukan[] = [];
  pengeluaran: Pengeluaran[] = [];
  private nextAkunId = 1n;
  private nextAnggotaId = 1n;
  private nextIncomeId = 1n;
  private nextExpenseId = 1n;
  private incomeSeq = 1n;
  private expenseSeq = 1n;
  private lockQueue: Promise<void> = Promise.resolve();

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
    this.anggota.push({
      id: this.nextAnggotaId++,
      nim: '10223001',
      namaAnggota: 'Budi Santoso',
      jabatan: 'Anggota',
      aktif: true,
      organisasiId: 1n,
    });
  }

  addIncome(tanggal: Date, jumlah: bigint): Pemasukan {
    const row: Pemasukan = {
      id: this.nextIncomeId++,
      nomorPemasukan: `MSK-${String(this.nextIncomeId).padStart(4, '0')}`,
      tanggalPemasukan: tanggal,
      jumlahPemasukan: jumlah,
      sumber: 'SPONSOR',
      keterangan: null,
      anggotaId: null,
      organisasiId: 1n,
    };
    this.pemasukan.push(row);
    return row;
  }

  addExpense(tanggal: Date, jumlah: bigint, keperluan = 'Kegiatan'): Pengeluaran {
    const row: Pengeluaran = {
      id: this.nextExpenseId++,
      nomorPengeluaran: `KLR-${String(this.nextExpenseId).padStart(4, '0')}`,
      tanggalPengeluaran: tanggal,
      jumlahPengeluaran: jumlah,
      keperluan,
      anggotaId: 1n,
      organisasiId: 1n,
    };
    this.pengeluaran.push(row);
    return row;
  }

  private withMember(row: Pengeluaran) {
    const member = this.anggota.find((a) => a.id === row.anggotaId);
    return { ...row, anggota: { id: member!.id, namaAnggota: member!.namaAnggota } };
  }

  private txClient = {
    organisasi: { findFirst: async () => this.org },
    anggota: {
      findUnique: async ({ where: { id } }: any) => this.anggota.find((a) => a.id === id) ?? null,
    },
    pemasukan: {
      aggregate: async ({ where }: any) => {
        const rows = this.pemasukan.filter((r) =>
          inRange(r.tanggalPemasukan, where?.tanggalPemasukan),
        );
        return {
          _sum: {
            jumlahPemasukan: rows.length
              ? rows.reduce((sum, r) => sum + r.jumlahPemasukan, 0n)
              : null,
          },
        };
      },
      findMany: async ({ where }: any) =>
        this.pemasukan.filter((r) => inRange(r.tanggalPemasukan, where?.tanggalPemasukan)),
    },
    pengeluaran: {
      aggregate: async ({ where }: any) => {
        const rows = this.pengeluaran.filter(
          (r) =>
            inRange(r.tanggalPengeluaran, where?.tanggalPengeluaran) &&
            inRange(r.tanggalPengeluaran, where?.id, r.id),
        );
        return {
          _sum: {
            jumlahPengeluaran: rows.length
              ? rows.reduce((sum, r) => sum + r.jumlahPengeluaran, 0n)
              : null,
          },
        };
      },
      findMany: async ({ where }: any) =>
        this.pengeluaran.filter((r) => inRange(r.tanggalPengeluaran, where?.tanggalPengeluaran)),
      findUnique: async ({ where: { id }, include }: any) => {
        const row = this.pengeluaran.find((r) => r.id === id);
        if (!row) return null;
        return include?.anggota ? this.withMember(row) : row;
      },
      create: async ({ data }: any) => {
        const row: Pengeluaran = { id: this.nextExpenseId++, ...data };
        this.pengeluaran.push(row);
        return row;
      },
      update: async ({ where: { id }, data, include }: any) => {
        const row = this.pengeluaran.find((r) => r.id === id);
        if (!row) throw Object.assign(new Error('not found'), { code: 'P2025' });
        Object.assign(row, data);
        return include?.anggota ? this.withMember(row) : row;
      },
      delete: async ({ where: { id } }: any) => {
        const idx = this.pengeluaran.findIndex((r) => r.id === id);
        if (idx < 0) throw Object.assign(new Error('not found'), { code: 'P2025' });
        const [row] = this.pengeluaran.splice(idx, 1);
        return row;
      },
    },
    $queryRaw: async (strings: TemplateStringsArray) => {
      const sql = String(strings[0] ?? '');
      if (sql.includes('FROM "Organisasi"')) return [{ saldo_awal: this.org.saldoAwal }];
      if (sql.includes('kasmawa_incomes_seq')) return [{ n: this.incomeSeq++ }];
      if (sql.includes('kasmawa_expenses_seq')) return [{ n: this.expenseSeq++ }];
      return [];
    },
  };

  client = {
    ...this.txClient,
    anggota: {
      count: async ({ where }: any) =>
        this.anggota.filter((a) => where?.aktif === undefined || a.aktif === where.aktif).length,
    },
    $transaction: async (fn: (tx: any) => Promise<unknown>) => {
      const run = this.lockQueue.then(() => fn(this.txClient));
      this.lockQueue = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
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
const app = (config = P2) => createApp(config, undefined, repo);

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

describe('Fase 5 — Grafik & Anggaran Bulanan', () => {
  it('TC-ANG-01: anggaran bulanan mengembalikan batas konfigurasi, terpakai, dan sisa', async () => {
    repo.addExpense(new Date('2026-11-10T00:00:00.000Z'), 200000n);
    repo.addExpense(new Date('2026-12-05T00:00:00.000Z'), 300000n);
    repo.addExpense(new Date('2026-12-15T00:00:00.000Z'), 150000n);
    const ketua = await loginAs('ketua@kasmawa.test');

    const res = await request(app(P2))
      .get('/api/budgets/monthly?month=2026-12')
      .set('Cookie', ketua);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ bulan: '2026-12', batas: 1000000, terpakai: 450000, sisa: 550000 });

    const invalid = await request(app(P2))
      .get('/api/budgets/monthly?month=2026-13')
      .set('Cookie', ketua);
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toBe('VALIDATION_ERROR');

    const missing = await request(app(P2)).get('/api/budgets/monthly').set('Cookie', ketua);
    expect(missing.status).toBe(400);

    const noSession = await request(app(P2)).get('/api/budgets/monthly?month=2026-12');
    expect(noSession.status).toBe(401);
  });

  it('TC-ANG-02-01: pengeluaran melebihi sisa anggaran ditolak BUDGET_EXCEEDED dan terpakai tetap', async () => {
    repo.addExpense(new Date('2026-12-05T00:00:00.000Z'), 450000n);
    const bendahara = await loginAs('bendahara@kasmawa.test');

    const res = await request(app(P2_LIMIT_500K))
      .post('/api/expenses')
      .set('Cookie', bendahara)
      .send({
        tanggalPengeluaran: '2026-12-20',
        jumlahPengeluaran: 100000,
        keperluan: 'Konsumsi rapat',
        anggotaId: 1,
      });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: 'BUDGET_EXCEEDED',
      message: 'Anggaran bulanan tidak cukup, sisa anggaran Rp50.000',
    });
    expect(repo.pengeluaran).toHaveLength(1);
    expect(repo.pengeluaran[0]!.jumlahPengeluaran).toBe(450000n);

    const budget = await request(app(P2_LIMIT_500K))
      .get('/api/budgets/monthly?month=2026-12')
      .set('Cookie', bendahara);
    expect(budget.body).toMatchObject({ batas: 500000, terpakai: 450000, sisa: 50000 });

    // Pengeluaran yang masih masuk sisa anggaran tetap diterima.
    const ok = await request(app(P2_LIMIT_500K))
      .post('/api/expenses')
      .set('Cookie', bendahara)
      .send({
        tanggalPengeluaran: '2026-12-21',
        jumlahPengeluaran: 50000,
        keperluan: 'ATK',
        anggotaId: 1,
      });
    expect(ok.status).toBe(201);
  });

  it('TC-ANG-02: PATCH pengeluaran juga memvalidasi anggaran dengan mengecualikan nilai lama', async () => {
    const first = repo.addExpense(new Date('2026-12-05T00:00:00.000Z'), 450000n);
    repo.addExpense(new Date('2026-12-06T00:00:00.000Z'), 50000n);
    const bendahara = await loginAs('bendahara@kasmawa.test');

    // Terpakai di luar transaksi ini = 50.000, sisa = 450.000; minta 480.000 ditolak.
    const bad = await request(app(P2_LIMIT_500K))
      .patch(`/api/expenses/${first.id}`)
      .set('Cookie', bendahara)
      .send({ jumlahPengeluaran: 480000 });
    expect(bad.status).toBe(400);
    expect(bad.body).toEqual({
      error: 'BUDGET_EXCEEDED',
      message: 'Anggaran bulanan tidak cukup, sisa anggaran Rp450.000',
    });
    expect(repo.pengeluaran[0]!.jumlahPengeluaran).toBe(450000n);

    const ok = await request(app(P2_LIMIT_500K))
      .patch(`/api/expenses/${first.id}`)
      .set('Cookie', bendahara)
      .send({ jumlahPengeluaran: 400000 });
    expect(ok.status).toBe(200);
    expect(repo.pengeluaran[0]!.jumlahPengeluaran).toBe(400000n);
  });

  it('TC-ANG-03: P1/P3 menjawab 404 untuk anggaran & grafik; P2 hanya lewat modul terdaftar', async () => {
    const bendahara = await loginAs('bendahara@kasmawa.test');

    for (const config of [P1, P3]) {
      const budget = await request(app(config))
        .get('/api/budgets/monthly?month=2026-12')
        .set('Cookie', bendahara);
      expect(budget.status).toBe(404);
      expect(budget.body.error).toBe('NOT_FOUND');

      const cashflow = await request(app(config))
        .get('/api/dashboard/cashflow')
        .set('Cookie', bendahara);
      expect(cashflow.status).toBe(404);
    }
  });

  it('TC-DSH-02: cashflow 6 bulan terakhir berurutan dan nilai di luar rentang diabaikan', async () => {
    const tooOld = monthBounds(-6);
    const oldest = monthBounds(-5);
    const prev = monthBounds(-1);
    const cur = monthBounds(0);
    repo.addIncome(tooOld.date(15), 999999n);
    repo.addIncome(oldest.date(10), 100000n);
    repo.addExpense(oldest.date(11), 50000n);
    repo.addIncome(prev.date(5), 600000n);
    repo.addExpense(prev.date(6), 350000n);
    repo.addIncome(cur.date(2), 700000n);
    repo.addExpense(cur.date(3), 400000n);
    const anggota = await loginAs('anggota@kasmawa.test');

    const res = await request(app(P2)).get('/api/dashboard/cashflow').set('Cookie', anggota);
    expect(res.status).toBe(200);
    expect(res.body.months).toBe(6);
    expect(res.body.series).toHaveLength(6);
    expect(res.body.series[0]).toEqual({
      bulan: oldest.month,
      pemasukan: 100000,
      pengeluaran: 50000,
    });
    expect(res.body.series[4]).toEqual({
      bulan: prev.month,
      pemasukan: 600000,
      pengeluaran: 350000,
    });
    expect(res.body.series[5]).toEqual({
      bulan: cur.month,
      pemasukan: 700000,
      pengeluaran: 400000,
    });
    expect(res.body.anggaran).toEqual({ batas: 1000000, terpakai: 400000, sisa: 600000 });

    const three = await request(app(P2))
      .get('/api/dashboard/cashflow?months=3')
      .set('Cookie', anggota);
    expect(three.status).toBe(200);
    expect(three.body.months).toBe(3);
    expect(three.body.series).toHaveLength(3);
    expect(three.body.series[2].bulan).toBe(cur.month);

    for (const bad of ['0', '13', 'abc']) {
      const invalid = await request(app(P2))
        .get(`/api/dashboard/cashflow?months=${bad}`)
        .set('Cookie', anggota);
      expect(invalid.status).toBe(400);
      expect(invalid.body.error).toBe('VALIDATION_ERROR');
    }
  });

  it('TC-DSH-03: anggaran hanya muncul di cashflow bila Anggaran Bulanan dan Grafik aktif', async () => {
    const cur = monthBounds(0);
    repo.addExpense(cur.date(3), 200000n);
    const cookie = await loginAs('ketua@kasmawa.test');

    const chartsOnly = await request(app(CHARTS_ONLY))
      .get('/api/dashboard/cashflow?months=2')
      .set('Cookie', cookie);
    expect(chartsOnly.status).toBe(200);
    expect(chartsOnly.body.series).toHaveLength(2);
    expect(chartsOnly.body).not.toHaveProperty('anggaran');

    const p2 = await request(app(P2)).get('/api/dashboard/cashflow?months=2').set('Cookie', cookie);
    expect(p2.body.anggaran).toEqual({ batas: 1000000, terpakai: 200000, sisa: 800000 });
  });
});
