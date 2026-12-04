import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const source = (path: string) => fileURLToPath(new URL(path, import.meta.url))

// Vitest runs the unit tests of the plain TypeScript code: `packages/*/tests` and
// `worker/tests`. A test imports the source of a package by its name. No test calls the
// network: a GitHub test uses a recorded answer and the `fetch` option (CLAUDE.md).
export default defineConfig({
  resolve: {
    alias: [{ find: /^@kiln\/([a-z-]+)$/, replacement: source('./packages/$1/src/index.ts') }],
  },
  test: {
    include: ['packages/*/tests/**/*.test.ts', 'worker/tests/**/*.test.ts'],
  },
})
