/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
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
import { SESSION_COOKIE } from '../../../middleware/require-auth.js';
import { hashPassword } from '../../../services/password.js';

const config = validateFeatureModel({
  product: 'Kas HMTI',
  organization: { name: 'HMTI', code: 'HMTI', openingBalance: 300000 },
  features: { monthlyBudget: false, dashboard: [], export: [] },
});

const PASSWORD = 'KasMawa123!';

type Tx = any;

class FakeTxClient {
  constructor(private db: FakeDb) {}

  organisasi = {
    findFirst: async () => this.db.org,
  };
  anggota = {
    findUnique: async ({ where: { id } }: any) => this.db.anggota.find((a) => a.id === id) ?? null,
  };
  pemasukan = {
    aggregate: async ({ where, _sum }: any) => {
      const rows = this.db.pemasukan.filter((r) =>
        this.matchDate(r.tanggalPemasukan, where?.tanggalPemasukan),
      );
      return {
        _sum: {
          jumlahPemasukan: rows.length ? rows.reduce((a, r) => a + r.jumlahPemasukan, 0n) : null,
        },
      };
    },
    findUnique: async ({ where: { id }, include }: any) => {
      const row = this.db.pemasukan.find((r) => r.id === id);
      if (!row) return null;
      return include?.anggota ? this.withIncomeMember(row) : row;
    },
    create: async ({ data }: any) => {
      const row: Pemasukan = { id: this.db.nextIncomeId++, ...data };
      this.db.pemasukan.push(row);
      return row;
    },
    update: async ({ where: { id }, data, include }: any) => {
      const row = this.db.pemasukan.find((r) => r.id === id);
      if (!row) throw Object.assign(new Error('not found'), { code: 'P2025' });
      Object.assign(row, data);
      return include?.anggota ? this.withIncomeMember(row) : row;
    },
    delete: async ({ where: { id } }: any) => {
      const idx = this.db.pemasukan.findIndex((r) => r.id === id);
      if (idx < 0) throw Object.assign(new Error('not found'), { code: 'P2025' });
      const [row] = this.db.pemasukan.splice(idx, 1);
      return row;
    },
    findMany: async ({ where, include, orderBy }: any) => {
      let rows = this.db.pemasukan.filter((r) => this.matchIncomeWhere(r, where));
      rows = this.sortRows(rows, orderBy, 'tanggalPemasukan');
      return include?.anggota ? rows.map((r) => this.withIncomeMember(r)) : rows;
    },
    findFirst: async ({ where, select }: any) => {
      const row = this.db.pemasukan.find((r) =>
        this.matchDate(r.tanggalPemasukan, where?.tanggalPemasukan),
      );
      if (!row) return null;
      return select?.id ? { id: row.id } : row;
    },
    count: async ({ where }: any) =>
      this.db.pemasukan.filter((r) => this.matchIncomeWhere(r, where)).length,
  };
  pengeluaran = {
    aggregate: async ({ where, _sum }: any) => {
      const rows = this.db.pengeluaran.filter((r) =>
        this.matchDate(r.tanggalPengeluaran, where?.tanggalPengeluaran),
      );
      return {
        _sum: {
          jumlahPengeluaran: rows.length
            ? rows.reduce((a, r) => a + r.jumlahPengeluaran, 0n)
            : null,
        },
      };
    },
    findUnique: async ({ where: { id }, include }: any) => {
      const row = this.db.pengeluaran.find((r) => r.id === id);
      if (!row) return null;
      return include?.anggota ? this.withExpenseMember(row) : row;
    },
    create: async ({ data }: any) => {
      const row: Pengeluaran = { id: this.db.nextExpenseId++, ...data };
      this.db.pengeluaran.push(row);
      return row;
    },
    update: async ({ where: { id }, data, include }: any) => {
      const row = this.db.pengeluaran.find((r) => r.id === id);
      if (!row) throw Object.assign(new Error('not found'), { code: 'P2025' });
      Object.assign(row, data);
      return include?.anggota ? this.withExpenseMember(row) : row;
    },
    delete: async ({ where: { id } }: any) => {
      const idx = this.db.pengeluaran.findIndex((r) => r.id === id);
      if (idx < 0) throw Object.assign(new Error('not found'), { code: 'P2025' });
      const [row] = this.db.pengeluaran.splice(idx, 1);
      return row;
    },
    findMany: async ({ where, include, orderBy }: any) => {
      let rows = this.db.pengeluaran.filter((r) => this.matchExpenseWhere(r, where));
      rows = this.sortRows(rows, orderBy, 'tanggalPengeluaran');
      return include?.anggota ? rows.map((r) => this.withExpenseMember(r)) : rows;
    },
    findFirst: async ({ where, select }: any) => {
      const row = this.db.pengeluaran.find((r) =>
        this.matchDate(r.tanggalPengeluaran, where?.tanggalPengeluaran),
      );
      if (!row) return null;
      return select?.id ? { id: row.id } : row;
    },
    count: async ({ where }: any) =>
      this.db.pengeluaran.filter((r) => this.matchExpenseWhere(r, where)).length,
  };

  async $queryRaw(_strings: TemplateStringsArray, ..._values: unknown[]) {
    const sql = String(_strings[0] ?? '');
    if (sql.includes('FROM "Organisasi"')) return [{ saldo_awal: this.db.org.saldoAwal }];
    if (sql.includes('kasmawa_incomes_seq')) return [{ n: this.db.incomeSeq++ }];
    if (sql.includes('kasmawa_expenses_seq')) return [{ n: this.db.expenseSeq++ }];
    return [];
  }

  withIncomeMember(row: Pemasukan) {
    const anggota = row.anggotaId
      ? (this.db.anggota.find((a) => a.id === row.anggotaId) ?? null)
      : null;
    return {
      ...row,
      anggota: anggota ? { id: anggota.id, namaAnggota: anggota.namaAnggota } : null,
    };
  }
  withExpenseMember(row: Pengeluaran) {
    const anggota = this.db.anggota.find((a) => a.id === row.anggotaId);
    if (!anggota) throw new Error('anggota missing');
    return { ...row, anggota: { id: anggota.id, namaAnggota: anggota.namaAnggota } };
  }
  matchDate(value: Date, cond: any): boolean {
    if (!cond) return true;
    if (cond.gte && value < cond.gte) return false;
    if (cond.lt && value >= cond.lt) return false;
    return true;
  }
  matchIncomeWhere(r: Pemasukan, where: any): boolean {
    if (!where) return true;
    if (!this.matchDate(r.tanggalPemasukan, where.tanggalPemasukan)) return false;
    if (where.sumber && r.sumber !== where.sumber) return false;
    if (where.anggotaId && r.anggotaId !== where.anggotaId) return false;
    if (where.keterangan?.contains) {
      const needle = String(where.keterangan.contains).toLowerCase();
      if (!(r.keterangan ?? '').toLowerCase().includes(needle)) return false;
    }
    return true;
  }
  matchExpenseWhere(r: Pengeluaran, where: any): boolean {
    if (!where) return true;
    if (!this.matchDate(r.tanggalPengeluaran, where.tanggalPengeluaran)) return false;
    if (where.anggotaId && r.anggotaId !== where.anggotaId) return false;
    if (where.keperluan?.contains) {
      const needle = String(where.keperluan.contains).toLowerCase();
      if (!r.keperluan.toLowerCase().includes(needle)) return false;
    }
    return true;
  }
  sortRows<T extends { id: bigint }>(rows: T[], orderBy: any, dateField: keyof T): T[] {
    const arr = [...rows];
    const rules = Array.isArray(orderBy) ? orderBy : [orderBy];
    arr.sort((a: any, b: any) => {
      for (const rule of rules) {
        const key = Object.keys(rule)[0];
        const dir = rule[key] === 'desc' ? -1 : 1;
        const av = a[key];
        const bv = b[key];
        if (av < bv) return -1 * dir;
        if (av > bv) return 1 * dir;
      }
      return 0;
    });
    return arr;
  }
}

class FakeDb {
  org: Organisasi = { id: 1n, nama: 'HMTI', kode: 'HMTI', saldoAwal: 300000n };
  akun: Akun[] = [];
  sesi: Sesi[] = [];
  anggota: Anggota[] = [];
  pemasukan: Pemasukan[] = [];
  pengeluaran: Pengeluaran[] = [];
  nextAkunId = 1n;
  nextAnggotaId = 1n;
  nextIncomeId = 1n;
  nextExpenseId = 1n;
  incomeSeq = 1n;
  expenseSeq = 1n;
  lockQueue: Promise<void> = Promise.resolve();
}

function createFakeRepos() {
  const db = new FakeDb();
  const txClient = new FakeTxClient(db);

  // serialize $transaction to mimic FOR UPDATE row lock
  const client: any = {
    pemasukan: txClient.pemasukan,
    pengeluaran: txClient.pengeluaran,
    anggota: txClient.anggota,
    organisasi: txClient.organisasi,
    $transaction: async (fn: (tx: Tx) => Promise<unknown>) => {
      const run = db.lockQueue.then(() => fn(txClient));
      db.lockQueue = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  };

  const repos: Repositories = {
    client,
    auth: {
      findOrganisasi: async () => db.org,
      findAkunByEmail: async (email) => db.akun.find((a) => a.email === email) ?? null,
      findAkunById: async (id) => db.akun.find((a) => a.id === id) ?? null,
      listAkun: async () => [...db.akun],
      findSesiById: async (id) => db.sesi.find((s) => s.id === id) ?? null,
      createSesi: async (data) => {
        db.sesi.push({ ...data, createdAt: new Date() });
      },
      deleteSesiById: async (id) => {
        db.sesi = db.sesi.filter((s) => s.id !== id);
      },
      deleteSesiByAkunId: async (akunId) => {
        db.sesi = db.sesi.filter((s) => s.akunId !== akunId);
      },
      deleteExpiredSesi: async (now) => {
        db.sesi = db.sesi.filter((s) => s.expiresAt > now);
      },
      updatePassword: async (akunId, passwordHash) => {
        const akun = db.akun.find((a) => a.id === akunId);
        if (akun) akun.passwordHash = passwordHash;
      },
      createAkun: async (data) => {
        const akun: Akun = { ...data, id: db.nextAkunId++ };
        db.akun.push(akun);
        return akun;
      },
    },
    members: {
      findMany: async ({ q, aktif, page, pageSize }) => {
        const needle = q?.toLowerCase();
        const filtered = db.anggota.filter((m) => {
          if (aktif !== undefined && m.aktif !== aktif) return false;
          if (
            needle &&
            !m.nim.toLowerCase().includes(needle) &&
            !m.namaAnggota.toLowerCase().includes(needle)
          )
            return false;
          return true;
        });
        return {
          data: filtered.slice((page - 1) * pageSize, page * pageSize),
          total: filtered.length,
        };
      },
      findById: async (id) => db.anggota.find((m) => m.id === id) ?? null,
      findByNim: async (nim) => db.anggota.find((m) => m.nim === nim) ?? null,
      create: async (data) => {
        const m: Anggota = { ...data, id: db.nextAnggotaId++ };
        db.anggota.push(m);
        return m;
      },
      update: async (id, data) => {
        const m = db.anggota.find((x) => x.id === id)!;
        Object.assign(m, data);
        return m;
      },
    },
    incomes: {
      findMany: async ({ month, sumber, anggotaId, q, page, pageSize }) => {
        let rows = db.pemasukan.map((r) => txClient['withIncomeMember'](r));
        if (month) {
          const [y, mo] = month.split('-').map(Number);
          rows = rows.filter(
            (r) =>
              r.tanggalPemasukan >= new Date(Date.UTC(y, mo - 1, 1)) &&
              r.tanggalPemasukan < new Date(Date.UTC(y, mo, 1)),
          );
        }
        if (sumber) rows = rows.filter((r) => r.sumber === sumber);
        if (anggotaId) rows = rows.filter((r) => r.anggotaId === anggotaId);
        if (q)
          rows = rows.filter((r) => (r.keterangan ?? '').toLowerCase().includes(q.toLowerCase()));
        rows.sort(
          (a, b) =>
            b.tanggalPemasukan.getTime() - a.tanggalPemasukan.getTime() || Number(b.id - a.id),
        );
        return { data: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length };
      },
      findById: async (id) => {
        const row = db.pemasukan.find((r) => r.id === id);
        return row ? txClient['withIncomeMember'](row) : null;
      },
    },
    expenses: {
      findMany: async ({ month, anggotaId, q, page, pageSize }) => {
        let rows = db.pengeluaran.map((r) => txClient['withExpenseMember'](r));
        if (month) {
          const [y, mo] = month.split('-').map(Number);
          rows = rows.filter(
            (r) =>
              r.tanggalPengeluaran >= new Date(Date.UTC(y, mo - 1, 1)) &&
              r.tanggalPengeluaran < new Date(Date.UTC(y, mo, 1)),
          );
        }
        if (anggotaId) rows = rows.filter((r) => r.anggotaId === anggotaId);
        if (q) rows = rows.filter((r) => r.keperluan.toLowerCase().includes(q.toLowerCase()));
        rows.sort(
          (a, b) =>
            b.tanggalPengeluaran.getTime() - a.tanggalPengeluaran.getTime() || Number(b.id - a.id),
        );
        return { data: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length };
      },
      findById: async (id) => {
        const row = db.pengeluaran.find((r) => r.id === id);
        return row ? txClient['withExpenseMember'](row) : null;
      },
    },
  };

  return { db, repos };
}

let fake: ReturnType<typeof createFakeRepos>;
const app = () => createApp(config, undefined, fake.repos);

async function seed() {
  const hash = await hashPassword(PASSWORD);
  const roles: Array<[string, Peran]> = [
    ['bendahara@kasmawa.test', 'BENDAHARA'],
    ['ketua@kasmawa.test', 'KETUA'],
    ['anggota@kasmawa.test', 'ANGGOTA'],
  ];
  for (const [email, peran] of roles) {
    await fake.repos.auth.createAkun({ email, passwordHash: hash, peran, organisasiId: 1n });
  }
  fake.db.anggota.push(
    {
      id: fake.db.nextAnggotaId++,
      nim: '10223001',
      namaAnggota: 'Andi',
      jabatan: 'Anggota',
      aktif: true,
      organisasiId: 1n,
    },
    {
      id: fake.db.nextAnggotaId++,
      nim: '10223002',
      namaAnggota: 'Siti',
      jabatan: 'Bendahara',
      aktif: true,
      organisasiId: 1n,
    },
  );
}

async function loginAs(email: string): Promise<string> {
  const res = await request(app()).post('/api/auth/login').send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  const cookie = res.headers['set-cookie']?.[0];
  expect(cookie).toBeTruthy();
  return cookie!.split(';')[0]!;
}

describe('Fase 3 — Pemasukan, pengeluaran, laporan kas', () => {
  beforeEach(async () => {
    fake = createFakeRepos();
    await seed();
  });

  it('TC-MSK-01: bendahara mencatat pemasukan, saldo kas bertambah dan nomor auto MSK', async () => {
    const cookie = await loginAs('bendahara@kasmawa.test');
    const res = await request(app()).post('/api/incomes').set('Cookie', cookie).send({
      tanggalPemasukan: '2026-12-20',
      jumlahPemasukan: 250000,
      sumber: 'IURAN',
      keterangan: 'Iuran',
      anggotaId: 1,
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 1, nomorPemasukan: 'MSK-0001', saldoKas: 550000 });

    const org = await request(app()).get('/api/organization').set('Cookie', cookie);
    expect(org.status).toBe(200);
    expect(org.body.saldoKas).toBe(550000);
  });

  it('TC-MSK-01/AB-7: IURAN tanpa anggota ditolak 400; non-bendahara ditolak 403', async () => {
    const cookie = await loginAs('bendahara@kasmawa.test');
    const noMember = await request(app()).post('/api/incomes').set('Cookie', cookie).send({
      tanggalPemasukan: '2026-12-20',
      jumlahPemasukan: 1000,
      sumber: 'IURAN',
      keterangan: 'x',
    });
    expect(noMember.status).toBe(400);
    expect(noMember.body.error).toBe('VALIDATION_ERROR');

    const ketua = await loginAs('ketua@kasmawa.test');
    const forbidden = await request(app())
      .post('/api/incomes')
      .set('Cookie', ketua)
      .send({ tanggalPemasukan: '2026-12-20', jumlahPemasukan: 1000, sumber: 'SPONSOR' });
    expect(forbidden.status).toBe(403);
  });

  it('TC-KLR-01/AB-1: saldo 300000, pengeluaran 350000 ditolak INSUFFICIENT_BALANCE dan saldo tetap', async () => {
    const cookie = await loginAs('bendahara@kasmawa.test');
    const res = await request(app()).post('/api/expenses').set('Cookie', cookie).send({
      tanggalPengeluaran: '2026-12-21',
      jumlahPengeluaran: 350000,
      keperluan: 'Konsumsi',
      anggotaId: 1,
    });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'INSUFFICIENT_BALANCE', message: 'Saldo kas tidak cukup' });

    const org = await request(app()).get('/api/organization').set('Cookie', cookie);
    expect(org.body.saldoKas).toBe(300000);
    expect(fake.db.pengeluaran).toHaveLength(0);
  });

  it('AB-3/AB-5: ubah/hapus pemasukan yang membuat saldo negatif ditolak, hapus valid memperbarui saldo', async () => {
    const cookie = await loginAs('bendahara@kasmawa.test');
    // income 100000 -> saldo 400000
    const inc = await request(app())
      .post('/api/incomes')
      .set('Cookie', cookie)
      .send({ tanggalPemasukan: '2026-12-20', jumlahPemasukan: 100000, sumber: 'DANUS' });
    expect(inc.status).toBe(201);
    // expense 350000 -> saldo 50000
    const exp = await request(app()).post('/api/expenses').set('Cookie', cookie).send({
      tanggalPengeluaran: '2026-12-21',
      jumlahPengeluaran: 350000,
      keperluan: 'Acara',
      anggotaId: 1,
    });
    expect(exp.status).toBe(201);
    expect(exp.body.saldoKas).toBe(50000);

    // ubah pemasukan jadi 20000 => saldo jadi -30000 => ditolak
    const badPatch = await request(app())
      .patch(`/api/incomes/${inc.body.id}`)
      .set('Cookie', cookie)
      .send({ jumlahPemasukan: 20000 });
    expect(badPatch.status).toBe(400);
    expect(badPatch.body.error).toBe('INSUFFICIENT_BALANCE');

    // hapus pemasukan => saldo jadi -50000 => ditolak
    const badDelete = await request(app())
      .delete(`/api/incomes/${inc.body.id}`)
      .set('Cookie', cookie);
    expect(badDelete.status).toBe(400);
    expect(badDelete.body.error).toBe('INSUFFICIENT_BALANCE');

    // hapus pengeluaran valid => saldo kembali 400000
    const delExp = await request(app())
      .delete(`/api/expenses/${exp.body.id}`)
      .set('Cookie', cookie);
    expect(delExp.status).toBe(204);
    const org = await request(app()).get('/api/organization').set('Cookie', cookie);
    expect(org.body.saldoKas).toBe(400000);
  });

  it('TC-LAP-01-01 / AB-6: laporan bulanan menghitung saldo awal, rekap, rincian sumber, saldo berjalan', async () => {
    const cookie = await loginAs('bendahara@kasmawa.test');
    // bulan sebelumnya (2026-11) untuk menguji saldo awal turunan
    await request(app())
      .post('/api/incomes')
      .set('Cookie', cookie)
      .send({ tanggalPemasukan: '2026-11-10', jumlahPemasukan: 100000, sumber: 'SPONSOR' });
    // saldo akhir Nov = 300000 + 100000 = 400000 => jadi saldo awal Des

    // Desember: pemasukan 750000 (iuran 500000 + danus 250000), pengeluaran 400000
    await request(app()).post('/api/incomes').set('Cookie', cookie).send({
      tanggalPemasukan: '2026-12-01',
      jumlahPemasukan: 500000,
      sumber: 'IURAN',
      anggotaId: 1,
    });
    await request(app())
      .post('/api/incomes')
      .set('Cookie', cookie)
      .send({ tanggalPemasukan: '2026-12-05', jumlahPemasukan: 250000, sumber: 'DANUS' });
    await request(app()).post('/api/expenses').set('Cookie', cookie).send({
      tanggalPengeluaran: '2026-12-10',
      jumlahPengeluaran: 400000,
      keperluan: 'Sewa',
      anggotaId: 2,
    });

    const res = await request(app())
      .get('/api/reports/monthly?month=2026-12')
      .set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.bulan).toBe('2026-12');
    expect(res.body.saldoAwal).toBe(400000);
    expect(res.body.totalPemasukan).toBe(750000);
    expect(res.body.totalPengeluaran).toBe(400000);
    expect(res.body.saldoAkhir).toBe(750000);
    expect(res.body.rincianPemasukanPerSumber).toEqual({
      IURAN: 500000,
      SPONSOR: 0,
      DANUS: 250000,
      LAINNYA: 0,
    });
    expect(res.body.transaksi).toHaveLength(3);
    // kronologis + saldo berjalan
    expect(res.body.transaksi[0]).toMatchObject({
      jenis: 'PEMASUKAN',
      jumlah: 500000,
      saldoBerjalan: 900000,
    });
    expect(res.body.transaksi[1]).toMatchObject({
      jenis: 'PEMASUKAN',
      jumlah: 250000,
      saldoBerjalan: 1150000,
    });
    expect(res.body.transaksi[2]).toMatchObject({
      jenis: 'PENGELUARAN',
      jumlah: 400000,
      saldoBerjalan: 750000,
    });
  });

  it('nomor pengeluaran berformat KLR-0001 dan validasi field wajib', async () => {
    const cookie = await loginAs('bendahara@kasmawa.test');
    const bad = await request(app()).post('/api/expenses').set('Cookie', cookie).send({
      tanggalPengeluaran: '2026-12-01',
      jumlahPengeluaran: 1000,
      keperluan: '',
      anggotaId: 1,
    });
    expect(bad.status).toBe(400);

    await request(app())
      .post('/api/incomes')
      .set('Cookie', cookie)
      .send({ tanggalPemasukan: '2026-12-01', jumlahPemasukan: 10000, sumber: 'LAINNYA' });
    const ok = await request(app()).post('/api/expenses').set('Cookie', cookie).send({
      tanggalPengeluaran: '2026-12-01',
      jumlahPengeluaran: 1000,
      keperluan: 'Beli ATK',
      anggotaId: 1,
    });
    expect(ok.status).toBe(201);
    expect(ok.body.nomorPengeluaran).toBe('KLR-0001');
  });

  it('concurrency: dua pengeluaran paralel tidak boleh melampaui saldo (serialisasi transaksi)', async () => {
    const cookie = await loginAs('bendahara@kasmawa.test');
    // saldo awal 300000, dua request 200000 paralel => hanya 1 boleh sukses
    const req = () =>
      request(app()).post('/api/expenses').set('Cookie', cookie).send({
        tanggalPengeluaran: '2026-12-02',
        jumlahPengeluaran: 200000,
        keperluan: 'Test',
        anggotaId: 1,
      });
    const [a, b] = await Promise.all([req(), req()]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 400]);
    const failed = a.status === 400 ? a : b;
    expect(failed.body.error).toBe('INSUFFICIENT_BALANCE');
    const org = await request(app()).get('/api/organization').set('Cookie', cookie);
    expect(org.body.saldoKas).toBe(100000);
  });
});
