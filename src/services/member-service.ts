import { Prisma, type Anggota } from '@prisma/client';
import type { MemberFilter, MemberRepository } from '../db/repositories.js';
import { ApiError } from '../errors/api-error.js';

export interface MemberDTO {
  id: number;
  nim: string;
  namaAnggota: string;
  jabatan: string;
  aktif: boolean;
}

export interface MemberCreateInput {
  nim: string;
  namaAnggota: string;
  jabatan: string;
  aktif: boolean;
}

export type MemberUpdateInput = Partial<MemberCreateInput>;

export function toMemberDTO(anggota: Anggota): MemberDTO {
  return {
    id: Number(anggota.id),
    nim: anggota.nim,
    namaAnggota: anggota.namaAnggota,
    jabatan: anggota.jabatan,
    aktif: anggota.aktif,
  };
}

export async function listMembers(
  filter: MemberFilter,
  repo: MemberRepository,
): Promise<{ data: MemberDTO[]; meta: { page: number; pageSize: number; total: number } }> {
  const { data, total } = await repo.findMany(filter);
  return {
    data: data.map(toMemberDTO),
    meta: { page: filter.page, pageSize: filter.pageSize, total },
  };
}

function isDuplicateNim(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

/** FR-AGT-01 / FR-AGT-02: NIM unik. */
export async function createMember(
  input: MemberCreateInput,
  organisasiId: bigint,
  repo: MemberRepository,
): Promise<MemberDTO> {
  if (await repo.findByNim(input.nim)) {
    throw new ApiError(409, 'CONFLICT', 'NIM sudah terdaftar');
  }
  try {
    const created = await repo.create({ ...input, organisasiId });
    return toMemberDTO(created);
  } catch (err) {
    if (isDuplicateNim(err)) throw new ApiError(409, 'CONFLICT', 'NIM sudah terdaftar');
    throw err;
  }
}

/** FR-AGT-01 / FR-AGT-03: ubah data & aktif/nonaktifkan (tanpa hapus permanen). */
export async function updateMember(
  id: bigint,
  input: MemberUpdateInput,
  repo: MemberRepository,
): Promise<MemberDTO> {
  const existing = await repo.findById(id);
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Anggota tidak ditemukan');
  }
  if (input.nim !== undefined && input.nim !== existing.nim && (await repo.findByNim(input.nim))) {
    throw new ApiError(409, 'CONFLICT', 'NIM sudah terdaftar');
  }
  try {
    const updated = await repo.update(id, input);
    return toMemberDTO(updated);
  } catch (err) {
    if (isDuplicateNim(err)) throw new ApiError(409, 'CONFLICT', 'NIM sudah terdaftar');
    throw err;
  }
}
