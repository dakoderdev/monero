const { defineConfig, devices } = require('@playwright/test');

const port = 4173;

module.exports = defineConfig({
  testDir: 'tests/navegador',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}/`,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'teléfono', use: { ...devices['Pixel 7'] } },
    { name: 'computadora', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'node scripts/servir.mjs',
    url: `http://127.0.0.1:${port}/`,
    env: { PORT: String(port) },
    reuseExistingServer: !process.env.CI,
  },
});
