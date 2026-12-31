import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import type { ProductConfig } from './config/schema.js';
import { createPrismaClient } from './db/client.js';
import { createRepositories, type Repositories } from './db/repositories.js';
import { errorHandler, notFoundHandler } from './errors/error-handler.js';
import { originCheck } from './middleware/origin-check.js';
import { buildFeatureRegistry, type FeatureRegistry } from './modules/feature-module.js';
import { createAuthRouter } from './modules/core/auth.routes.js';
import { createConfigRouter } from './modules/core/config.routes.js';
import { createExpensesRouter } from './modules/core/expenses.routes.js';
import { createIncomesRouter } from './modules/core/incomes.routes.js';
import { createMembersRouter } from './modules/core/members.routes.js';
import { createOrganizationRouter } from './modules/core/organization.routes.js';
import { createReportsRouter } from './modules/core/reports.routes.js';

export function createApp(
  config: ProductConfig,
  features?: FeatureRegistry,
  repos: Repositories = createRepositories(createPrismaClient()),
): Express {
  const featureModules = features ?? buildFeatureRegistry(config, repos);
  const budgetPolicy = featureModules.get('monthlyBudget')?.budgetPolicy;
  const app = express();
  app.disable('x-powered-by');
  app.use(cookieParser());
  app.use(express.json({ limit: '64kb' }));
  app.use(originCheck());

  app.use('/api', createConfigRouter(config));
  app.use('/api', createAuthRouter(config, repos));
  app.use('/api', createOrganizationRouter(repos));
  app.use('/api', createMembersRouter(config, repos));
  app.use('/api', createIncomesRouter(config, repos));
  app.use('/api', createExpensesRouter(config, repos, budgetPolicy));
  app.use('/api', createReportsRouter(config, repos));
  for (const module of featureModules.values()) app.use('/api', module.routes);

  // SPA (bila sudah dibangun ke dist/web): satu origin dengan API agar cookie sesi bekerja.
  const webDist = fileURLToPath(new URL('../dist/web', import.meta.url));
  if (existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get('*', (req, res, next) => {
      if (req.path === '/api' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(webDist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
