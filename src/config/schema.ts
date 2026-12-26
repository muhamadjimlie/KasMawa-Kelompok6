import { z } from 'zod';

export const DashboardOptionSchema = z.enum(['SUMMARY_CARDS', 'CHARTS']);
export const ExportOptionSchema = z.enum(['CSV', 'PDF']);

/**
 * Skema kanonik konfigurasi produk (§5.4 dokumen arsitektur).
 * Batasan domain (pesan.error bahasa Indonesia) ditegakkan di validator.ts,
 * bukan di sini, agar pesan startup selalu sesuai FR-CFG-01/FR-CFG-03.
 */
export const ProductConfigSchema = z
  .object({
    product: z.string().trim().min(1),
    organization: z
      .object({
        name: z.string().transform((s) => s.trim()),
        code: z.string().transform((s) => s.trim()),
        openingBalance: z.number().int(),
      })
      .strict(),
    features: z
      .object({
        monthlyBudget: z.boolean().default(false),
        dashboard: z.array(DashboardOptionSchema).default([]),
        export: z.array(ExportOptionSchema).default([]),
      })
      .strict()
      .default({}),
    monthlyBudget: z
      .object({
        limit: z.number().int(),
      })
      .optional(),
  })
  .strict();

export type ProductConfig = z.infer<typeof ProductConfigSchema>;
export type DashboardOption = z.infer<typeof DashboardOptionSchema>;
export type ExportOption = z.infer<typeof ExportOptionSchema>;
