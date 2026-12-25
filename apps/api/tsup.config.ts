import { defineConfig } from 'tsup'

export default defineConfig({
  // The check of a template's STL runs in a thread of its own (T7).
  entry: {
    server: 'src/server.ts',
    'mesh-worker': 'src/modules/artifacts/mesh-worker.ts',
  },
  format: ['esm'],
  target: 'node24',
  clean: true,
  noExternal: [
    '@promethee/contracts',
    '@promethee/database',
    '@promethee/i18n/locales',
  ],
  external: ['@prisma/adapter-better-sqlite3', '@prisma/client'],
})
