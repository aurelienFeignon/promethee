import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/server.ts'],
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
