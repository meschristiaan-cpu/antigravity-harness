import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import type { LogEntry } from '../../../src/contracts';
import { createApp, type AppInstance } from '../../../src/server/app';
import { seedDemoClinicData, type SeededClinicData } from '../../../src/server/seed';

describe('Clinical Entries Lifecycle, Immutability Triggers, Audit & Zero-PHI Logging API', () => {
  const activeApps: AppInstance[] = [];

  async function setupAppWithLogs(): Promise<{
    instance: AppInstance;
    seeded: SeededClinicData;
    capturedLines: string[];
    capturedEntries: LogEntry[];
  }> {
    const capturedLines: string[] = [];
    const capturedEntries: LogEntry[] = [];

    const instance = createApp({
      dbPath: ':memory:',
      cookieSecret: 'entries-audit-test-cookie-secret-32b!',
      logSink: (line, entry) => {
        capturedLines.push(line);
        capturedEntries.push(entry);
      },
    });
    activeApps.push(instance);

    const seeded = await seedDemoClinicData(
      instance.repos,
      instance.services.auth,
      instance.services.dossier,
    );

    return { instance, seeded, capturedLines, capturedEntries };
  }

  afterEach(() => {
    while (activeApps.length > 0) {
      activeApps.pop()?.close();
    }
  });

  it('supports clinical entry creation, category/status filtering, and rejects invalid payloads without PHI leakage', async () => {
    const { instance, seeded } = await setupAppWithLogs();
    const clinicianAgent = request.agent(instance.app);
    await clinicianAgent
      .post('/api/auth/login')
      .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
      .expect(200);

    const patientId = seeded.patients.primary.id;

    // Create ALLERGY and ENCOUNTER entries in addition to seeded DIAGNOSIS and MEDICATION
    const allergyRes = await clinicianAgent
      .post(`/api/patients/${patientId}/entries`)
      .send({
        category: 'ALLERGY',
        payload: {
          substance: 'Sulfa drugs',
          reaction: 'Maculopapular rash',
          severity: 'MODERATE',
          notes: 'Documented during intake review.',
        },
      })
      .expect(201);
    expect(allergyRes.body.entry.status).toBe('ACTIVE');
    expect(allergyRes.body.entry.category).toBe('ALLERGY');

    const encounterRes = await clinicianAgent
      .post(`/api/patients/${patientId}/entries`)
      .send({
        category: 'ENCOUNTER',
        payload: {
          encounterType: 'FOLLOW_UP',
          chiefComplaint: 'Routine blood pressure check',
          assessment: 'Well-controlled hypertension on monotherapy',
          plan: 'Continue current dose and re-evaluate in 3 months',
        },
      })
      .expect(201);
    expect(encounterRes.body.entry.category).toBe('ENCOUNTER');

    // List all entries (chronological)
    const allRes = await clinicianAgent.get(`/api/patients/${patientId}/entries`).expect(200);
    expect(allRes.body.entries).toHaveLength(4);

    // Filter by category
    const diagRes = await clinicianAgent
      .get(`/api/patients/${patientId}/entries?category=DIAGNOSIS`)
      .expect(200);
    expect(diagRes.body.entries).toHaveLength(1);
    expect(diagRes.body.entries[0].category).toBe('DIAGNOSIS');

    // Invalid category filter -> 400
    const badFilterRes = await clinicianAgent.get(
      `/api/patients/${patientId}/entries?category=UNKNOWN_CAT`,
    );
    expect(badFilterRes.status).toBe(400);
    expect(badFilterRes.body.error.code).toBe('VALIDATION_ERROR');

    // Invalid entry payload -> 400 without leaking PHI notes
    const badEntryRes = await clinicianAgent
      .post(`/api/patients/${patientId}/entries`)
      .send({
        category: 'DIAGNOSIS',
        payload: {
          code: '',
          description: 'ConfidentialDiagnosisText999',
          notes: 'UltraSensitiveClinicalNote888',
        },
      });
    expect(badEntryRes.status).toBe(400);
    expect(badEntryRes.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(badEntryRes.body)).not.toContain('ConfidentialDiagnosisText999');
    expect(JSON.stringify(badEntryRes.body)).not.toContain('UltraSensitiveClinicalNote888');

    // Cross-clinician IDOR on entries -> 403
    const idorEntries = await clinicianAgent.get(
      `/api/patients/${seeded.patients.secondary.id}/entries`,
    );
    expect(idorEntries.status).toBe(403);
    expect(idorEntries.body.error.code).toBe('AUTH_FORBIDDEN');
  });

  it('enforces 405 on PUT/PATCH/DELETE entries and audit, and enforces amend/void lifecycle with 409 on terminal states', async () => {
    const { instance, seeded } = await setupAppWithLogs();
    const clinicianAgent = request.agent(instance.app);
    await clinicianAgent
      .post('/api/auth/login')
      .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
      .expect(200);

    const adminAgent = request.agent(instance.app);
    await adminAgent
      .post('/api/auth/login')
      .send({ email: 'admin@clinic.local', password: 'AdminPass123!' })
      .expect(200);

    const patientId = seeded.patients.primary.id;
    const diagnosisEntry = seeded.entries.primaryEntries[0]!;
    const medicationEntry = seeded.entries.primaryEntries[1]!;

    // Explicit 405 on PUT, PATCH, DELETE for clinical entries with Allow header
    for (const method of ['put', 'patch', 'delete'] as const) {
      const res = await clinicianAgent[method](
        `/api/patients/${patientId}/entries/${diagnosisEntry.id}`,
      ).send({ payload: { code: 'HACKED' } });
      expect(res.status).toBe(405);
      expect(res.headers.allow).toBe('POST');
      expect(res.body.error.code).toBe('METHOD_NOT_ALLOWED');
    }

    // Explicit 405 on PUT, PATCH, DELETE for /api/audit with Allow: GET
    for (const method of ['put', 'patch', 'delete'] as const) {
      const res = await adminAgent[method]('/api/audit').send({});
      expect(res.status).toBe(405);
      expect(res.headers.allow).toBe('GET');
      expect(res.body.error.code).toBe('METHOD_NOT_ALLOWED');
    }

    // Amend diagnosis entry -> 201 { entry, supersededEntry }
    const amendRes = await clinicianAgent
      .post(`/api/patients/${patientId}/entries/${diagnosisEntry.id}/amend`)
      .send({
        reason: 'Refined diagnosis specificity after ambulatory BP monitoring',
        payload: {
          code: 'I10',
          description: 'Essential hypertension, stage 2 confirmed',
          severity: 'SEVERE',
        },
      })
      .expect(201);

    expect(amendRes.body.entry.status).toBe('ACTIVE');
    expect(amendRes.body.entry.supersedesEntryId).toBe(diagnosisEntry.id);
    expect(amendRes.body.entry.amendmentReason).toBe(
      'Refined diagnosis specificity after ambulatory BP monitoring',
    );
    expect(amendRes.body.supersededEntry.id).toBe(diagnosisEntry.id);
    expect(amendRes.body.supersededEntry.status).toBe('SUPERSEDED');
    expect(amendRes.body.supersededEntry.supersededByEntryId).toBe(amendRes.body.entry.id);

    // Re-amending or voiding already SUPERSEDED entry -> 409 TERMINAL_STATE_CONFLICT
    const reAmendRes = await clinicianAgent
      .post(`/api/patients/${patientId}/entries/${diagnosisEntry.id}/amend`)
      .send({
        reason: 'Attempt to mutate superseded entry',
        payload: {
          code: 'I10',
          description: 'Should fail',
        },
      });
    expect(reAmendRes.status).toBe(409);
    expect(reAmendRes.body.error.code).toBe('TERMINAL_STATE_CONFLICT');

    const voidSupersededRes = await clinicianAgent
      .post(`/api/patients/${patientId}/entries/${diagnosisEntry.id}/void`)
      .send({ reason: 'Cannot void superseded entry' });
    expect(voidSupersededRes.status).toBe(409);
    expect(voidSupersededRes.body.error.code).toBe('TERMINAL_STATE_CONFLICT');

    // Void medication entry -> 200 { entry }
    const voidRes = await clinicianAgent
      .post(`/api/patients/${patientId}/entries/${medicationEntry.id}/void`)
      .send({ reason: 'Entered on incorrect encounter record' })
      .expect(200);
    expect(voidRes.body.entry.status).toBe('VOIDED');
    expect(voidRes.body.entry.voidedBy).toBe(seeded.users.clinician.id);
    expect(voidRes.body.entry.voidReason).toBe('Entered on incorrect encounter record');
    expect(voidRes.body.entry.voidedAt).toBeTruthy();

    // Amending or re-voiding already VOIDED entry -> 409 TERMINAL_STATE_CONFLICT
    const amendVoidedRes = await clinicianAgent
      .post(`/api/patients/${patientId}/entries/${medicationEntry.id}/amend`)
      .send({
        reason: 'Cannot amend voided entry',
        payload: {
          name: 'Lisinopril',
          dosage: '20 mg',
          frequency: 'Once daily',
        },
      });
    expect(amendVoidedRes.status).toBe(409);
    expect(amendVoidedRes.body.error.code).toBe('TERMINAL_STATE_CONFLICT');

    const reVoidRes = await clinicianAgent
      .post(`/api/patients/${patientId}/entries/${medicationEntry.id}/void`)
      .send({ reason: 'Duplicate void attempt' });
    expect(reVoidRes.status).toBe(409);
    expect(reVoidRes.body.error.code).toBe('TERMINAL_STATE_CONFLICT');

    // Status filter verifies SUPERSEDED / VOIDED / ACTIVE counts
    const supersededList = await clinicianAgent
      .get(`/api/patients/${patientId}/entries?status=SUPERSEDED`)
      .expect(200);
    expect(supersededList.body.entries).toHaveLength(1);
    const voidedList = await clinicianAgent
      .get(`/api/patients/${patientId}/entries?status=VOIDED`)
      .expect(200);
    expect(voidedList.body.entries).toHaveLength(1);
  });

  it('enforces SQLite immutability triggers on audit_events (INV-D3) and clinical_entries (INV-D2)', async () => {
    const { instance, seeded } = await setupAppWithLogs();
    const { db } = instance;

    const activeEntryId = seeded.entries.primaryEntries[0]!.id;
    const toVoidEntryId = seeded.entries.primaryEntries[1]!.id;

    // Void one entry legitimately through the domain service first
    await instance.services.dossier.voidEntry(
      {
        id: seeded.users.clinician.id,
        email: seeded.users.clinician.email,
        fullName: seeded.users.clinician.fullName,
        role: seeded.users.clinician.role,
      },
      seeded.patients.primary.id,
      toVoidEntryId,
      { reason: 'Legitimate void before trigger check' },
    );

    // audit_events BEFORE UPDATE trigger
    expect(() => {
      db.prepare("UPDATE audit_events SET outcome = 'FAILURE' WHERE sequence = 1").run();
    }).toThrow(/audit_events is append-only/);

    // audit_events BEFORE DELETE trigger
    expect(() => {
      db.prepare('DELETE FROM audit_events WHERE sequence = 1').run();
    }).toThrow(/audit_events is append-only/);

    // clinical_entries BEFORE DELETE trigger
    expect(() => {
      db.prepare('DELETE FROM clinical_entries WHERE id = ?').run(activeEntryId);
    }).toThrow(/clinical_entries cannot be deleted/);

    // clinical_entries BEFORE UPDATE trigger: mutating immutable payload_json on ACTIVE row
    expect(() => {
      db.prepare("UPDATE clinical_entries SET payload_json = '{}' WHERE id = ?").run(
        activeEntryId,
      );
    }).toThrow(/clinical_entries is immutable/);

    // clinical_entries BEFORE UPDATE trigger: mutating category on ACTIVE row
    expect(() => {
      db.prepare("UPDATE clinical_entries SET category = 'ALLERGY' WHERE id = ?").run(
        activeEntryId,
      );
    }).toThrow(/clinical_entries is immutable/);

    // clinical_entries BEFORE UPDATE trigger: reverting terminal VOIDED entry back to ACTIVE
    expect(() => {
      db.prepare("UPDATE clinical_entries SET status = 'ACTIVE' WHERE id = ?").run(
        toVoidEntryId,
      );
    }).toThrow(/clinical_entries is immutable/);

    // clinical_entries BEFORE UPDATE trigger: mutating void_reason on VOIDED row
    expect(() => {
      db.prepare("UPDATE clinical_entries SET void_reason = 'tampered' WHERE id = ?").run(
        toVoidEntryId,
      );
    }).toThrow(/clinical_entries is immutable/);

    // Amend activeEntryId legitimately once, then verify SQLite partial unique index blocks a second superseding row
    await instance.services.dossier.amendEntry(
      {
        id: seeded.users.clinician.id,
        email: seeded.users.clinician.email,
        fullName: seeded.users.clinician.fullName,
        role: seeded.users.clinician.role,
      },
      seeded.patients.primary.id,
      activeEntryId,
      {
        reason: 'Legitimate single amendment before unique index check',
        payload: {
          code: 'I10',
          description: 'Essential hypertension, confirmed on follow-up',
          severity: 'MODERATE',
        },
      },
    );

    // Raw SQL duplicate supersedes_entry_id insert is rejected by idx_clinical_entries_unique_supersedes
    expect(() => {
      db.prepare(
        `INSERT INTO clinical_entries (
          id, patient_id, category, status, payload_json, author_id, created_at,
          supersedes_entry_id, superseded_by_entry_id, amendment_reason,
          voided_at, voided_by, void_reason
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        'dup-supersede-raw-sql',
        seeded.patients.primary.id,
        'DIAGNOSIS',
        'ACTIVE',
        JSON.stringify({ code: 'I10', description: 'Duplicate raw amend' }),
        seeded.users.clinician.id,
        new Date().toISOString(),
        activeEntryId,
        null,
        'Duplicate raw amendment attempt',
        null,
        null,
        null,
      );
    }).toThrow(/UNIQUE constraint failed/);

    // Repository maps the same SQLite UNIQUE violation cleanly to 409 TERMINAL_STATE_CONFLICT
    await expect(
      instance.repos.entries.create({
        id: 'dup-supersede-repo',
        patientId: seeded.patients.primary.id,
        category: 'DIAGNOSIS',
        status: 'ACTIVE',
        payload: { code: 'I10', description: 'Duplicate repo amend' },
        authorId: seeded.users.clinician.id,
        createdAt: new Date().toISOString(),
        supersedesEntryId: activeEntryId,
        supersededByEntryId: null,
        amendmentReason: 'Duplicate repo amendment attempt',
        voidedAt: null,
        voidedBy: null,
        voidReason: null,
      }),
    ).rejects.toMatchObject({
      code: 'TERMINAL_STATE_CONFLICT',
      statusCode: 409,
    });
  });

  it('restricts /api/audit and /api/audit/verify to ADMIN and emits zero PHI in structured logs', async () => {
    const { instance, seeded, capturedLines } = await setupAppWithLogs();

    const clinicianAgent = request.agent(instance.app);
    await clinicianAgent
      .post('/api/auth/login')
      .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
      .expect(200);

    const adminAgent = request.agent(instance.app);
    await adminAgent
      .post('/api/auth/login')
      .send({ email: 'admin@clinic.local', password: 'AdminPass123!' })
      .expect(200);

    // Non-admin denied on /api/audit and /api/audit/verify
    const deniedAudit = await clinicianAgent.get('/api/audit');
    expect(deniedAudit.status).toBe(403);
    expect(deniedAudit.body.error.code).toBe('AUTH_FORBIDDEN');

    const deniedVerify = await clinicianAgent.get('/api/audit/verify');
    expect(deniedVerify.status).toBe(403);
    expect(deniedVerify.body.error.code).toBe('AUTH_FORBIDDEN');

    // Create a patient and clinical entry with unmistakable sentinel PHI values
    const sentinelPatientName = 'Zephyra Nightingale-Sentinel';
    const sentinelDob = '1988-12-19';
    const sentinelMrn = 'MRN-SENTINEL-7741';
    const sentinelDiagnosis = 'RareSentinelCardiomyopathyXYZ';
    const sentinelNotes = 'PrivateSentinelClinicalNote442';

    const patientRes = await clinicianAgent
      .post('/api/patients')
      .send({
        fullName: sentinelPatientName,
        dateOfBirth: sentinelDob,
        mrn: sentinelMrn,
      })
      .expect(201);

    const newPatientId = patientRes.body.patient.id as string;
    await clinicianAgent
      .post(`/api/patients/${newPatientId}/entries`)
      .send({
        category: 'DIAGNOSIS',
        payload: {
          code: 'I42.9',
          description: sentinelDiagnosis,
          notes: sentinelNotes,
        },
      })
      .expect(201);

    // Admin queries /api/audit and /api/audit/verify
    const auditRes = await adminAgent.get('/api/audit').expect(200);
    expect(auditRes.body.chainValid).toBe(true);
    expect(Array.isArray(auditRes.body.events)).toBe(true);
    expect(auditRes.body.events.length).toBeGreaterThanOrEqual(6);

    const deniedEvents = await adminAgent.get('/api/audit?outcome=DENIED').expect(200);
    expect(deniedEvents.body.events.length).toBeGreaterThanOrEqual(2);
    expect(
      deniedEvents.body.events.every(
        (ev: { outcome: string; action: string }) => ev.outcome === 'DENIED',
      ),
    ).toBe(true);

    const verifyRes = await adminAgent.get('/api/audit/verify').expect(200);
    expect(verifyRes.body.valid).toBe(true);
    expect(verifyRes.body.checkedCount).toBe(auditRes.body.events.length);

    // Verify ZERO PHI, credentials, or cookies leaked into captured structured logs
    expect(capturedLines.length).toBeGreaterThan(0);
    const allLogs = capturedLines.join('\n');
    const forbiddenSubstrings = [
      sentinelPatientName,
      sentinelDob,
      sentinelMrn,
      sentinelDiagnosis,
      sentinelNotes,
      'ClinicianPass123!',
      'AdminPass123!',
      'clinician@clinic.local',
      'admin@clinic.local',
      'Jordan Avery',
      'Samira Chen',
      'MRN-1001',
      'MRN-1002',
      'dossier_session',
    ];
    for (const forbidden of forbiddenSubstrings) {
      expect(allLogs).not.toContain(forbidden);
    }

    // Also ensure audit events themselves contain zero PHI
    const serializedAudit = JSON.stringify(auditRes.body.events);
    for (const forbidden of [
      sentinelPatientName,
      sentinelDob,
      sentinelMrn,
      sentinelDiagnosis,
      sentinelNotes,
      seeded.patients.primary.fullName,
      seeded.patients.primary.mrn,
    ]) {
      expect(serializedAudit).not.toContain(forbidden);
    }
  });
});
