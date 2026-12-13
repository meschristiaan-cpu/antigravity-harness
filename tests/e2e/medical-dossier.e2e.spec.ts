import { existsSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { createApp, type AppInstance } from '../../src/server/app';
import { seedDemoClinicData, type SeededClinicData } from '../../src/server/seed';

test.describe('AegisMD Clinical Medical Dossier — End-to-End Flows', () => {
  test.describe.configure({ mode: 'serial' });
  let instance: AppInstance;
  let server: Server;
  let seeded: SeededClinicData;
  let baseUrl: string;
  let pageErrors: Error[] = [];

  test.beforeAll(async () => {
    const distIndexPath = resolve(process.cwd(), 'dist', 'index.html');
    expect(
      existsSync(distIndexPath),
      'dist/index.html must exist before running Playwright E2E tests (run `npm run build` first)',
    ).toBe(true);

    instance = createApp({
      dbPath: ':memory:',
      cookieSecret: 'playwright-e2e-session-secret-32bytes!',
      secureCookie: false,
      serveStatic: true,
      logSink: () => {},
    });

    seeded = await seedDemoClinicData(
      instance.repos,
      instance.services.auth,
      instance.services.dossier,
    );

    await new Promise<void>((resolveListen, rejectListen) => {
      server = instance.app.listen(0, '127.0.0.1', () => resolveListen());
      server.on('error', rejectListen);
    });

    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  test.afterAll(async () => {
    if (server) {
      await new Promise<void>((resolveClose) => {
        server.close(() => resolveClose());
      });
    }
    instance?.close();
  });

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on('pageerror', (err) => {
      pageErrors.push(err);
    });
  });

  test.afterEach(() => {
    expect(
      pageErrors,
      `Uncaught browser pageerror(s): ${pageErrors.map((e) => e.message).join('; ')}`,
    ).toEqual([]);
  });

  async function signIn(page: Page, email: string, password: string): Promise<void> {
    await page.getByLabel('Email Address').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/patients$/);
    await expect(page.getByRole('heading', { name: 'Patient Roster' })).toBeVisible();
  }

  test('1. Unauthenticated redirect, clinician login, and patient registration with search', async ({
    page,
  }) => {
    // Visit /patients unauthenticated -> redirected to /login
    await page.goto(`${baseUrl}/patients`);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'AegisMD Clinical Portal' })).toBeVisible();

    // Sign in as seeded clinician
    await signIn(page, 'clinician@clinic.local', 'ClinicianPass123!');

    // Assigned patient is visible; unassigned clinician 2 patient is NOT visible
    await expect(page.getByText('Jordan Avery')).toBeVisible();
    await expect(page.getByText('MRN-1001')).toBeVisible();
    await expect(page.getByText('Samira Chen')).toHaveCount(0);
    await expect(page.getByText('MRN-1002')).toHaveCount(0);

    // Register a new patient (MRN-E2E-2001)
    await page.getByRole('button', { name: 'Register Patient' }).click();
    const dialog = page.getByRole('dialog', { name: 'Register New Patient' });
    await expect(dialog).toBeVisible();

    await dialog.getByLabel('Full Name').fill('Elena Morales');
    await dialog.getByLabel('Date of Birth').fill('1989-03-17');
    await dialog.getByLabel('MRN', { exact: true }).fill('MRN-E2E-2001');
    await dialog.getByRole('button', { name: 'Register Patient' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('Elena Morales')).toBeVisible();
    await expect(page.getByText('MRN-E2E-2001')).toBeVisible();

    // Verify search finds MRN-E2E-2001 and hides non-matching patients
    const searchInput = page.getByLabel('Search patients by name or MRN');
    await searchInput.fill('MRN-E2E-2001');
    await expect(page.getByText('Elena Morales')).toBeVisible();
    await expect(page.getByText('Jordan Avery')).toHaveCount(0);

    // Clear search -> roster displays both patients
    await searchInput.fill('');
    await expect(page.getByText('Elena Morales')).toBeVisible();
    await expect(page.getByText('Jordan Avery')).toBeVisible();
  });

  test('2. Clinical entry lifecycle: create DIAGNOSIS & ALLERGY, filter tabs, amend (SUPERSEDED/ACTIVE), and void (VOIDED + disabled controls)', async ({
    page,
  }) => {
    await page.goto(`${baseUrl}/login`);
    await signIn(page, 'clinician@clinic.local', 'ClinicianPass123!');

    // Open patient dossier for MRN-E2E-2001 created in Test 1
    await page.getByRole('button', { name: 'Elena Morales' }).click();
    await expect(page.getByRole('heading', { name: 'Elena Morales' })).toBeVisible();
    await expect(page.getByText('MRN-E2E-2001')).toBeVisible();

    // Add a DIAGNOSIS entry
    await page.getByRole('button', { name: 'Add Clinical Entry' }).first().click();
    const addDiagDialog = page.getByRole('dialog', { name: 'Add Clinical Entry' });
    await expect(addDiagDialog).toBeVisible();
    await addDiagDialog.getByLabel('Clinical Category').selectOption('DIAGNOSIS');
    await addDiagDialog.getByLabel('ICD / Diagnosis Code').fill('E11.9');
    await addDiagDialog.getByLabel('Severity (Optional)').selectOption('MODERATE');
    await addDiagDialog
      .getByLabel('Diagnosis Description')
      .fill('Type 2 diabetes mellitus without complications');
    await addDiagDialog.getByLabel('Clinical Notes (Optional)').fill('Initial outpatient baseline.');
    await addDiagDialog.getByRole('button', { name: 'Save Clinical Entry' }).click();

    await expect(addDiagDialog).toBeHidden();
    await expect(
      page.getByText('Type 2 diabetes mellitus without complications'),
    ).toBeVisible();

    // Add an ALLERGY entry
    await page.getByRole('button', { name: 'Add Clinical Entry' }).first().click();
    const addAllergyDialog = page.getByRole('dialog', { name: 'Add Clinical Entry' });
    await expect(addAllergyDialog).toBeVisible();
    await addAllergyDialog.getByLabel('Clinical Category').selectOption('ALLERGY');
    await addAllergyDialog.getByLabel('Substance').fill('Shellfish');
    await addAllergyDialog.getByLabel('Severity', { exact: true }).selectOption('SEVERE');
    await addAllergyDialog.getByLabel('Reaction').fill('Angioedema and generalized hives');
    await addAllergyDialog.getByRole('button', { name: 'Save Clinical Entry' }).click();

    await expect(addAllergyDialog).toBeHidden();
    await expect(page.getByText('Shellfish')).toBeVisible();

    // Filter by Allergies tab -> only allergy shown
    await page.getByRole('tab', { name: 'Allergies' }).click();
    await expect(page.getByText('Shellfish')).toBeVisible();
    await expect(page.getByText('Type 2 diabetes mellitus without complications')).toHaveCount(0);

    // Return to All tab -> both entries visible
    await page.getByRole('tab', { name: 'All', exact: true }).click();
    await expect(page.getByText('Type 2 diabetes mellitus without complications')).toBeVisible();
    await expect(page.getByText('Shellfish')).toBeVisible();

    // Amend the diagnosis with a mandatory reason
    const activeDiagCard = page.getByRole('article', { name: 'DIAGNOSIS entry (ACTIVE)' });
    await activeDiagCard.getByRole('button', { name: 'Amend' }).click();

    const amendDialog = page.getByRole('dialog', { name: 'Amend DIAGNOSIS Entry' });
    await expect(amendDialog).toBeVisible();
    await amendDialog
      .getByLabel('Amendment Reason')
      .fill('Updated after repeat HbA1c laboratory panel');
    await amendDialog
      .getByLabel('Diagnosis Description')
      .fill('Type 2 diabetes mellitus, well controlled');
    await amendDialog.getByRole('button', { name: 'Confirm Amendment' }).click();

    await expect(amendDialog).toBeHidden();

    // Verify original card shows SUPERSEDED badge and disabled controls
    const supersededDiagCard = page.getByRole('article', {
      name: 'DIAGNOSIS entry (SUPERSEDED)',
    });
    await expect(supersededDiagCard.getByText('SUPERSEDED', { exact: true })).toBeVisible();
    await expect(supersededDiagCard.getByRole('button', { name: 'Amend' })).toBeDisabled();
    await expect(supersededDiagCard.getByRole('button', { name: 'Void' })).toBeDisabled();

    // Verify new card shows ACTIVE badge with updated description and amendment reason
    const amendedDiagCard = page.getByRole('article', { name: 'DIAGNOSIS entry (ACTIVE)' });
    await expect(amendedDiagCard.getByText('ACTIVE', { exact: true })).toBeVisible();
    await expect(
      amendedDiagCard.getByText('Type 2 diabetes mellitus, well controlled'),
    ).toBeVisible();
    await expect(
      amendedDiagCard.getByText('Updated after repeat HbA1c laboratory panel'),
    ).toBeVisible();

    // Void the allergy with a mandatory reason
    const activeAllergyCard = page.getByRole('article', { name: 'ALLERGY entry (ACTIVE)' });
    await activeAllergyCard.getByRole('button', { name: 'Void' }).click();

    const voidDialog = page.getByRole('dialog', { name: 'Void ALLERGY Entry' });
    await expect(voidDialog).toBeVisible();
    await voidDialog
      .getByLabel('Void Reason')
      .fill('Entered in error after negative oral allergy challenge');
    await voidDialog.getByRole('button', { name: 'Confirm Void' }).click();

    await expect(voidDialog).toBeHidden();

    // Verify VOIDED badge and both Amend & Void buttons are disabled
    const voidedAllergyCard = page.getByRole('article', { name: 'ALLERGY entry (VOIDED)' });
    await expect(voidedAllergyCard.getByText('VOIDED', { exact: true })).toBeVisible();
    await expect(
      voidedAllergyCard.getByText('Entered in error after negative oral allergy challenge'),
    ).toBeVisible();
    await expect(voidedAllergyCard.getByRole('button', { name: 'Amend' })).toBeDisabled();
    await expect(voidedAllergyCard.getByRole('button', { name: 'Void' })).toBeDisabled();
  });

  test('3. RBAC isolation (403 on /audit and unassigned patient) and Admin hash-chained audit trail with zero PHI', async ({
    page,
  }) => {
    await page.goto(`${baseUrl}/login`);
    await signIn(page, 'clinician@clinic.local', 'ClinicianPass123!');

    // Clinician navigating to /audit -> 403 restricted state
    await page.goto(`${baseUrl}/audit`);
    await expect(
      page.getByRole('heading', {
        name: /403 — Access Restricted \(Administrator Role Required\)/i,
      }),
    ).toBeVisible();

    // Clinician navigating to Clinician 2's unassigned patient URL -> 403 Access Restricted with zero PHI
    await page.goto(`${baseUrl}/patients/${seeded.patients.secondary.id}`);
    await expect(
      page.getByRole('heading', { name: /Access Restricted \(403\)/i }),
    ).toBeVisible();
    const deniedPageText = await page.locator('body').innerText();
    for (const secretPhi of ['Samira Chen', 'MRN-1002', '1979-11-03', 'Penicillin']) {
      expect(deniedPageText).not.toContain(secretPhi);
    }

    // Sign out as clinician
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'AegisMD Clinical Portal' })).toBeVisible();

    // Sign in as ADMIN
    await signIn(page, 'admin@clinic.local', 'AdminPass123!');

    // Open /audit via Admin navigation
    await page.getByRole('link', { name: 'Audit Log' }).click();
    await expect(page).toHaveURL(/\/audit$/);
    await expect(
      page.getByRole('heading', { name: 'Security & Clinical Audit Trail' }),
    ).toBeVisible();

    // Verify hash-chain verified banner and badge
    await expect(page.getByText('Chain Verified').first()).toBeVisible();
    await expect(
      page.getByText(/All \d+ sequential audit entries verified against SHA-256 hash links\./),
    ).toBeVisible();

    // Verify chronological audit rows covering login, patient create, entry amend/void, and denied access
    const auditTable = page.locator('table.data-table');
    await expect(auditTable).toBeVisible();
    const auditTableText = await auditTable.innerText();
    expect(auditTableText).toContain('AUTH_LOGIN');
    expect(auditTableText).toContain('PATIENT_CREATE');
    expect(auditTableText).toContain('ENTRY_CREATE');
    expect(auditTableText).toContain('ENTRY_AMEND');
    expect(auditTableText).toContain('ENTRY_VOID');
    expect(auditTableText).toContain('DENIED');

    // Verify zero PHI leaked anywhere on the Admin Audit Log page
    const fullAuditPageText = await page.locator('body').innerText();
    for (const phiToken of [
      'Elena Morales',
      'MRN-E2E-2001',
      'Jordan Avery',
      'MRN-1001',
      'Samira Chen',
      'MRN-1002',
      'Type 2 diabetes',
      'Shellfish',
      'Penicillin',
    ]) {
      expect(fullAuditPageText).not.toContain(phiToken);
    }
  });
});
