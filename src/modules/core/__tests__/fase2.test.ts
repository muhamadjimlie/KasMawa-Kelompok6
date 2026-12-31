import type { Akun, Anggota, Organisasi, Peran, Sesi } from '@prisma/client';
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

class FakeRepositories implements Repositories {
  organisasi: Organisasi = {
    id: 1n,
    nama: 'HMTI',
    kode: 'HMTI',
    saldoAwal: 300000n,
  };
  akun: Akun[] = [];
  sesi: Sesi[] = [];
  anggota: Anggota[] = [];
  deletedAnggota = 0;
  // not used by Fase 2 tests but required by interface
  client = {
    pemasukan: { aggregate: async () => ({ _sum: { jumlahPemasukan: 0n } }) },
    pengeluaran: { aggregate: async () => ({ _sum: { jumlahPengeluaran: 0n } }) },
  } as never;
  incomes = {
    findMany: async () => ({ data: [], total: 0 }),
    findById: async () => null,
  } as Repositories['incomes'];
  expenses = {
    findMany: async () => ({ data: [], total: 0 }),
    findById: async () => null,
  } as Repositories['expenses'];

  private akunId = 1n;
  private anggotaId = 1n;

  auth: Repositories['auth'] = {
    findOrganisasi: async () => this.organisasi,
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
      const akun: Akun = { ...data, id: this.akunId++ };
      this.akun.push(akun);
      return akun;
    },
  };

  members: Repositories['members'] = {
    findMany: async ({ q, aktif, page, pageSize }) => {
      const needle = q?.toLowerCase();
      const filtered = this.anggota.filter((m) => {
        if (aktif !== undefined && m.aktif !== aktif) return false;
        if (
          needle &&
          !m.nim.toLowerCase().includes(needle) &&
          !m.namaAnggota.toLowerCase().includes(needle)
        ) {
          return false;
        }
        return true;
      });
      return {
        data: filtered.slice((page - 1) * pageSize, page * pageSize),
        total: filtered.length,
      };
    },
    findById: async (id) => this.anggota.find((m) => m.id === id) ?? null,
    findByNim: async (nim) => this.anggota.find((m) => m.nim === nim) ?? null,
    create: async (data) => {
      const member: Anggota = { ...data, id: this.anggotaId++ };
      this.anggota.push(member);
      return member;
    },
    update: async (id, data) => {
      const member = this.anggota.find((m) => m.id === id);
      if (!member) throw new Error('not found');
      Object.assign(member, data);
      return member;
    },
  };

  addAkun(email: string, peran: Peran): Akun {
    const akun: Akun = {
      id: this.akunId++,
      email,
      passwordHash: '',
      peran,
      organisasiId: this.organisasi.id,
    };
    this.akun.push(akun);
    return akun;
  }

  addAnggota(nim: string, namaAnggota: string, aktif = true): Anggota {
    const anggota: Anggota = {
      id: this.anggotaId++,
      nim,
      namaAnggota,
      jabatan: 'Anggota',
      aktif,
      organisasiId: this.organisasi.id,
    };
    this.anggota.push(anggota);
    return anggota;
  }
}

let repo: FakeRepositories;
const app = () => createApp(config, undefined, repo);

function cookieOf(setCookie: string[] | undefined): string {
  return (setCookie?.[0] ?? '').split(';')[0];
}

beforeEach(async () => {
  repo = new FakeRepositories();
  const hash = await hashPassword(PASSWORD);
  for (const [email, peran] of [
    ['bendahara@kasmawa.test', 'BENDAHARA'],
    ['ketua@kasmawa.test', 'KETUA'],
    ['anggota@kasmawa.test', 'ANGGOTA'],
  ] as const) {
    const akun = repo.addAkun(email, peran);
    akun.passwordHash = hash;
  }
  repo.addAnggota('10223001', 'Budi Santoso');
  repo.addAnggota('10223002', 'Siti Rahmawati');
  repo.addAnggota('10223003', 'Asep Mulyanuddin', false);
});

async function loginAs(email: string): Promise<string> {
  const res = await request(app()).post('/api/auth/login').send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  return cookieOf(res.headers['set-cookie']);
}

describe('Fase 2 — Autentikasi, peran & data anggota', () => {
  it('TC-USR-01: login tiga peran menghasilkan cookie sesi 12 jam yang valid', async () => {
    for (const [email, peran] of [
      ['bendahara@kasmawa.test', 'BENDAHARA'],
      ['ketua@kasmawa.test', 'KETUA'],
      ['anggota@kasmawa.test', 'ANGGOTA'],
    ] as const) {
      const res = await request(app()).post('/api/auth/login').send({ email, password: PASSWORD });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ email, peran, produk: 'Kas HMTI' });
      expect(typeof res.body.akunId).toBe('number');
      const raw = res.headers['set-cookie'][0] as string;
      expect(raw).toContain(`${SESSION_COOKIE}=`);
      expect(raw).toContain('HttpOnly');
      expect(raw).toContain('Secure');
      expect(raw).toContain('SameSite=Lax');
      expect(raw).toContain('Max-Age=43200');
      expect(repo.sesi).toHaveLength(1);
      repo.sesi = [];
    }
  });

  it('TC-USR-01: kredensial salah 401, format tidak valid 400, logout mencabut sesi', async () => {
    expect(
      (await request(app()).post('/api/auth/login').send({ email: 'x', password: 'y' })).status,
    ).toBe(400);
    const wrong = await request(app())
      .post('/api/auth/login')
      .send({ email: 'bendahara@kasmawa.test', password: 'Salah123!' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error).toBe('UNAUTHENTICATED');

    const cookie = await loginAs('bendahara@kasmawa.test');
    expect((await request(app()).get('/api/organization').set('Cookie', cookie)).status).toBe(200);
    const out = await request(app()).post('/api/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(204);
    expect(repo.sesi).toHaveLength(0);
    expect((await request(app()).get('/api/organization').set('Cookie', cookie)).status).toBe(401);
  });

  it('TC-USR-01: sesi kedaluwarsa setelah 12 jam ditolak 401', async () => {
    const cookie = await loginAs('ketua@kasmawa.test');
    repo.sesi[0].expiresAt = new Date(Date.now() - 1000);
    const res = await request(app()).get('/api/organization').set('Cookie', cookie);
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('UNAUTHENTICATED');
    expect(repo.sesi).toHaveLength(0);
  });

  it('TC-USR-03: ganti kata sandi sendiri menghapus seluruh sesi akun', async () => {
    const cookie = await loginAs('anggota@kasmawa.test');
    const bad = await request(app())
      .patch('/api/auth/password')
      .set('Cookie', cookie)
      .send({ oldPassword: 'Salah!', newPassword: 'PasswordBaru123' });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe('VALIDATION_ERROR');

    const short = await request(app())
      .patch('/api/auth/password')
      .set('Cookie', cookie)
      .send({ oldPassword: PASSWORD, newPassword: 'pendek' });
    expect(short.status).toBe(400);

    const ok = await request(app())
      .patch('/api/auth/password')
      .set('Cookie', cookie)
      .send({ oldPassword: PASSWORD, newPassword: 'PasswordBaru123' });
    expect(ok.status).toBe(204);
    expect(repo.sesi).toHaveLength(0);
    expect(
      (
        await request(app())
          .post('/api/auth/login')
          .send({ email: 'anggota@kasmawa.test', password: PASSWORD })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(app())
          .post('/api/auth/login')
          .send({ email: 'anggota@kasmawa.test', password: 'PasswordBaru123' })
      ).status,
    ).toBe(200);
  });

  it('TC-USR-04: Bendahara mereset Ketua/Anggota dan menghapus seluruh sesi target', async () => {
    const bendahara = await loginAs('bendahara@kasmawa.test');
    const ketua = await loginAs('ketua@kasmawa.test');
    const targetId = repo.akun.find((a) => a.peran === 'KETUA')!.id;

    const ok = await request(app())
      .patch('/api/auth/password')
      .set('Cookie', bendahara)
      .send({
        oldPassword: PASSWORD,
        newPassword: 'ResetKetua123',
        targetAkunId: Number(targetId),
      });
    expect(ok.status).toBe(204);
    expect(repo.sesi.some((s) => s.akunId === targetId)).toBe(false);
    expect(repo.sesi.some((s) => s.akunId === 1n)).toBe(true);
    expect((await request(app()).get('/api/organization').set('Cookie', ketua)).status).toBe(401);
    expect(
      (
        await request(app())
          .post('/api/auth/login')
          .send({ email: 'ketua@kasmawa.test', password: 'ResetKetua123' })
      ).status,
    ).toBe(200);
  });

  it('TC-USR-04: peran read-only atau target Bendahara ditolak 403, target tak ada 404', async () => {
    const ketua = await loginAs('ketua@kasmawa.test');
    const bendaharaId = repo.akun.find((a) => a.peran === 'BENDAHARA')!.id;
    expect(
      (
        await request(app())
          .patch('/api/auth/password')
          .set('Cookie', ketua)
          .send({ oldPassword: PASSWORD, newPassword: 'PasswordBaru123', targetAkunId: 3 })
      ).status,
    ).toBe(403);

    const bendahara = await loginAs('bendahara@kasmawa.test');
    expect(
      (
        await request(app())
          .patch('/api/auth/password')
          .set('Cookie', bendahara)
          .send({
            oldPassword: PASSWORD,
            newPassword: 'PasswordBaru123',
            targetAkunId: Number(bendaharaId),
          })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app())
          .patch('/api/auth/password')
          .set('Cookie', bendahara)
          .send({ oldPassword: PASSWORD, newPassword: 'PasswordBaru123', targetAkunId: 999 })
      ).status,
    ).toBe(404);
  });

  it('NFR-07: tanpa sesi 401; Ketua/Anggota menulis 403; Origin berbeda 403', async () => {
    expect((await request(app()).get('/api/members')).status).toBe(401);
    expect((await request(app()).get('/api/organization')).status).toBe(401);

    const ketua = await loginAs('ketua@kasmawa.test');
    expect(
      (await request(app()).post('/api/members').set('Cookie', ketua).send({ nim: '999' })).status,
    ).toBe(403);
    expect(
      (await request(app()).patch('/api/members/1').set('Cookie', ketua).send({ aktif: false }))
        .status,
    ).toBe(403);
    expect(
      (
        await request(app())
          .post('/api/members')
          .set('Cookie', ketua)
          .set('Origin', 'https://jahat.example')
          .send({ nim: '999', namaAnggota: 'X', jabatan: 'Anggota' })
      ).status,
    ).toBe(403);
  });

  it('GET /api/organization mengembalikan data organisasi dan saldo awal', async () => {
    const cookie = await loginAs('bendahara@kasmawa.test');
    const res = await request(app()).get('/api/organization').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      nama: 'HMTI',
      kode: 'HMTI',
      saldoAwal: 300000,
      saldoKas: 300000,
    });
  });

  it('TC-AGT-01: Bendahara menambah anggota; NIM duplikat 409; input kosong 400', async () => {
    const cookie = await loginAs('bendahara@kasmawa.test');
    const created = await request(app())
      .post('/api/members')
      .set('Cookie', cookie)
      .send({ nim: '10223099', namaAnggota: 'Revany', jabatan: 'Sekretaris' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      id: expect.any(Number),
      nim: '10223099',
      namaAnggota: 'Revany',
      jabatan: 'Sekretaris',
      aktif: true,
    });

    const dup = await request(app())
      .post('/api/members')
      .set('Cookie', cookie)
      .send({ nim: '10223099', namaAnggota: 'Duplikat', jabatan: 'Anggota' });
    expect(dup.status).toBe(409);
    expect(dup.body.error).toBe('CONFLICT');

    const invalid = await request(app())
      .post('/api/members')
      .set('Cookie', cookie)
      .send({ nim: '', namaAnggota: 'Tanpa NIM', jabatan: 'Anggota' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toBe('VALIDATION_ERROR');
  });

  it('TC-AGT-02: daftar anggota mendukung q, aktif, paginasi dan memotong pageSize ke 200', async () => {
    const cookie = await loginAs('ketua@kasmawa.test');
    const all = await request(app()).get('/api/members').set('Cookie', cookie);
    expect(all.status).toBe(200);
    expect(all.body.meta).toEqual({ page: 1, pageSize: 50, total: 3 });

    const byName = await request(app()).get('/api/members?q=siti').set('Cookie', cookie);
    expect(byName.body.data).toHaveLength(1);
    expect(byName.body.data[0].nim).toBe('10223002');

    const inactive = await request(app()).get('/api/members?aktif=false').set('Cookie', cookie);
    expect(inactive.body.data.map((m: { nim: string }) => m.nim)).toEqual(['10223003']);

    const paged = await request(app()).get('/api/members?page=2&pageSize=1').set('Cookie', cookie);
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.meta).toEqual({ page: 2, pageSize: 1, total: 3 });

    const capped = await request(app()).get('/api/members?pageSize=999').set('Cookie', cookie);
    expect(capped.body.meta.pageSize).toBe(200);
  });

  it('TC-AGT-03: ubah data & nonaktifkan anggota tanpa hapus permanen', async () => {
    const cookie = await loginAs('bendahara@kasmawa.test');
    const updated = await request(app())
      .patch('/api/members/1')
      .set('Cookie', cookie)
      .send({ jabatan: 'Bendahara', aktif: false });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      id: 1,
      nim: '10223001',
      jabatan: 'Bendahara',
      aktif: false,
    });
    expect(repo.anggota).toHaveLength(3);
    expect((await request(app()).delete('/api/members/1').set('Cookie', cookie)).status).toBe(404);

    const dup = await request(app())
      .patch('/api/members/1')
      .set('Cookie', cookie)
      .send({ nim: '10223002' });
    expect(dup.status).toBe(409);
    expect(
      (await request(app()).patch('/api/members/999').set('Cookie', cookie).send({ aktif: true }))
        .status,
    ).toBe(404);
    expect(
      (await request(app()).patch('/api/members/abc').set('Cookie', cookie).send({ aktif: true }))
        .status,
    ).toBe(400);
  });

  it('GET /api/accounts hanya untuk Bendahara dan tidak membocorkan passwordHash', async () => {
    expect((await request(app()).get('/api/accounts')).status).toBe(401);
    const ketua = await loginAs('ketua@kasmawa.test');
    expect((await request(app()).get('/api/accounts').set('Cookie', ketua)).status).toBe(403);

    const bendahara = await loginAs('bendahara@kasmawa.test');
    const res = await request(app()).get('/api/accounts').set('Cookie', bendahara);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { id: 1, email: 'bendahara@kasmawa.test', peran: 'BENDAHARA' },
      { id: 2, email: 'ketua@kasmawa.test', peran: 'KETUA' },
      { id: 3, email: 'anggota@kasmawa.test', peran: 'ANGGOTA' },
    ]);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });
});
