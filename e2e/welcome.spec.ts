import { expect, test } from '@playwright/test';

test.describe('Welcome page & health endpoints', () => {
    test('renders the Inertia React welcome page without console or page errors', async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (msg) => {
            if (msg.type() === 'error') {
                errors.push(msg.text());
            }
        });

        await page.goto('/');

        await expect(page).toHaveTitle(/Laravel/);
        await expect(page.getByRole('heading', { name: "Let's get started" })).toBeVisible();
        await expect(page.getByText(/Laravel Rust v0\.3\.0/)).toBeVisible();
        expect(errors).toEqual([]);
    });

    test('exposes /up health and /api/version endpoints', async ({ request }) => {
        const health = await request.get('/up');
        expect(health.status()).toBe(200);

        const version = await request.get('/api/version');
        expect(version.status()).toBe(200);
        expect(await version.json()).toEqual({ laravel: '0.3.0' });
    });
});
