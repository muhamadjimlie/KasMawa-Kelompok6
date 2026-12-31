import type { Router } from 'express';
import type { ProductConfig } from '../config/schema.js';
import type { Repositories } from '../db/repositories.js';
import type { BudgetPolicy } from '../services/budget-policy.js';
import { createDashboardModule } from './dashboard/index.js';
import { createMonthlyBudgetModule } from './monthly-budget/index.js';

/** Kontrak modul opsional (NFR-09); modul inti tidak mengimpor modul opsional. */
export interface FeatureModule {
  key: 'monthlyBudget' | 'dashboard' | 'export';
  routes: Router;
  menu: string[];
  migrations?: string[];
  /** Hanya modul Anggaran Bulanan: kebijakan yang disuntikkan ke layanan Pengeluaran. */
  budgetPolicy?: BudgetPolicy;
}

export type FeatureRegistry = Map<FeatureModule['key'], FeatureModule>;

/**
 * Mendaftarkan modul opsional yang aktif sesuai konfigurasi produk.
 * Fase 4: Dashboard (Kartu Ringkasan). Fase 5: Grafik (cashflow) dan Anggaran Bulanan.
 * Modul Ekspor ditambahkan pada Fase 6.
 */
export function buildFeatureRegistry(config: ProductConfig, repos: Repositories): FeatureRegistry {
  const modules: FeatureRegistry = new Map();
  if (config.features.dashboard.length > 0) {
    modules.set('dashboard', createDashboardModule(config, repos));
  }
  if (config.features.monthlyBudget) {
    modules.set('monthlyBudget', createMonthlyBudgetModule(config, repos));
  }
  return modules;
}
