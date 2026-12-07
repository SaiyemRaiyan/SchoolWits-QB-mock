import { defineConfig } from 'vitest/config';

// Vitest (not Jest) because this package is "type": "module" + NodeNext +
// strict TS — Vitest runs that natively, where Jest would need ts-jest plus
// ESM workarounds to reach the same place.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Pinned to this package, not the workspace root.
    root: import.meta.dirname,
  },
});
