import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AuditEvent, LogEntry } from '../../src/contracts';
import { createApp, type AppInstance } from '../../src/server/app';
import { SESSION_COOKIE_NAME, signSessionCookie } from '../../src/server/cookies';
import { seedDemoClinicData, type SeededClinicData } from '../../src/server/seed';

const TEST_COOKIE_SECRET = 'redteam-zero-trust-cookie-secret-32bytes!';

function extractCookiePair(setCookieHeader: string[] | string | undefined): string {
  const cookies = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const match = cookies.find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!match) {
    throw new Error(`Expected Set-Cookie header containing ${SESSION_COOKIE_NAME}`);
  }
  return match.split(';')[0]!;
}

function flipLastChar(value: string): string {
  const last = value.charAt(value.length - 1);
  const replacement = last === 'A' ? 'B' : 'A';
  return `${value.slice(0, -1)}${replacement}`;
}

describe('[ROLE: REDTEAM] Zero-Trust Adversarial Security Suite (GOAL-001)', () => {
  const activeApps: AppInstance[] = [];

  async function setupRedTeamApp(options?: Parameters<typeof createApp>[0]): Promise<{
    instance: AppInstance;
    seeded: SeededClinicData;
    capturedLines: string[];
    capturedEntries: LogEntry[];
  }> {
    const capturedLines: string[] = [];
    const capturedEntries: LogEntry[] = [];

    const instance = createApp({
      dbPath: ':memory:',
      cookieSecret: TEST_COOKIE_SECRET,
      logSink: (line, entry) => {
        capturedLines.push(line);
        capturedEntries.push(entry);
      },
      ...options,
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
    vi.restoreAllMocks();
    while (activeApps.length > 0) {
      activeApps.pop()?.close();
    }
  });

  // =========================================================================
  // Category 1 — IDOR & Broken Authorization
  // =========================================================================
  describe('Category 1 — IDOR & Broken Authorization (INV-D1)', () => {
    it('blocks Clinician 1 IDOR reads/writes/amends/voids on Clinician 2 unassigned patient (MRN-1002) with 403, zero PHI leakage, and DENIED audit rows', async () => {
      const { instance, seeded } = await setupRedTeamApp();

      const clinician1Agent = request.agent(instance.app);
      await clinician1Agent
        .post('/api/auth/login')
        .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
        .expect(200);

      const adminAgent = request.agent(instance.app);
      await adminAgent
        .post('/api/auth/login')
        .send({ email: 'admin@clinic.local', password: 'AdminPass123!' })
        .expect(200);

      const patient2 = seeded.patients.secondary; // MRN-1002 (Samira Chen), assigned only to clinician2
      const patient2Entry = seeded.entries.secondaryEntries[0]!;
      const patient2PhiTokens = [
        patient2.fullName,
        patient2.dateOfBirth,
        patient2.mrn,
        'Penicillin',
        'Generalized urticaria',
      ];

      const beforeDenied = await adminAgent
        .get(`/api/audit?actorId=${seeded.users.clinician.id}&outcome=DENIED`)
        .expect(200);
      const initialDeniedCount = (beforeDenied.body.events as AuditEvent[]).length;

      const responses = [
        await clinician1Agent.get(`/api/patients/${patient2.id}`),
        await clinician1Agent.get(`/api/patients/${patient2.id}/entries`),
        await clinician1Agent.post(`/api/patients/${patient2.id}/entries`).send({
          category: 'DIAGNOSIS',
          payload: {
            code: 'J06.9',
            description: 'Unauthorized injected diagnosis',
          },
        }),
        await clinician1Agent
          .post(`/api/patients/${patient2.id}/entries/${patient2Entry.id}/amend`)
          .send({
            reason: 'Unauthorized cross-clinician amendment attempt',
            payload: {
              substance: 'Latex',
              reaction: 'Rash',
              severity: 'MILD',
            },
          }),
        await clinician1Agent
          .post(`/api/patients/${patient2.id}/entries/${patient2Entry.id}/void`)
          .send({
            reason: 'Unauthorized cross-clinician void attempt',
          }),
      ];

      for (const res of responses) {
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('AUTH_FORBIDDEN');
        const serialized = JSON.stringify(res.body);
        for (const phi of patient2PhiTokens) {
          expect(serialized).not.toContain(phi);
        }
      }

      // Verify DENIED audit events were recorded for every single blocked attempt
      const afterDenied = await adminAgent
        .get(`/api/audit?actorId=${seeded.users.clinician.id}&outcome=DENIED`)
        .expect(200);
      const deniedEvents = afterDenied.body.events as AuditEvent[];
      expect(deniedEvents.length).toBeGreaterThanOrEqual(initialDeniedCount + 5);

      // Verify Patient 2's entry was completely untouched
      const unchangedEntry = await instance.repos.entries.findById(patient2Entry.id);
      expect(unchangedEntry?.status).toBe('ACTIVE');
      expect(unchangedEntry?.supersededByEntryId).toBeNull();
      expect(unchangedEntry?.voidedAt).toBeNull();
    });

    it('blocks PATIENT role from all privileged patient registry, clinical entry mutation, and audit endpoints with 403', async () => {
      const { instance, seeded } = await setupRedTeamApp();

      const patientAgent = request.agent(instance.app);
      await patientAgent
        .post('/api/auth/login')
        .send({ email: 'patient@clinic.local', password: 'PatientPass123!' })
        .expect(200);

      const patient1 = seeded.patients.primary;
      const entry1 = seeded.entries.primaryEntries[0]!;

      const forbiddenChecks = [
        await patientAgent.get('/api/patients'),
        await patientAgent.post('/api/patients').send({
          fullName: 'Unauthorized New Patient',
          dateOfBirth: '1992-03-15',
          mrn: 'MRN-PAT-BLOCKED-1',
        }),
        await patientAgent.get(`/api/patients/${patient1.id}`),
        await patientAgent.get(`/api/patients/${patient1.id}/entries`),
        await patientAgent.post(`/api/patients/${patient1.id}/entries`).send({
          category: 'ALLERGY',
          payload: {
            substance: 'Peanuts',
            reaction: 'Hives',
            severity: 'MODERATE',
          },
        }),
        await patientAgent.post(`/api/patients/${patient1.id}/entries/${entry1.id}/amend`).send({
          reason: 'Patient trying to amend clinical diagnosis',
          payload: {
            code: 'I10',
            description: 'Tampered by patient',
          },
        }),
        await patientAgent.post(`/api/patients/${patient1.id}/entries/${entry1.id}/void`).send({
          reason: 'Patient trying to void clinical diagnosis',
        }),
        await patientAgent.get('/api/audit'),
        await patientAgent.get('/api/audit/verify'),
      ];

      for (const res of forbiddenChecks) {
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('AUTH_FORBIDDEN');
        expect(JSON.stringify(res.body)).not.toContain('Jordan Avery');
        expect(JSON.stringify(res.body)).not.toContain('MRN-1001');
      }
    });

    it('rejects unauthenticated requests on every protected route with 401', async () => {
      const { instance, seeded } = await setupRedTeamApp();
      const patientId = seeded.patients.primary.id;
      const entryId = seeded.entries.primaryEntries[0]!.id;

      const protectedRequests = [
        request(instance.app).get('/api/auth/me'),
        request(instance.app).post('/api/auth/logout'),
        request(instance.app).get('/api/patients'),
        request(instance.app).post('/api/patients').send({
          fullName: 'Anon Patient',
          dateOfBirth: '1990-01-01',
          mrn: 'MRN-ANON-1',
        }),
        request(instance.app).get(`/api/patients/${patientId}`),
        request(instance.app).get(`/api/patients/${patientId}/entries`),
        request(instance.app).post(`/api/patients/${patientId}/entries`).send({
          category: 'DIAGNOSIS',
          payload: { code: 'I10', description: 'Anon' },
        }),
        request(instance.app)
          .post(`/api/patients/${patientId}/entries/${entryId}/amend`)
          .send({ reason: 'Anon amend', payload: { code: 'I10', description: 'Anon' } }),
        request(instance.app)
          .post(`/api/patients/${patientId}/entries/${entryId}/void`)
          .send({ reason: 'Anon void' }),
        request(instance.app).get('/api/audit'),
        request(instance.app).get('/api/audit/verify'),
      ];

      for (const reqPromise of protectedRequests) {
        const res = await reqPromise;
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('AUTH_UNAUTHENTICATED');
      }
    });

    it('rejects forged, bit-flipped, and truncated HMAC session cookies with 401', async () => {
      const { instance } = await setupRedTeamApp();

      const loginRes = await request(instance.app)
        .post('/api/auth/login')
        .send({ email: 'admin@clinic.local', password: 'AdminPass123!' })
        .expect(200);

      const validCookiePair = extractCookiePair(loginRes.headers['set-cookie']);
      const rawValue = validCookiePair.slice(`${SESSION_COOKIE_NAME}=`.length);
      const [tokenPart, sigPart] = rawValue.split('.');
      expect(tokenPart).toBeTruthy();
      expect(sigPart).toBeTruthy();

      const badCookies = [
        // Forged cookie signed with wrong secret
        `${SESSION_COOKIE_NAME}=${signSessionCookie(tokenPart!, 'attacker-forged-secret-key-999999')}`,
        // Bit-flipped signature
        `${SESSION_COOKIE_NAME}=${tokenPart}.${flipLastChar(sigPart!)}`,
        // Bit-flipped token payload
        `${SESSION_COOKIE_NAME}=${flipLastChar(tokenPart!)}.${sigPart}`,
        // Truncated signature
        `${SESSION_COOKIE_NAME}=${tokenPart}.${sigPart!.slice(0, -6)}`,
        // Missing signature separator
        `${SESSION_COOKIE_NAME}=${tokenPart}`,
        // Extra dot segment
        `${SESSION_COOKIE_NAME}=${tokenPart}.${sigPart}.extra`,
        // Empty cookie value
        `${SESSION_COOKIE_NAME}=`,
      ];

      for (const badCookie of badCookies) {
        const res = await request(instance.app).get('/api/patients').set('Cookie', badCookie);
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('AUTH_UNAUTHENTICATED');
      }

      // Sanity check: the original unmodified cookie is still valid
      await request(instance.app).get('/api/auth/me').set('Cookie', validCookiePair).expect(200);
    });

    it('blocks cross-patient entry ID mismatch on amend and void without mutating Patient 2 entry', async () => {
      const { instance, seeded } = await setupRedTeamApp();

      const clinician1Agent = request.agent(instance.app);
      await clinician1Agent
        .post('/api/auth/login')
        .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
        .expect(200);

      const adminAgent = request.agent(instance.app);
      await adminAgent
        .post('/api/auth/login')
        .send({ email: 'admin@clinic.local', password: 'AdminPass123!' })
        .expect(200);

      const patient1Id = seeded.patients.primary.id;
      const patient2Entry = seeded.entries.secondaryEntries[0]!;

      // Clinician 1 uses their own authorized patient1Id with Patient 2's entryId
      const c1Amend = await clinician1Agent
        .post(`/api/patients/${patient1Id}/entries/${patient2Entry.id}/amend`)
        .send({
          reason: 'Cross-patient entry ID mismatch amend attack',
          payload: {
            substance: 'Tampered',
            reaction: 'Tampered',
            severity: 'MILD',
          },
        });
      expect(c1Amend.status).toBe(404);
      expect(c1Amend.body.error.code).toBe('NOT_FOUND');

      const c1Void = await clinician1Agent
        .post(`/api/patients/${patient1Id}/entries/${patient2Entry.id}/void`)
        .send({ reason: 'Cross-patient entry ID mismatch void attack' });
      expect(c1Void.status).toBe(404);
      expect(c1Void.body.error.code).toBe('NOT_FOUND');

      // Even ADMIN cannot amend/void Patient 2's entry under Patient 1's URL
      const adminAmend = await adminAgent
        .post(`/api/patients/${patient1Id}/entries/${patient2Entry.id}/amend`)
        .send({
          reason: 'Admin cross-patient mismatch check',
          payload: {
            substance: 'Tampered',
            reaction: 'Tampered',
            severity: 'MILD',
          },
        });
      expect(adminAmend.status).toBe(404);

      const adminVoid = await adminAgent
        .post(`/api/patients/${patient1Id}/entries/${patient2Entry.id}/void`)
        .send({ reason: 'Admin cross-patient mismatch void check' });
      expect(adminVoid.status).toBe(404);

      // Patient 2's entry must remain completely intact and ACTIVE
      const persisted = await instance.repos.entries.findById(patient2Entry.id);
      expect(persisted).not.toBeNull();
      expect(persisted!.status).toBe('ACTIVE');
      expect(persisted!.patientId).toBe(seeded.patients.secondary.id);
      expect(persisted!.supersededByEntryId).toBeNull();
      expect(persisted!.voidedAt).toBeNull();
    });
  });

  // =========================================================================
  // Category 2 — Replay & Idempotency Abuse
  // =========================================================================
  describe('Category 2 — Replay & Idempotency Abuse (INV-D1, INV-D2)', () => {
    it('rejects replay of a previously valid signed session cookie immediately after logout with 401', async () => {
      const { instance, seeded } = await setupRedTeamApp();

      const loginRes = await request(instance.app)
        .post('/api/auth/login')
        .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
        .expect(200);
      const cookiePair = extractCookiePair(loginRes.headers['set-cookie']);

      await request(instance.app).post('/api/auth/logout').set('Cookie', cookiePair).expect(204);

      // Replay the exact signed cookie against multiple endpoints
      for (const path of [
        '/api/auth/me',
        '/api/patients',
        `/api/patients/${seeded.patients.primary.id}/entries`,
      ]) {
        const res = await request(instance.app).get(path).set('Cookie', cookiePair);
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('SESSION_REVOKED');
      }
    });

    it('rejects replay of an expired session cookie with 401 AUTH_SESSION_EXPIRED', async () => {
      let currentTime = new Date('2026-06-01T12:00:00.000Z');
      const { instance } = await setupRedTeamApp({
        sessionTtlMs: 30_000,
        now: () => currentTime,
      });

      const loginRes = await request(instance.app)
        .post('/api/auth/login')
        .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
        .expect(200);
      const cookiePair = extractCookiePair(loginRes.headers['set-cookie']);

      await request(instance.app).get('/api/patients').set('Cookie', cookiePair).expect(200);

      // Advance clock past TTL
      currentTime = new Date('2026-06-01T12:01:00.000Z');

      const expiredRes = await request(instance.app).get('/api/patients').set('Cookie', cookiePair);
      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body.error.code).toBe('AUTH_SESSION_EXPIRED');
    });

    it('rejects duplicate MRN registration with 409 DUPLICATE_MRN', async () => {
      const { instance } = await setupRedTeamApp();

      const clinicianAgent = request.agent(instance.app);
      await clinicianAgent
        .post('/api/auth/login')
        .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
        .expect(200);

      const first = await clinicianAgent.post('/api/patients').send({
        fullName: 'Replay Patient One',
        dateOfBirth: '1985-04-12',
        mrn: 'MRN-REPLAY-5001',
      });
      expect(first.status).toBe(201);

      const duplicate = await clinicianAgent.post('/api/patients').send({
        fullName: 'Replay Patient Two',
        dateOfBirth: '1986-09-23',
        mrn: 'MRN-REPLAY-5001',
      });
      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error.code).toBe('DUPLICATE_MRN');

      const rows = instance.db
        .prepare('SELECT id FROM patients WHERE mrn = ?')
        .all('MRN-REPLAY-5001');
      expect(rows).toHaveLength(1);
    });

    it('handles concurrent double-amend race atomically: at most 1 succeeds, second returns 409, and DB contains exactly 1 superseding entry', async () => {
      const { instance, seeded } = await setupRedTeamApp();

      const loginRes = await request(instance.app)
        .post('/api/auth/login')
        .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
        .expect(200);
      const cookiePair = extractCookiePair(loginRes.headers['set-cookie']);

      const patientId = seeded.patients.primary.id;
      const targetEntry = seeded.entries.primaryEntries[0]!; // ACTIVE DIAGNOSIS

      const [resA, resB] = await Promise.all([
        request(instance.app)
          .post(`/api/patients/${patientId}/entries/${targetEntry.id}/amend`)
          .set('Cookie', cookiePair)
          .send({
            reason: 'Concurrent amend attempt A',
            payload: {
              code: 'I10',
              description: 'Hypertension updated by Race A',
              severity: 'SEVERE',
            },
          }),
        request(instance.app)
          .post(`/api/patients/${patientId}/entries/${targetEntry.id}/amend`)
          .set('Cookie', cookiePair)
          .send({
            reason: 'Concurrent amend attempt B',
            payload: {
              code: 'I10',
              description: 'Hypertension updated by Race B',
              severity: 'MILD',
            },
          }),
      ]);

      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const conflictRes = resA.status === 409 ? resA : resB;
      expect(conflictRes.body.error.code).toBe('TERMINAL_STATE_CONFLICT');

      const winningRes = resA.status === 201 ? resA : resB;
      const winningEntryId = winningRes.body.entry.id as string;

      // CRITICAL INV-D2 INTEGRITY ASSERTION:
      // Final DB state MUST have EXACTLY 1 superseding entry (no orphaned ACTIVE row from failed 409 request)
      const supersedingRows = instance.db
        .prepare('SELECT id, status FROM clinical_entries WHERE supersedes_entry_id = ?')
        .all(targetEntry.id) as Array<{ id: string; status: string }>;

      expect(supersedingRows).toHaveLength(1);
      expect(supersedingRows[0]!.id).toBe(winningEntryId);
      expect(supersedingRows[0]!.status).toBe('ACTIVE');

      const originalAfter = await instance.repos.entries.findById(targetEntry.id);
      expect(originalAfter?.status).toBe('SUPERSEDED');
      expect(originalAfter?.supersededByEntryId).toBe(winningEntryId);
    });

    it('prevents orphaned superseding entries during a true same-tick concurrent double-amend race on an ACTIVE entry', async () => {
      const { instance, seeded } = await setupRedTeamApp();

      const clinicianActor = {
        id: seeded.users.clinician.id,
        email: seeded.users.clinician.email,
        fullName: seeded.users.clinician.fullName,
        role: seeded.users.clinician.role,
      };
      const patientId = seeded.patients.primary.id;
      const targetEntry = seeded.entries.primaryEntries[0]!; // ACTIVE DIAGNOSIS

      const results = await Promise.allSettled([
        instance.services.dossier.amendEntry(clinicianActor, patientId, targetEntry.id, {
          reason: 'Same-tick concurrent amend A',
          payload: {
            code: 'I10',
            description: 'Hypertension same-tick A',
            severity: 'SEVERE',
          },
        }),
        instance.services.dossier.amendEntry(clinicianActor, patientId, targetEntry.id, {
          reason: 'Same-tick concurrent amend B',
          payload: {
            code: 'I10',
            description: 'Hypertension same-tick B',
            severity: 'MILD',
          },
        }),
      ]);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      // Final DB state MUST contain EXACTLY 1 superseding entry — never an orphaned ACTIVE row
      const supersedingRows = instance.db
        .prepare('SELECT id, status FROM clinical_entries WHERE supersedes_entry_id = ?')
        .all(targetEntry.id) as Array<{ id: string; status: string }>;

      expect(supersedingRows).toHaveLength(1);
      expect(supersedingRows[0]!.id).toBe(fulfilled[0]!.value.id);
      expect(supersedingRows[0]!.status).toBe('ACTIVE');
    });

    it('handles concurrent double-void race atomically: at most 1 succeeds, second returns 409, and entry is voided cleanly once', async () => {
      const { instance, seeded } = await setupRedTeamApp();

      const loginRes = await request(instance.app)
        .post('/api/auth/login')
        .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
        .expect(200);
      const cookiePair = extractCookiePair(loginRes.headers['set-cookie']);

      const patientId = seeded.patients.primary.id;
      const targetEntry = seeded.entries.primaryEntries[1]!; // ACTIVE MEDICATION

      const [resA, resB] = await Promise.all([
        request(instance.app)
          .post(`/api/patients/${patientId}/entries/${targetEntry.id}/void`)
          .set('Cookie', cookiePair)
          .send({ reason: 'Concurrent void attempt A' }),
        request(instance.app)
          .post(`/api/patients/${patientId}/entries/${targetEntry.id}/void`)
          .set('Cookie', cookiePair)
          .send({ reason: 'Concurrent void attempt B' }),
      ]);

      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      const conflictRes = resA.status === 409 ? resA : resB;
      expect(conflictRes.body.error.code).toBe('TERMINAL_STATE_CONFLICT');

      const persisted = await instance.repos.entries.findById(targetEntry.id);
      expect(persisted?.status).toBe('VOIDED');

      const voidAudits = instance.db
        .prepare("SELECT id FROM audit_events WHERE action = 'ENTRY_VOID' AND resource_id = ?")
        .all(targetEntry.id);
      expect(voidAudits).toHaveLength(1);
    });
  });

  // =========================================================================
  // Category 3 — Data Redaction & Zero-PHI Leakage
  // =========================================================================
  describe('Category 3 — Data Redaction & Zero-PHI Leakage (INV-D4)', () => {
    it('never leaks canary PHI or stack traces in 400, 403, 405, 409, or 500 responses, structured logs, or audit events', async () => {
      const { instance, seeded, capturedLines } = await setupRedTeamApp();

      const CANARY_NAME = 'Canary Patient Name';
      const CANARY_DOB = '1988-07-04';
      const CANARY_MRN = 'MRN-CANARY-999';
      const CANARY_CLINICAL = 'Severe anaphylaxis to penicillin';
      const CANARY_PASSWORD = 'SuperSecretPass999!';
      const allCanaries = [
        CANARY_NAME,
        CANARY_DOB,
        CANARY_MRN,
        CANARY_CLINICAL,
        CANARY_PASSWORD,
      ];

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

      const patient1Id = seeded.patients.primary.id;
      const patient1EntryId = seeded.entries.primaryEntries[0]!.id;
      const patient2Id = seeded.patients.secondary.id;

      const errorResponses: Array<{ label: string; status: number; body: unknown }> = [];

      // 1. 400 Validation error (invalid patient DOB + canary PHI)
      const res400Patient = await clinicianAgent.post('/api/patients').send({
        fullName: CANARY_NAME,
        dateOfBirth: '1988-02-31',
        mrn: CANARY_MRN,
      });
      expect(res400Patient.status).toBe(400);
      errorResponses.push({ label: '400-patient', status: res400Patient.status, body: res400Patient.body });

      // 2. 400 Validation error (invalid clinical entry + canary clinical text)
      const res400Entry = await clinicianAgent.post(`/api/patients/${patient1Id}/entries`).send({
        category: 'ALLERGY',
        payload: {
          substance: '',
          reaction: CANARY_CLINICAL,
          severity: 'SEVERE',
          notes: `${CANARY_NAME} ${CANARY_DOB} ${CANARY_MRN}`,
        },
      });
      expect(res400Entry.status).toBe(400);
      errorResponses.push({ label: '400-entry', status: res400Entry.status, body: res400Entry.body });

      // 3. 400 Validation error (bad login email + canary password)
      const res400Login = await request(instance.app)
        .post('/api/auth/login')
        .send({ email: 'not-an-email', password: CANARY_PASSWORD });
      expect(res400Login.status).toBe(400);
      errorResponses.push({ label: '400-login', status: res400Login.status, body: res400Login.body });

      // 4. 403 Auth denial carrying canary PHI in request body
      const res403Idor = await clinicianAgent.post(`/api/patients/${patient2Id}/entries`).send({
        category: 'ALLERGY',
        payload: {
          substance: CANARY_NAME,
          reaction: CANARY_CLINICAL,
          severity: 'LIFE_THREATENING',
          notes: `${CANARY_DOB} ${CANARY_MRN} ${CANARY_PASSWORD}`,
        },
      });
      expect(res403Idor.status).toBe(403);
      errorResponses.push({ label: '403-idor', status: res403Idor.status, body: res403Idor.body });

      // 5. 405 Method Not Allowed carrying canary PHI
      const res405Entry = await clinicianAgent
        .put(`/api/patients/${patient1Id}/entries/${patient1EntryId}`)
        .send({
          fullName: CANARY_NAME,
          dateOfBirth: CANARY_DOB,
          mrn: CANARY_MRN,
          notes: CANARY_CLINICAL,
          password: CANARY_PASSWORD,
        });
      expect(res405Entry.status).toBe(405);
      errorResponses.push({ label: '405-entry', status: res405Entry.status, body: res405Entry.body });

      // 6. 409 Conflict (duplicate MRN carrying canary PHI)
      await clinicianAgent
        .post('/api/patients')
        .send({
          fullName: CANARY_NAME,
          dateOfBirth: CANARY_DOB,
          mrn: CANARY_MRN,
        })
        .expect(201);

      const res409Dup = await clinicianAgent.post('/api/patients').send({
        fullName: CANARY_NAME,
        dateOfBirth: CANARY_DOB,
        mrn: CANARY_MRN,
      });
      expect(res409Dup.status).toBe(409);
      errorResponses.push({ label: '409-dup-mrn', status: res409Dup.status, body: res409Dup.body });

      // 7. 500 Unexpected internal error whose raw Error message embeds ALL canary PHI strings
      vi.spyOn(instance.repos.patients, 'findByMrn').mockRejectedValueOnce(
        new Error(
          `SQLITE_INTERNAL_CRASH: fullName=${CANARY_NAME} dob=${CANARY_DOB} mrn=${CANARY_MRN} allergy="${CANARY_CLINICAL}" password=${CANARY_PASSWORD}`,
        ),
      );
      const res500 = await clinicianAgent.post('/api/patients').send({
        fullName: CANARY_NAME,
        dateOfBirth: CANARY_DOB,
        mrn: 'MRN-TRIGGER-500',
      });
      expect(res500.status).toBe(500);
      expect(res500.body.error.code).toBe('INTERNAL_ERROR');
      errorResponses.push({ label: '500-internal', status: res500.status, body: res500.body });

      // Assert zero canary PHI and zero stack traces across EVERY error response JSON
      for (const item of errorResponses) {
        const serialized = JSON.stringify(item.body);
        for (const canary of allCanaries) {
          expect(serialized, `${item.label} response leaked "${canary}"`).not.toContain(canary);
        }
        expect(serialized, `${item.label} response leaked stack trace`).not.toMatch(
          /\bat\s+\S+\s*\(|src\/server\/|src\/domain\/|SQLITE_INTERNAL_CRASH/,
        );
      }

      // Assert zero canary PHI and zero stack traces across captured structured logs
      expect(capturedLines.length).toBeGreaterThan(0);
      const combinedLogs = capturedLines.join('\n');
      for (const canary of allCanaries) {
        expect(combinedLogs, `structured logs leaked "${canary}"`).not.toContain(canary);
      }
      expect(combinedLogs).not.toMatch(/\bat\s+\S+\s*\(|SQLITE_INTERNAL_CRASH/);

      // Assert zero canary PHI across all /api/audit event rows
      const auditRes = await adminAgent.get('/api/audit').expect(200);
      const serializedAudit = JSON.stringify(auditRes.body.events);
      for (const canary of allCanaries) {
        expect(serializedAudit, `/api/audit leaked "${canary}"`).not.toContain(canary);
      }
    });
  });

  // =========================================================================
  // Category 4 — Terminal-State Mutation & Audit Tamper Resistance
  // =========================================================================
  describe('Category 4 — Terminal-State Mutation & Audit Tamper Resistance (INV-D2, INV-D3)', () => {
    it('rejects amend and void on both VOIDED and SUPERSEDED entries with 409', async () => {
      const { instance, seeded } = await setupRedTeamApp();

      const clinicianAgent = request.agent(instance.app);
      await clinicianAgent
        .post('/api/auth/login')
        .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
        .expect(200);

      const patientId = seeded.patients.primary.id;
      const entryToSupersede = seeded.entries.primaryEntries[0]!;
      const entryToVoid = seeded.entries.primaryEntries[1]!;

      // Transition entry 1 -> SUPERSEDED
      await clinicianAgent
        .post(`/api/patients/${patientId}/entries/${entryToSupersede.id}/amend`)
        .send({
          reason: 'Clinical refinement prior to terminal-state probe',
          payload: {
            code: 'I10',
            description: 'Confirmed stage 2 hypertension',
            severity: 'SEVERE',
          },
        })
        .expect(201);

      // Transition entry 2 -> VOIDED
      await clinicianAgent
        .post(`/api/patients/${patientId}/entries/${entryToVoid.id}/void`)
        .send({ reason: 'Recorded on incorrect chart prior to terminal-state probe' })
        .expect(200);

      // Attempt amend + void on SUPERSEDED
      const amendSuperseded = await clinicianAgent
        .post(`/api/patients/${patientId}/entries/${entryToSupersede.id}/amend`)
        .send({
          reason: 'Illegal re-amend of superseded entry',
          payload: { code: 'I10', description: 'Illegal' },
        });
      expect(amendSuperseded.status).toBe(409);
      expect(amendSuperseded.body.error.code).toBe('TERMINAL_STATE_CONFLICT');

      const voidSuperseded = await clinicianAgent
        .post(`/api/patients/${patientId}/entries/${entryToSupersede.id}/void`)
        .send({ reason: 'Illegal void of superseded entry' });
      expect(voidSuperseded.status).toBe(409);
      expect(voidSuperseded.body.error.code).toBe('TERMINAL_STATE_CONFLICT');

      // Attempt amend + void on VOIDED
      const amendVoided = await clinicianAgent
        .post(`/api/patients/${patientId}/entries/${entryToVoid.id}/amend`)
        .send({
          reason: 'Illegal amend of voided entry',
          payload: { name: 'Lisinopril', dosage: '20 mg', frequency: 'Daily' },
        });
      expect(amendVoided.status).toBe(409);
      expect(amendVoided.body.error.code).toBe('TERMINAL_STATE_CONFLICT');

      const voidVoided = await clinicianAgent
        .post(`/api/patients/${patientId}/entries/${entryToVoid.id}/void`)
        .send({ reason: 'Illegal re-void of voided entry' });
      expect(voidVoided.status).toBe(409);
      expect(voidVoided.body.error.code).toBe('TERMINAL_STATE_CONFLICT');
    });

    it('rejects PUT, PATCH, DELETE on clinical entries and /api/audit with 405, Allow header, and DENIED audit events', async () => {
      const { instance, seeded } = await setupRedTeamApp();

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
      const entryId = seeded.entries.primaryEntries[0]!.id;

      const beforeDenied = await adminAgent.get('/api/audit?outcome=DENIED').expect(200);
      const initialDeniedCount = (beforeDenied.body.events as AuditEvent[]).length;

      for (const method of ['put', 'patch', 'delete'] as const) {
        const res = await clinicianAgent[method](
          `/api/patients/${patientId}/entries/${entryId}`,
        ).send({ payload: { code: 'TAMPER' } });
        expect(res.status).toBe(405);
        expect(res.headers.allow).toBe('POST');
        expect(res.body.error.code).toBe('METHOD_NOT_ALLOWED');
      }

      for (const method of ['put', 'patch', 'delete'] as const) {
        const res = await adminAgent[method]('/api/audit').send({ outcome: 'TAMPERED' });
        expect(res.status).toBe(405);
        expect(res.headers.allow).toBe('GET');
        expect(res.body.error.code).toBe('METHOD_NOT_ALLOWED');
      }

      const afterDenied = await adminAgent.get('/api/audit?outcome=DENIED').expect(200);
      const newDeniedEvents = (afterDenied.body.events as AuditEvent[]).slice(initialDeniedCount);
      expect(newDeniedEvents.length).toBeGreaterThanOrEqual(6);

      const entryDenied = newDeniedEvents.filter((ev) => ev.resourceType === 'CLINICAL_ENTRY');
      const auditDenied = newDeniedEvents.filter((ev) => ev.resourceType === 'AUDIT');
      expect(entryDenied.length).toBeGreaterThanOrEqual(3);
      expect(auditDenied.length).toBeGreaterThanOrEqual(3);
    });

    it('aborts direct SQLite UPDATE/DELETE tampering on audit_events and clinical_entries while keeping hash chain valid', async () => {
      const { instance, seeded } = await setupRedTeamApp();
      const { db } = instance;

      const adminAgent = request.agent(instance.app);
      await adminAgent
        .post('/api/auth/login')
        .send({ email: 'admin@clinic.local', password: 'AdminPass123!' })
        .expect(200);

      const activeEntryId = seeded.entries.primaryEntries[0]!.id;
      const secondEntryId = seeded.entries.primaryEntries[1]!.id;

      // Legitimately void secondEntry so we can also probe terminal row tampering
      await adminAgent
        .post(`/api/patients/${seeded.patients.primary.id}/entries/${secondEntryId}/void`)
        .send({ reason: 'Voided before direct SQLite tamper probe' })
        .expect(200);

      // Direct SQLite UPDATE & DELETE on audit_events must be aborted by triggers
      expect(() => {
        db.prepare("UPDATE audit_events SET outcome = 'FAILURE' WHERE sequence = 1").run();
      }).toThrow(/audit_events is append-only/);

      expect(() => {
        db.prepare("UPDATE audit_events SET entry_hash = 'forged' WHERE sequence = 1").run();
      }).toThrow(/audit_events is append-only/);

      expect(() => {
        db.prepare('DELETE FROM audit_events WHERE sequence = 1').run();
      }).toThrow(/audit_events is append-only/);

      // Direct SQLite UPDATE & DELETE on clinical_entries must be aborted by triggers
      expect(() => {
        db.prepare('DELETE FROM clinical_entries WHERE id = ?').run(activeEntryId);
      }).toThrow(/clinical_entries cannot be deleted/);

      expect(() => {
        db.prepare("UPDATE clinical_entries SET payload_json = '{\"tampered\":true}' WHERE id = ?").run(
          activeEntryId,
        );
      }).toThrow(/clinical_entries is immutable/);

      expect(() => {
        db.prepare("UPDATE clinical_entries SET status = 'ACTIVE' WHERE id = ?").run(secondEntryId);
      }).toThrow(/clinical_entries is immutable/);

      // Audit hash chain verification must remain completely valid after all tamper attempts
      const verifyRes = await adminAgent.get('/api/audit/verify').expect(200);
      expect(verifyRes.body.valid).toBe(true);
      expect(verifyRes.body.checkedCount).toBeGreaterThan(0);
    });
  });
});
