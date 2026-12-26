import type { RequestHandler } from 'express';
import type { ProductConfig } from '../config/schema.js';
import { ApiError } from '../errors/api-error.js';

export const CORE_FEATURES = ['Data Anggota', 'Pemasukan', 'Pengeluaran', 'Laporan Kas'] as const;

export function isFeatureActive(config: ProductConfig, feature: string): boolean {
  const { monthlyBudget, dashboard, export: exp } = config.features;
  if ((CORE_FEATURES as readonly string[]).includes(feature)) return true;
  switch (feature) {
    case 'monthlyBudget':
      return monthlyBudget;
    case 'SUMMARY_CARDS':
      return dashboard.includes('SUMMARY_CARDS');
    case 'CHARTS':
      return dashboard.includes('CHARTS');
    case 'CSV':
      return exp.includes('CSV');
    case 'PDF':
      return exp.includes('PDF');
    case 'dashboard':
      return dashboard.length > 0;
    case 'export':
      return exp.length > 0;
    default:
      return false;
  }
}

export function requireFeature(config: ProductConfig, feature: string): RequestHandler {
  return (_req, _res, next) => {
    if (!isFeatureActive(config, feature)) {
      next(new ApiError(404, 'NOT_FOUND', 'Fitur tidak tersedia pada produk ini'));
      return;
    }
    next();
  };
}
