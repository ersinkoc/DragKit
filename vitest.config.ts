import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    environment: 'happy-dom',
    setupFiles: ['tests/setup.ts'],
    pool: 'vmThreads',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      exclude: [
        'src/**/*.test.ts',
        'src/**/*.test.tsx',
        'src/**/*.spec.ts',
        'src/**/*.spec.tsx',
        'src/**/index.ts',
        'src/types.ts',
        'src/adapters/svelte/types.ts',
        'src/adapters/vue/types.ts',
      ],
      // Enforced: `vitest run --coverage` fails below these.
      thresholds: {
        lines: 95,
        functions: 95,
        branches: 82,
        statements: 94,
      },
    },
  },
})
