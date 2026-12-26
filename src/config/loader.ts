import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ProductConfig } from './schema.js';
import { ConfigurationError, validateFeatureModel } from './validator.js';

export const DEFAULT_CONFIG_PATH = './config/product.json';

export async function loadConfig(
  path: string = process.env.KASMAWA_CONFIG_PATH ?? DEFAULT_CONFIG_PATH,
): Promise<ProductConfig> {
  let content: string;
  try {
    content = await readFile(resolve(path), 'utf8');
  } catch {
    throw new ConfigurationError(`File konfigurasi tidak dapat dibaca: ${path}`);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    throw new ConfigurationError('File konfigurasi bukan JSON yang valid');
  }

  return validateFeatureModel(raw);
}

// CLI: npm run validate:config
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadConfig()
    .then((config) => {
      console.log(`Konfigurasi valid: ${config.product}`);
    })
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Kesalahan konfigurasi tidak diketahui';
      console.error(`FATAL: ${message}`);
      process.exit(1);
    });
}
