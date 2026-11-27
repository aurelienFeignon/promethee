import { defineConfig, devices } from '@playwright/test'

const apiPort = 13001
const webPort = 15173

export default defineConfig({
  testDir: './tests/e2e',
  use: { ...devices['Desktop Chrome'], baseURL: `http://127.0.0.1:${webPort}` },
  webServer: [
    {
      command: 'node tests/e2e/start-api.mjs',
      env: {
        API_PORT: String(apiPort),
        LOG_LEVEL: 'silent',
        AUTH_ORIGINS: `http://127.0.0.1:${webPort}`,
      },
      url: `http://127.0.0.1:${apiPort}/health/ready`,
    },
    {
      command: `pnpm --filter @promethee/web build && pnpm --filter @promethee/web exec vite preview --host 127.0.0.1 --strictPort --port ${webPort}`,
      env: { API_PROXY_TARGET: `http://127.0.0.1:${apiPort}` },
      url: `http://127.0.0.1:${webPort}`,
    },
  ],
})
