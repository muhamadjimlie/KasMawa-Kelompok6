import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../loader.js';
import { ConfigurationError } from '../validator.js';

const tempDirs: string[] = [];

function tempFile(content: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'kasmawa-config-'));
  tempDirs.push(dir);
  const path = join(dir, 'product.json');
  writeFileSync(path, content, 'utf8');
  return path;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('ConfigLoader', () => {
  it('membaca konfigurasi P1 dari path eksplisit', async () => {
    const config = await loadConfig('./config/products/p1-kas-hmti.json');
    expect(config.product).toBe('Kas HMTI');
    expect(config.organization.openingBalance).toBe(300000);
  });

  it('TC-CFG-01-07: berkas tidak ada menghasilkan pesan khusus', async () => {
    await expect(loadConfig('./config/tidak-ada.json')).rejects.toThrow(
      new ConfigurationError('File konfigurasi tidak dapat dibaca: ./config/tidak-ada.json'),
    );
  });

  it('TC-CFG-01-08: JSON rusak menghasilkan pesan khusus', async () => {
    const path = tempFile('{ "product": ');
    await expect(loadConfig(path)).rejects.toThrow(
      new ConfigurationError('File konfigurasi bukan JSON yang valid'),
    );
  });

  it('menerapkan aturan C1 pada berkas konfigurasi invalid', async () => {
    await expect(loadConfig('./config/fixtures/invalid-c1.json')).rejects.toThrow(
      new ConfigurationError('PDF membutuhkan Kartu Ringkasan (C1)'),
    );
  });

  it('menerapkan aturan C2 pada berkas konfigurasi invalid', async () => {
    await expect(loadConfig('./config/fixtures/invalid-c2.json')).rejects.toThrow(
      new ConfigurationError('Anggaran Bulanan membutuhkan Grafik (C2)'),
    );
  });
});
