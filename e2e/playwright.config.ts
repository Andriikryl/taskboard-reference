import { defineConfig } from '@playwright/test';

// Запуск против поднятого стека: docker compose up -d --build
export default defineConfig({
  testDir: '.',
  timeout: 15_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:8080', trace: 'retain-on-failure' },
});
