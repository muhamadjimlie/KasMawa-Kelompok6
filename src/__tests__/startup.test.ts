import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function runServer(configPath: string): Promise<{ code: number | null; output: string }> {
  const bin = join(
    process.cwd(),
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'tsx.cmd' : 'tsx',
  );
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ['src/server.ts'], {
      cwd: process.cwd(),
      shell: process.platform === 'win32',
      env: {
        ...process.env,
        KASMAWA_CONFIG_PATH: configPath,
        DATABASE_URL: '',
        PORT: '39999',
      },
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.stderr.on('data', (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
  });
}

describe('Gerbang startup FR-CFG-01 / FR-CFG-03', () => {
  it('TC-CFG-01-01: PDF tanpa Kartu Ringkasan berhenti dengan FATAL + exit 1', async () => {
    const { code, output } = await runServer('./config/fixtures/invalid-c1.json');
    expect(code).toBe(1);
    expect(output).toContain('FATAL: PDF membutuhkan Kartu Ringkasan (C1)');
  });

  it('TC-CFG-01-02: Anggaran Bulanan tanpa Grafik berhenti dengan FATAL + exit 1', async () => {
    const { code, output } = await runServer('./config/fixtures/invalid-c2.json');
    expect(code).toBe(1);
    expect(output).toContain('FATAL: Anggaran Bulanan membutuhkan Grafik (C2)');
  });
});
