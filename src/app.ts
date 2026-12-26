import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import type { ProductConfig } from './config/schema.js';
import { errorHandler, notFoundHandler } from './errors/error-handler.js';
import { originCheck } from './middleware/origin-check.js';
import { buildFeatureRegistry, type FeatureRegistry } from './modules/feature-module.js';
import { createConfigRouter } from './modules/core/config.routes.js';

export function createApp(
  config: ProductConfig,
  features: FeatureRegistry = buildFeatureRegistry(config),
): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(cookieParser());
  app.use(express.json({ limit: '64kb' }));
  app.use(originCheck());

  app.use('/api', createConfigRouter(config));
  for (const module of features.values()) app.use('/api', module.routes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
