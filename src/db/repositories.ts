import type {
  Akun,
  Anggota,
  Organisasi,
  Pemasukan,
  Pengeluaran,
  Peran,
  Prisma,
  PrismaClient,
  Sesi,
  SumberPemasukan,
} from '@prisma/client';

export interface AuthRepository {
  findOrganisasi(): Promise<Organisasi | null>;
  findAkunByEmail(email: string): Promise<Akun | null>;
  findAkunById(id: bigint): Promise<Akun | null>;
  listAkun(): Promise<Akun[]>;
  findSesiById(id: string): Promise<Sesi | null>;
  createSesi(data: { id: string; akunId: bigint; expiresAt: Date }): Promise<void>;
  deleteSesiById(id: string): Promise<void>;
  deleteSesiByAkunId(akunId: bigint): Promise<void>;
  deleteExpiredSesi(now: Date): Promise<void>;
  updatePassword(akunId: bigint, passwordHash: string): Promise<void>;
  createAkun(data: {
    email: string;
    passwordHash: string;
    peran: Peran;
    organisasiId: bigint;
  }): Promise<Akun>;
}

export interface MemberFilter {
  q?: string;
  aktif?: boolean;
  page: number;
  pageSize: number;
}

export interface MemberRepository {
  findMany(filter: MemberFilter): Promise<{ data: Anggota[]; total: number }>;
  findById(id: bigint): Promise<Anggota | null>;
  findByNim(nim: string): Promise<Anggota | null>;
  create(data: {
    nim: string;
    namaAnggota: string;
    jabatan: string;
    aktif: boolean;
    organisasiId: bigint;
  }): Promise<Anggota>;
  update(
    id: bigint,
    data: { nim?: string; namaAnggota?: string; jabatan?: string; aktif?: boolean },
  ): Promise<Anggota>;
}

export interface IncomeFilter {
  month?: string;
  sumber?: SumberPemasukan;
  anggotaId?: bigint;
  q?: string;
  page: number;
  pageSize: number;
}

export type IncomeWithMember = Pemasukan & { anggota: Pick<Anggota, 'id' | 'namaAnggota'> | null };

export interface IncomeRepository {
  findMany(filter: IncomeFilter): Promise<{ data: IncomeWithMember[]; total: number }>;
  findById(id: bigint): Promise<IncomeWithMember | null>;
}

export interface ExpenseFilter {
  month?: string;
  anggotaId?: bigint;
  q?: string;
  page: number;
  pageSize: number;
}

export type ExpenseWithMember = Pengeluaran & { anggota: Pick<Anggota, 'id' | 'namaAnggota'> };

export interface ExpenseRepository {
  findMany(filter: ExpenseFilter): Promise<{ data: ExpenseWithMember[]; total: number }>;
  findById(id: bigint): Promise<ExpenseWithMember | null>;
}

export interface Repositories {
  auth: AuthRepository;
  members: MemberRepository;
  incomes: IncomeRepository;
  expenses: ExpenseRepository;
  client: PrismaClient;
}

function monthRange(month: string): { gte: Date; lt: Date } {
  const parts = month.split('-').map(Number);
  const y = parts[0];
  const m = parts[1];
  if (y === undefined || m === undefined) {
    return { gte: new Date(0), lt: new Date(0) };
  }
  return {
    gte: new Date(Date.UTC(y, m - 1, 1)),
    lt: new Date(Date.UTC(y, m, 1)),
  };
}

export function createRepositories(client: PrismaClient): Repositories {
  return {
    client,
    auth: {
      findOrganisasi: () => client.organisasi.findFirst({ where: {} }),
      findAkunByEmail: (email) => client.akun.findUnique({ where: { email } }),
      findAkunById: (id) => client.akun.findUnique({ where: { id } }),
      listAkun: () => client.akun.findMany({ orderBy: { id: 'asc' } }),
      findSesiById: (id) => client.sesi.findUnique({ where: { id } }),
      createSesi: (data) => client.sesi.create({ data }).then(() => undefined),
      deleteSesiById: (id) => client.sesi.delete({ where: { id } }).then(() => undefined),
      deleteSesiByAkunId: (akunId) =>
        client.sesi.deleteMany({ where: { akunId } }).then(() => undefined),
      deleteExpiredSesi: (now) =>
        client.sesi.deleteMany({ where: { expiresAt: { lte: now } } }).then(() => undefined),
      updatePassword: (akunId, passwordHash) =>
        client.akun.update({ where: { id: akunId }, data: { passwordHash } }).then(() => undefined),
      createAkun: (data) => client.akun.create({ data }),
    },
    members: {
      findMany: async ({ q, aktif, page, pageSize }) => {
        const where = {
          ...(aktif === undefined ? {} : { aktif }),
          ...(q
            ? {
                OR: [
                  { nim: { contains: q, mode: 'insensitive' as const } },
                  { namaAnggota: { contains: q, mode: 'insensitive' as const } },
                ],
              }
            : {}),
        };
        const [data, total] = await Promise.all([
          client.anggota.findMany({
            where,
            orderBy: { id: 'asc' },
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          client.anggota.count({ where }),
        ]);
        return { data, total };
      },
      findById: (id) => client.anggota.findUnique({ where: { id } }),
      findByNim: (nim) => client.anggota.findUnique({ where: { nim } }),
      create: (data) => client.anggota.create({ data }),
      update: (id, data) => client.anggota.update({ where: { id }, data }),
    },
    incomes: {
      findMany: async ({ month, sumber, anggotaId, q, page, pageSize }) => {
        const where: Prisma.PemasukanWhereInput = {
          ...(month ? { tanggalPemasukan: monthRange(month) } : {}),
          ...(sumber ? { sumber } : {}),
          ...(anggotaId ? { anggotaId } : {}),
          ...(q ? { keterangan: { contains: q, mode: 'insensitive' } } : {}),
        };
        const [data, total] = await Promise.all([
          client.pemasukan.findMany({
            where,
            include: { anggota: { select: { id: true, namaAnggota: true } } },
            orderBy: [{ tanggalPemasukan: 'desc' }, { id: 'desc' }],
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          client.pemasukan.count({ where }),
        ]);
        return { data, total };
      },
      findById: (id) =>
        client.pemasukan.findUnique({
          where: { id },
          include: { anggota: { select: { id: true, namaAnggota: true } } },
        }),
    },
    expenses: {
      findMany: async ({ month, anggotaId, q, page, pageSize }) => {
        const where: Prisma.PengeluaranWhereInput = {
          ...(month ? { tanggalPengeluaran: monthRange(month) } : {}),
          ...(anggotaId ? { anggotaId } : {}),
          ...(q ? { keperluan: { contains: q, mode: 'insensitive' } } : {}),
        };
        const [data, total] = await Promise.all([
          client.pengeluaran.findMany({
            where,
            include: { anggota: { select: { id: true, namaAnggota: true } } },
            orderBy: [{ tanggalPengeluaran: 'desc' }, { id: 'desc' }],
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          client.pengeluaran.count({ where }),
        ]);
        return { data, total };
      },
      findById: (id) =>
        client.pengeluaran.findUnique({
          where: { id },
          include: { anggota: { select: { id: true, namaAnggota: true } } },
        }),
    },
  };
}
