import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.ts'],
    testTimeout: 15_000,
    coverage: {
      provider: 'v8',
      include: [
        'src/config/**',
        'src/middleware/**',
        'src/errors/**',
        'src/modules/**',
        'src/app.ts',
      ],
      exclude: ['src/**/__tests__/**'],
      thresholds: { lines: 70, functions: 70, branches: 70, statements: 70 },
    },
  },
});
