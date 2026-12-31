import type { ExpenseFilter, ExpenseRepository, Repositories } from '../db/repositories.js';
import { ApiError } from '../errors/api-error.js';
import type { BudgetPolicy } from './budget-policy.js';
import type { TxClient } from './transaction-service.js';
import {
  TX_OPTIONS,
  assertPositiveAmount,
  formatDateOnly,
  lockedSaldoKas,
  nextExpenseNumber,
  parseDateOnly,
} from './transaction-service.js';

export interface ExpenseDTO {
  id: number;
  nomorPengeluaran: string;
  tanggalPengeluaran: string;
  jumlahPengeluaran: number;
  keperluan: string;
  anggotaId: number;
  anggota: { id: number; namaAnggota: string };
}

export interface ExpenseInput {
  tanggalPengeluaran: string;
  jumlahPengeluaran: number;
  keperluan: string;
  anggotaId: number;
}

export type ExpenseUpdateInput = Partial<ExpenseInput>;

function toDTO(row: {
  id: bigint;
  nomorPengeluaran: string;
  tanggalPengeluaran: Date;
  jumlahPengeluaran: bigint;
  keperluan: string;
  anggotaId: bigint;
  anggota: { id: bigint; namaAnggota: string };
}): ExpenseDTO {
  return {
    id: Number(row.id),
    nomorPengeluaran: row.nomorPengeluaran,
    tanggalPengeluaran: formatDateOnly(row.tanggalPengeluaran),
    jumlahPengeluaran: Number(row.jumlahPengeluaran),
    keperluan: row.keperluan,
    anggotaId: Number(row.anggotaId),
    anggota: { id: Number(row.anggota.id), namaAnggota: row.anggota.namaAnggota },
  };
}

async function ensureMember(tx: TxClient, anggotaId: number): Promise<bigint> {
  const member = await tx.anggota.findUnique({ where: { id: BigInt(anggotaId) } });
  if (!member) throw new ApiError(404, 'NOT_FOUND', 'Anggota tidak ditemukan');
  return member.id;
}

export async function listExpenses(
  filter: ExpenseFilter,
  repo: ExpenseRepository,
): Promise<{ data: ExpenseDTO[]; meta: { page: number; pageSize: number; total: number } }> {
  const { data, total } = await repo.findMany(filter);
  return {
    data: data.map(toDTO),
    meta: { page: filter.page, pageSize: filter.pageSize, total },
  };
}

export async function createExpense(
  input: ExpenseInput,
  repos: Repositories,
  budgetPolicy?: BudgetPolicy,
): Promise<{ id: number; nomorPengeluaran: string; saldoKas: number }> {
  assertPositiveAmount(input.jumlahPengeluaran);
  if (!input.keperluan.trim()) throw new ApiError(400, 'VALIDATION_ERROR', 'Keperluan wajib diisi');
  const tanggal = parseDateOnly(input.tanggalPengeluaran, 'tanggalPengeluaran');
  return repos.client.$transaction(async (tx) => {
    const org = await tx.organisasi.findFirst({ where: {} });
    if (!org) throw new ApiError(404, 'NOT_FOUND', 'Organisasi tidak ditemukan');
    const saldoKas = await lockedSaldoKas(tx);
    const jumlah = BigInt(input.jumlahPengeluaran);
    if (jumlah > saldoKas) throw new ApiError(400, 'INSUFFICIENT_BALANCE', 'Saldo kas tidak cukup');
    if (budgetPolicy) await budgetPolicy.assertCanSpend(tx, { tanggal, jumlah });
    const anggotaId = await ensureMember(tx, input.anggotaId);
    const created = await tx.pengeluaran.create({
      data: {
        nomorPengeluaran: await nextExpenseNumber(tx),
        tanggalPengeluaran: tanggal,
        jumlahPengeluaran: jumlah,
        keperluan: input.keperluan.trim(),
        anggotaId,
        organisasiId: org.id,
      },
    });
    return {
      id: Number(created.id),
      nomorPengeluaran: created.nomorPengeluaran,
      saldoKas: Number(saldoKas - jumlah),
    };
  }, TX_OPTIONS);
}

export async function updateExpense(
  id: bigint,
  input: ExpenseUpdateInput,
  repos: Repositories,
  budgetPolicy?: BudgetPolicy,
): Promise<ExpenseDTO & { saldoKas: number }> {
  if (Object.keys(input).length === 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Minimal satu field harus diisi');
  }
  if (input.jumlahPengeluaran !== undefined) assertPositiveAmount(input.jumlahPengeluaran);
  if (input.keperluan !== undefined && !input.keperluan.trim()) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Keperluan wajib diisi');
  }

  return repos.client.$transaction(async (tx) => {
    const existing = await tx.pengeluaran.findUnique({
      where: { id },
      include: { anggota: { select: { id: true, namaAnggota: true } } },
    });
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Pengeluaran tidak ditemukan');

    const nextJumlah = BigInt(input.jumlahPengeluaran ?? Number(existing.jumlahPengeluaran));
    const nextTanggal = input.tanggalPengeluaran
      ? parseDateOnly(input.tanggalPengeluaran, 'tanggalPengeluaran')
      : existing.tanggalPengeluaran;
    const saldoKas = await lockedSaldoKas(tx);
    const saldoBaru = saldoKas + existing.jumlahPengeluaran - nextJumlah;
    if (saldoBaru < 0n) throw new ApiError(400, 'INSUFFICIENT_BALANCE', 'Saldo kas tidak cukup');
    if (budgetPolicy) {
      await budgetPolicy.assertCanSpend(tx, {
        tanggal: nextTanggal,
        jumlah: nextJumlah,
        excludeId: id,
      });
    }

    const anggotaId =
      input.anggotaId === undefined ? existing.anggotaId : await ensureMember(tx, input.anggotaId);

    const updated = await tx.pengeluaran.update({
      where: { id },
      data: {
        tanggalPengeluaran: nextTanggal,
        ...(input.jumlahPengeluaran !== undefined ? { jumlahPengeluaran: nextJumlah } : {}),
        ...(input.keperluan !== undefined ? { keperluan: input.keperluan.trim() } : {}),
        ...(input.anggotaId !== undefined ? { anggotaId } : {}),
      },
      include: { anggota: { select: { id: true, namaAnggota: true } } },
    });
    return { ...toDTO(updated), saldoKas: Number(saldoBaru) };
  }, TX_OPTIONS);
}

export async function deleteExpense(id: bigint, repos: Repositories): Promise<void> {
  await repos.client.$transaction(async (tx) => {
    const existing = await tx.pengeluaran.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Pengeluaran tidak ditemukan');
    await lockedSaldoKas(tx); // serialisasi dengan mutasi lain
    await tx.pengeluaran.delete({ where: { id } });
  }, TX_OPTIONS);
}
