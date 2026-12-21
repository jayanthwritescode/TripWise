import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'e2e',
  use: { channel: 'chrome', baseURL: 'http://127.0.0.1:4261' },
  webServer: {
    command: 'vite preview --outDir .qa --host 127.0.0.1 --port 4261 --strictPort',
    url: 'http://127.0.0.1:4261',
    reuseExistingServer: false,
  },
})
