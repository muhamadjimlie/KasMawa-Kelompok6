import type { Peran } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      /** Diisi oleh verifikasi sesi pada Fase 2. */
      auth?: { akunId: bigint; peran: Peran };
    }
  }
}

export {};
