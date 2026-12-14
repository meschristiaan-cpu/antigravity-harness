import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

function uniqueTag(prefix: string): string {
    return `${prefix}-${Date.now()}-${randomBytes(4).toString('hex')}`;
}

function trackPageErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    return errors;
}

interface SeedTenantInput {
    tenantName: string;
    companyName: string;
    adminName: string;
    adminEmail: string;
    password: string;
}

async function registerTenantAndCompany(page: Page, input: SeedTenantInput): Promise<void> {
    await page.goto('/register');
    await page.getByLabel('Organisatienaam').fill(input.tenantName);
    await page.getByLabel('Tijdzone (IANA)').fill('Europe/Amsterdam');
    await page.getByLabel('Bedrijfsnaam').fill(input.companyName);
    await page.getByLabel('KvK-nummer').fill('12345678');
    await page.getByLabel('BTW-id').fill('NL123456789B01');
    await page.getByLabel('IBAN').fill('NL91ABNA0417164300');
    await page.getByLabel('Standaard betalingstermijn (dagen)').fill('14');
    await page.getByLabel('Volledige naam').fill(input.adminName);
    await page.getByLabel('E-mailadres').fill(input.adminEmail);
    await page.getByLabel('Wachtwoord', { exact: true }).fill(input.password);
    await page.getByLabel('Wachtwoord bevestigen').fill(input.password);

    await page.getByRole('button', { name: 'Organisatie aanmaken' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
}

test.describe('GOAL-001 Multi-tenant identity, companies & RBAC', () => {
    test('validates Dutch KvK/BTW-id inline on /register, creates tenant + company + admin, and renders /dashboard', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        const errors = trackPageErrors(page);

        const tag = uniqueTag('signup');
        const tenantName = `Helder Groep ${tag}`;
        const companyName = `Helder Noord B.V. ${tag}`;
        const adminEmail = `${tag}@kantoorschoon.nl`;

        await page.goto('/register');
        await expect(page.getByRole('heading', { name: 'Organisatie registreren' })).toBeVisible();

        // Fill valid details except invalid KvK and BTW-id.
        await page.getByLabel('Organisatienaam').fill(tenantName);
        await page.getByLabel('Tijdzone (IANA)').fill('Europe/Amsterdam');
        await page.getByLabel('Bedrijfsnaam').fill(companyName);
        await page.getByLabel('KvK-nummer').fill('1234');
        await page.getByLabel('BTW-id').fill('DE123456789B01');
        await page.getByLabel('IBAN').fill('NL91ABNA0417164300');
        await page.getByLabel('Standaard betalingstermijn (dagen)').fill('14');
        await page.getByLabel('Volledige naam').fill('Sanne de Vries');
        await page.getByLabel('E-mailadres').fill(adminEmail);
        await page.getByLabel('Wachtwoord', { exact: true }).fill('SterkWachtwoord123!');
        await page.getByLabel('Wachtwoord bevestigen').fill('SterkWachtwoord123!');

        // Submit with invalid KvK -> stays on /register and shows inline Dutch KvK error.
        await page.getByRole('button', { name: 'Organisatie aanmaken' }).click();
        await expect(page).toHaveURL(/\/register$/);
        await expect(page.locator('#kvk_number-error')).toContainText(/8 cijfers/i);

        // Fix KvK while keeping invalid BTW-id -> stays on /register and shows inline Dutch BTW-id error.
        await page.getByLabel('KvK-nummer').fill('12345678');
        await page.getByRole('button', { name: 'Organisatie aanmaken' }).click();
        await expect(page).toHaveURL(/\/register$/);
        await expect(page.locator('#btw_id-error')).toContainText(/NL123456789B01/i);

        // Fix BTW-id and submit -> redirects to /dashboard with expected tenant, timezone, role, and nav links.
        await page.getByLabel('BTW-id').fill('NL123456789B01');
        await page.getByRole('button', { name: 'Organisatie aanmaken' }).click();

        await expect(page).toHaveURL(/\/dashboard$/);
        await expect(page.getByRole('heading', { name: 'Overzicht' })).toBeVisible();
        await expect(page.locator('main')).toContainText(tenantName);
        await expect(page.locator('main')).toContainText('Europe/Amsterdam');
        await expect(page.locator('main')).toContainText('Beheerder');

        const mainNav = page.getByRole('navigation', { name: 'Hoofdnavigatie' });
        await expect(mainNav.getByRole('link', { name: 'Bedrijven' })).toBeVisible();
        await expect(mainNav.getByRole('link', { name: 'Teambeheer' })).toBeVisible();

        expect(errors).toEqual([]);
    });

    test('manages multi-entity companies and enforces the last-active-company guard via /companies', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        const errors = trackPageErrors(page);

        const tag = uniqueTag('companies');
        const firstCompany = `Eerste Entiteit B.V. ${tag}`;
        const secondCompany = `Tweede Entiteit B.V. ${tag}`;

        await registerTenantAndCompany(page, {
            tenantName: `Multi-Entiteit Groep ${tag}`,
            companyName: firstCompany,
            adminName: 'Mila Beheerder',
            adminEmail: `${tag}@kantoorschoon.nl`,
            password: 'SterkWachtwoord123!',
        });

        // Navigate via Inertia <Link> in main navigation to /companies.
        await page.getByRole('navigation', { name: 'Hoofdnavigatie' }).getByRole('link', { name: 'Bedrijven' }).click();
        await expect(page).toHaveURL(/\/companies$/);
        await expect(page.getByRole('heading', { name: 'Bedrijven', exact: true })).toBeVisible();

        // Attempt to archive the sole active company using the two-step confirm button.
        const firstRow = page.locator('ul > li', { hasText: firstCompany });
        await expect(firstRow).toBeVisible();
        await firstRow.getByRole('button', { name: 'Archiveren' }).click();
        await firstRow.getByRole('button', { name: 'Bevestig archiveren' }).click();

        await expect(page.getByRole('alert')).toContainText(/bedrijf/i);
        await expect(firstRow.getByText('Actief', { exact: true }).filter({ visible: true })).toBeVisible();

        // Create a second legal-entity company.
        await page.getByLabel('Bedrijfsnaam').fill(secondCompany);
        await page.getByLabel('KvK-nummer').fill('87654321');
        await page.getByLabel('BTW-id').fill('NL987654321B01');
        await page.getByLabel('IBAN').fill('NL91ABNA0417164300');
        await page.getByLabel('Betalingstermijn (dagen)').fill('30');
        await page.getByRole('button', { name: 'Bedrijf toevoegen' }).click();

        const secondRow = page.locator('ul > li', { hasText: secondCompany });
        await expect(secondRow).toBeVisible();
        await expect(secondRow.getByText('Actief', { exact: true }).filter({ visible: true })).toBeVisible();

        // Archive the second company -> badge changes to Gearchiveerd while the first remains Actief.
        await secondRow.getByRole('button', { name: 'Archiveren' }).click();
        await secondRow.getByRole('button', { name: 'Bevestig archiveren' }).click();

        await expect(secondRow.getByText('Gearchiveerd', { exact: true }).filter({ visible: true })).toBeVisible();
        await expect(firstRow.getByText('Actief', { exact: true }).filter({ visible: true })).toBeVisible();

        expect(errors).toEqual([]);
    });

    test('provisions team roles, enforces last-admin guard, revokes deactivated planner, and renders phone-first cleaner view (390x844)', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        const errors = trackPageErrors(page);

        const tag = uniqueTag('team');
        const adminName = 'Jeroen Beheerder';
        const adminEmail = `${tag}-admin@kantoorschoon.nl`;
        const plannerName = 'Bram Planner';
        const plannerEmail = `${tag}-planner@kantoorschoon.nl`;
        const cleanerName = 'Nadia Schoonmaker';
        const cleanerEmail = `${tag}-cleaner@kantoorschoon.nl`;
        const password = 'SterkWachtwoord123!';

        await registerTenantAndCompany(page, {
            tenantName: `Team Groep ${tag}`,
            companyName: `Team Bedrijf B.V. ${tag}`,
            adminName,
            adminEmail,
            password,
        });

        // Navigate to /team via Inertia <Link>.
        await page
            .getByRole('navigation', { name: 'Hoofdnavigatie' })
            .getByRole('link', { name: 'Teambeheer' })
            .click();
        await expect(page).toHaveURL(/\/team$/);
        await expect(page.getByRole('heading', { name: 'Teambeheer', exact: true })).toBeVisible();

        // Attempt self-deactivation as sole TenantAdmin -> Dutch error containing "beheerder".
        const adminRow = page.locator('ul > li', { hasText: adminEmail });
        await expect(adminRow).toBeVisible();
        await adminRow.getByRole('button', { name: 'Deactiveren' }).click();
        await adminRow.getByRole('button', { name: 'Bevestig deactiveren' }).click();

        await expect(page.getByRole('alert')).toContainText(/beheerder/i);
        await expect(adminRow.getByText('Actief', { exact: true }).filter({ visible: true })).toBeVisible();

        // Create a Planner.
        await page.getByLabel('Naam').fill(plannerName);
        await page.getByLabel('E-mailadres').fill(plannerEmail);
        await page.getByLabel('Rol').selectOption('planner');
        await page.getByLabel('Wachtwoord').fill(password);
        await page.getByRole('button', { name: 'Teamlid toevoegen' }).click();

        const plannerRow = page.locator('ul > li', { hasText: plannerEmail });
        await expect(plannerRow).toBeVisible();
        await expect(plannerRow.getByText('Actief', { exact: true }).filter({ visible: true })).toBeVisible();

        // Create a Cleaner.
        await page.getByLabel('Naam').fill(cleanerName);
        await page.getByLabel('E-mailadres').fill(cleanerEmail);
        await page.getByLabel('Rol').selectOption('cleaner');
        await page.getByLabel('Wachtwoord').fill(password);
        await page.getByRole('button', { name: 'Teamlid toevoegen' }).click();

        const cleanerRow = page.locator('ul > li', { hasText: cleanerEmail });
        await expect(cleanerRow).toBeVisible();
        await expect(cleanerRow.getByText('Actief', { exact: true }).filter({ visible: true })).toBeVisible();

        // Deactivate the Planner -> badge changes to Gedeactiveerd.
        await plannerRow.getByRole('button', { name: 'Deactiveren' }).click();
        await plannerRow.getByRole('button', { name: 'Bevestig deactiveren' }).click();
        await expect(plannerRow.getByText('Gedeactiveerd', { exact: true }).filter({ visible: true })).toBeVisible();

        // Log out -> redirects to /login.
        await page.getByRole('button', { name: 'Uitloggen' }).click();
        await expect(page).toHaveURL(/\/login$/);

        // Verify deactivated Planner is blocked at /login.
        await page.getByLabel('E-mailadres').fill(plannerEmail);
        await page.getByLabel('Wachtwoord').fill(password);
        await page.getByRole('button', { name: 'Inloggen' }).click();
        await expect(page).toHaveURL(/\/login$/);
        await expect(page.locator('#email-error')).toContainText(/gedeactiveerd/i);

        // Switch to phone-first viewport (390x844) and log in as Schoonmaker.
        await page.setViewportSize({ width: 390, height: 844 });
        await page.getByLabel('E-mailadres').fill(cleanerEmail);
        await page.getByLabel('Wachtwoord').fill(password);
        await page.getByRole('button', { name: 'Inloggen' }).click();

        await expect(page).toHaveURL(/\/dashboard$/);
        await expect(page.getByRole('heading', { name: 'Mijn bezoeken' })).toBeVisible();

        const mainNav = page.getByRole('navigation', { name: 'Hoofdnavigatie' });
        await expect(mainNav.getByRole('link', { name: 'Bedrijven' })).toHaveCount(0);
        await expect(mainNav.getByRole('link', { name: 'Teambeheer' })).toHaveCount(0);

        const hasNoHorizontalOverflow = await page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        );
        expect(hasNoHorizontalOverflow).toBe(true);
        expect(errors).toEqual([]);
    });
});
