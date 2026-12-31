import type { Organisasi, PrismaClient } from '@prisma/client';
import type { ProductConfig } from '../config/schema.js';
import { createPrismaClient } from './client.js';

/** Menyinkronkan satu baris Organisasi dari konfigurasi produk aktif. */
export async function ensureOrganization(
  config: ProductConfig,
  client: PrismaClient = createPrismaClient(),
): Promise<Organisasi> {
  const existing = await client.organisasi.findFirst({ where: {} });
  if (existing) {
    if (existing.kode !== config.organization.code) {
      throw new Error(
        `Organisasi terdaftar dengan kode ${existing.kode}, tidak sama dengan konfigurasi ${config.organization.code}`,
      );
    }
    return client.organisasi.update({
      where: { id: existing.id },
      data: {
        nama: config.organization.name,
        saldoAwal: config.organization.openingBalance,
      },
    });
  }

  return client.organisasi.create({
    data: {
      nama: config.organization.name,
      kode: config.organization.code,
      saldoAwal: config.organization.openingBalance,
    },
  });
}
