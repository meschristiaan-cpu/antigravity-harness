import { randomBytes } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 8123);
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${PORT}`;
const EPHEMERAL_APP_KEY = process.env.APP_KEY || `base64:${randomBytes(32).toString('base64')}`;

export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    retries: process.env.CI ? 1 : 0,
    reporter: 'list',
    use: {
        baseURL: BASE_URL,
        trace: 'on-first-retry',
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
    ],
    webServer: {
        command: 'cargo run --quiet -- migrate && cargo run --quiet',
        url: `${BASE_URL}/up`,
        reuseExistingServer: false,
        timeout: 120_000,
        env: {
            ...process.env,
            APP_ENV: 'testing',
            APP_DEBUG: 'false',
            APP_KEY: EPHEMERAL_APP_KEY,
            APP_URL: BASE_URL,
            DB_CONNECTION: 'sqlite',
            DATABASE_URL: 'sqlite://storage/app/playwright.sqlite?mode=rwc',
            SESSION_DRIVER: 'memory',
            CACHE_STORE: 'memory',
            QUEUE_CONNECTION: 'sync',
            INERTIA_SSR: 'false',
            OTEL_SDK_DISABLED: 'true',
            SERVER_HOST: '127.0.0.1',
            SERVER_PORT: String(PORT),
        },
    },
});
