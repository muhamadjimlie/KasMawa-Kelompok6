import type { Router } from 'express';
import type { ProductConfig } from '../config/schema.js';

/** Kontrak modul opsional (NFR-09); modul inti tidak mengimpor modul opsional. */
export interface FeatureModule {
  key: 'monthlyBudget' | 'dashboard' | 'export';
  routes: Router;
  menu: string[];
  migrations?: string[];
}

export type FeatureRegistry = Map<FeatureModule['key'], FeatureModule>;

/** Fase 1 belum memiliki modul opsional terimplementasi (Fase 5–6). */
export function buildFeatureRegistry(_config: ProductConfig): FeatureRegistry {
  return new Map();
}
