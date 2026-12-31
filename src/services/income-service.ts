import { Prisma } from '@prisma/client';
import { ApiError } from '../errors/api-error.js';
import type { IncomeFilter, IncomeRepository, Repositories } from '../db/repositories.js';
import type { TxClient } from './transaction-service.js';
import {
  TX_OPTIONS,
  assertPositiveAmount,
  formatDateOnly,
  lockedSaldoKas,
  nextIncomeNumber,
  parseDateOnly,
} from './transaction-service.js';

export interface IncomeDTO {
  id: number;
  nomorPemasukan: string;
  tanggalPemasukan: string;
  jumlahPemasukan: number;
  sumber: 'IURAN' | 'SPONSOR' | 'DANUS' | 'LAINNYA';
  keterangan: string | null;
  anggotaId: number | null;
  anggota: { id: number; namaAnggota: string } | null;
}

export interface IncomeInput {
  tanggalPemasukan: string;
  jumlahPemasukan: number;
  sumber: 'IURAN' | 'SPONSOR' | 'DANUS' | 'LAINNYA';
  keterangan?: string | null;
  anggotaId?: number | null;
}

export type IncomeUpdateInput = Partial<IncomeInput>;

function toDTO(row: {
  id: bigint;
  nomorPemasukan: string;
  tanggalPemasukan: Date;
  jumlahPemasukan: bigint;
  sumber: IncomeDTO['sumber'];
  keterangan: string | null;
  anggotaId: bigint | null;
  anggota: { id: bigint; namaAnggota: string } | null;
}): IncomeDTO {
  return {
    id: Number(row.id),
    nomorPemasukan: row.nomorPemasukan,
    tanggalPemasukan: formatDateOnly(row.tanggalPemasukan),
    jumlahPemasukan: Number(row.jumlahPemasukan),
    sumber: row.sumber,
    keterangan: row.keterangan,
    anggotaId: row.anggotaId === null ? null : Number(row.anggotaId),
    anggota: row.anggota
      ? { id: Number(row.anggota.id), namaAnggota: row.anggota.namaAnggota }
      : null,
  };
}

async function ensureMember(tx: TxClient, anggotaId: number): Promise<bigint> {
  const member = await tx.anggota.findUnique({ where: { id: BigInt(anggotaId) } });
  if (!member) throw new ApiError(404, 'NOT_FOUND', 'Anggota tidak ditemukan');
  return member.id;
}

function validateInput(input: IncomeInput): void {
  assertPositiveAmount(input.jumlahPemasukan);
  if (input.sumber === 'IURAN' && input.anggotaId == null) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Anggota wajib diisi untuk sumber IURAN');
  }
}

export async function listIncomes(
  filter: IncomeFilter,
  repo: IncomeRepository,
): Promise<{ data: IncomeDTO[]; meta: { page: number; pageSize: number; total: number } }> {
  const { data, total } = await repo.findMany(filter);
  return {
    data: data.map(toDTO),
    meta: { page: filter.page, pageSize: filter.pageSize, total },
  };
}

export async function createIncome(
  input: IncomeInput,
  repos: Repositories,
): Promise<{ id: number; nomorPemasukan: string; saldoKas: number }> {
  validateInput(input);
  const tanggal = parseDateOnly(input.tanggalPemasukan, 'tanggalPemasukan');
  return repos.client.$transaction(async (tx) => {
    const org = await tx.organisasi.findFirst({ where: {} });
    if (!org) throw new ApiError(404, 'NOT_FOUND', 'Organisasi tidak ditemukan');
    const saldoKas = await lockedSaldoKas(tx);
    const anggotaId = input.anggotaId == null ? null : await ensureMember(tx, input.anggotaId);
    const created = await tx.pemasukan.create({
      data: {
        nomorPemasukan: await nextIncomeNumber(tx),
        tanggalPemasukan: tanggal,
        jumlahPemasukan: BigInt(input.jumlahPemasukan),
        sumber: input.sumber,
        keterangan: input.keterangan?.trim() || null,
        anggotaId,
        organisasiId: org.id,
      },
    });
    return {
      id: Number(created.id),
      nomorPemasukan: created.nomorPemasukan,
      saldoKas: Number(saldoKas + created.jumlahPemasukan),
    };
  }, TX_OPTIONS);
}

export async function updateIncome(
  id: bigint,
  input: IncomeUpdateInput,
  repos: Repositories,
): Promise<IncomeDTO & { saldoKas: number }> {
  if (Object.keys(input).length === 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Minimal satu field harus diisi');
  }
  if (input.jumlahPemasukan !== undefined) assertPositiveAmount(input.jumlahPemasukan);

  return repos.client.$transaction(async (tx) => {
    const existing = await tx.pemasukan.findUnique({
      where: { id },
      include: { anggota: { select: { id: true, namaAnggota: true } } },
    });
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Pemasukan tidak ditemukan');

    const nextSumber = input.sumber ?? existing.sumber;
    const nextAnggotaId =
      input.anggotaId === undefined
        ? existing.anggotaId
        : input.anggotaId === null
          ? null
          : await ensureMember(tx, input.anggotaId);
    if (nextSumber === 'IURAN' && nextAnggotaId == null) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Anggota wajib diisi untuk sumber IURAN');
    }

    const nextJumlah = BigInt(input.jumlahPemasukan ?? Number(existing.jumlahPemasukan));
    const saldoKas = await lockedSaldoKas(tx);
    const saldoBaru = saldoKas - existing.jumlahPemasukan + nextJumlah;
    if (saldoBaru < 0n) {
      throw new ApiError(400, 'INSUFFICIENT_BALANCE', 'Saldo kas tidak cukup');
    }

    const updated = await tx.pemasukan.update({
      where: { id },
      data: {
        ...(input.tanggalPemasukan
          ? { tanggalPemasukan: parseDateOnly(input.tanggalPemasukan, 'tanggalPemasukan') }
          : {}),
        ...(input.jumlahPemasukan !== undefined ? { jumlahPemasukan: nextJumlah } : {}),
        ...(input.sumber ? { sumber: input.sumber } : {}),
        ...(input.keterangan !== undefined ? { keterangan: input.keterangan?.trim() || null } : {}),
        ...(input.anggotaId !== undefined ? { anggotaId: nextAnggotaId } : {}),
      },
      include: { anggota: { select: { id: true, namaAnggota: true } } },
    });
    return { ...toDTO(updated), saldoKas: Number(saldoBaru) };
  }, TX_OPTIONS);
}

export async function deleteIncome(id: bigint, repos: Repositories): Promise<void> {
  await repos.client.$transaction(async (tx) => {
    const existing = await tx.pemasukan.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Pemasukan tidak ditemukan');
    const saldoKas = await lockedSaldoKas(tx);
    const saldoBaru = saldoKas - existing.jumlahPemasukan;
    if (saldoBaru < 0n) {
      throw new ApiError(400, 'INSUFFICIENT_BALANCE', 'Saldo kas tidak cukup');
    }
    await tx.pemasukan.delete({ where: { id } });
  }, TX_OPTIONS);
}

export function isPrismaNotFound(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025';
}
