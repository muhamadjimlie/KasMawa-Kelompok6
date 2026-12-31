import type { TxClient } from './transaction-service.js';

/**
 * Kontrak kebijakan anggaran yang disuntikkan ke layanan Pengeluaran saat fitur
 * Anggaran Bulanan aktif. Implementasi berada di modul opsional monthly-budget
 * sehingga modul inti tidak mengimpor modul opsional (NFR-09).
 */
export interface BudgetPolicy {
  assertCanSpend(
    tx: TxClient,
    input: { tanggal: Date; jumlah: bigint; excludeId?: bigint },
  ): Promise<void>;
}
