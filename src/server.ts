import { createApp } from './app.js';
import { loadConfig } from './config/loader.js';
import { createPrismaClient } from './db/client.js';
import { ensureOrganization } from './db/ensure-organization.js';
import { log } from './logging/logger.js';

async function main(): Promise<void> {
  // FR-CFG-01: konfigurasi divalidasi sebelum koneksi DB & sebelum port dibuka.
  const config = await loadConfig();
  const client = createPrismaClient();
  try {
    await ensureOrganization(config, client);
    const app = createApp(config);
    const port = Number(process.env.PORT ?? 3000);
    const server = app.listen(port, () => {
      log('info', 'KasMawa siap', { product: config.product, port });
    });

    const shutdown = (): void => {
      server.close(() => {
        void client.$disconnect().finally(() => process.exit(0));
      });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    await client.$disconnect();
    throw err;
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : 'Kesalahan startup tidak diketahui';
  log('fatal', message);
  console.error(`FATAL: ${message}`);
  process.exit(1);
});
