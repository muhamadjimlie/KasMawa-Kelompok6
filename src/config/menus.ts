import type { DashboardOption, ExportOption, ProductConfig } from './schema.js';

export interface ConfigResponse {
  product: string;
  organization: { name: string; code: string };
  features: {
    monthlyBudget: boolean;
    dashboard: DashboardOption[];
    export: ExportOption[];
  };
  menus: string[];
  monthlyBudgetLimit: number | null;
}

export function buildMenus(config: ProductConfig): string[] {
  const menus: string[] = [];
  if (config.features.dashboard.length > 0) menus.push('DASHBOARD');
  menus.push('DATA_ANGGOTA', 'PEMASUKAN', 'PENGELUARAN', 'LAPORAN_KAS');
  if (config.features.monthlyBudget) menus.push('ANGGARAN_BULANAN');
  menus.push('PENGATURAN_AKUN');
  return menus;
}

export function configToResponse(config: ProductConfig): ConfigResponse {
  return {
    product: config.product,
    organization: { name: config.organization.name, code: config.organization.code },
    features: {
      monthlyBudget: config.features.monthlyBudget,
      dashboard: config.features.dashboard,
      export: config.features.export,
    },
    menus: buildMenus(config),
    monthlyBudgetLimit: config.features.monthlyBudget
      ? (config.monthlyBudget?.limit ?? null)
      : null,
  };
}
