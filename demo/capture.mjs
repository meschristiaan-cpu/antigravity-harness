// Drives the seeded app with Playwright to produce screenshots and a demo video.
// Usage: demo/capture.sh  (boots a throwaway SQLite database + server, then runs this)
import { chromium } from 'playwright';
import { mkdirSync, renameSync, rmSync } from 'node:fs';

const base = process.env.BASE_URL ?? 'http://127.0.0.1:8099';
const out = new URL('./', import.meta.url).pathname;
const shots = `${out}screenshots`;
rmSync(shots, { recursive: true, force: true });
mkdirSync(shots, { recursive: true });
rmSync(`${out}.video`, { recursive: true, force: true });

const browser = await chromium.launch();
const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: `${out}.video`, size: { width: 1440, height: 900 } },
});
const page = await context.newPage();
const pause = (ms = 1200) => page.waitForTimeout(ms);
const shot = async (name) => page.screenshot({ path: `${shots}/${name}.png` });

async function search(term) {
    const box = page.locator('input[type=search]').first();
    await box.fill(term);
    await pause(1500);
}

// 1. Login
await page.goto(`${base}/admin/login`);
await pause();
await shot('01-login');
await page.fill('input[type=email]', 'admin@example.com');
await page.fill('input[type=password]', 'password');
await pause(600);
await page.click('button[type=submit]');
await page.waitForURL(`${base}/admin`);
await pause();
await shot('02-dashboard');

// 2. Weekly roster
await page.getByRole('link', { name: 'Roster', exact: true }).first().click();
await page.waitForSelector('[data-testid=roster-shift]');
await pause(1800);
await shot('03-weekly-roster');

// 3. Shifts table
await page.getByRole('link', { name: 'Shifts' }).first().click();
await page.waitForSelector('table');
await pause(1500);
await shot('04-shifts');

// 4. Assign an open shift (success)
await search('Summit');
await page.locator('tr', { hasText: 'Summit Logistics Depot' }).first().getByText('Assign', { exact: true }).click();
await page.waitForSelector('.fi-modal .fi-select-input-btn');
await pause(600);
await page.locator('.fi-modal .fi-select-input-btn').click();
await pause(600);
await shot('05-assign-modal');
await page.getByRole('option', { name: 'Elena Garcia' }).click();
await pause(600);
await page.locator('.fi-modal').getByRole('button', { name: 'Submit' }).click();
await page.getByText('Cleaner assigned').waitFor();
await pause(500);
await shot('06-assigned-notification');
await pause(2500);

// 5. Rule violation: Dmitri already works Thursday 18:00–22:00
await search('Pinecrest');
await page.locator('tr', { hasText: 'Thu' }).filter({ hasText: 'Pinecrest' }).first().getByText('Assign', { exact: true }).click();
await page.waitForSelector('.fi-modal .fi-select-input-btn');
await pause(600);
await page.locator('.fi-modal .fi-select-input-btn').click();
await pause(500);
await page.getByRole('option', { name: 'Dmitri Petrov' }).click();
await pause(600);
await page.locator('.fi-modal').getByRole('button', { name: 'Submit' }).click();
await page.getByText('Cannot assign').waitFor();
await pause(500);
await shot('07-conflict-rejected');
await pause(2500);

// 6. Roster again, reflecting the new assignment
await page.getByRole('link', { name: 'Roster', exact: true }).first().click();
await page.waitForSelector('[data-testid=roster-shift]');
await pause(1800);
await shot('08-roster-after-assignment');
await page.getByRole('button', { name: 'Next' }).click();
await pause(1500);
await shot('09-roster-next-week');
await page.getByRole('button', { name: 'This week' }).click();
await pause(1000);

// 7. Cleaners, sites and the new-shift form
await page.getByRole('link', { name: 'Cleaners' }).first().click();
await page.waitForSelector('table');
await pause(1500);
await shot('10-cleaners');
await page.getByRole('link', { name: 'Sites' }).first().click();
await page.waitForSelector('table');
await pause(1500);
await shot('11-sites');
await page.goto(`${base}/admin/shifts/create`);
await pause(1500);
await shot('12-new-shift-form');
await pause(1000);

const video = page.video();
await context.close();
await browser.close();
renameSync(await video.path(), `${out}demo.webm`);
rmSync(`${out}.video`, { recursive: true, force: true });
console.log('Wrote demo/screenshots/*.png and demo/demo.webm');
