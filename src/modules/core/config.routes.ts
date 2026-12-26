import { Router } from 'express';
import { configToResponse } from '../../config/menus.js';
import type { ProductConfig } from '../../config/schema.js';

/** GET /api/config — publik, dipakai frontend sebelum login & health check. */
export function createConfigRouter(config: ProductConfig): Router {
  const router = Router();
  router.get('/config', (_req, res) => {
    res.status(200).json(configToResponse(config));
  });
  return router;
}
