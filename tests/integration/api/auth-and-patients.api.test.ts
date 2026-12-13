import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp, type AppInstance } from '../../../src/server/app';
import { SESSION_COOKIE_NAME } from '../../../src/server/cookies';
import { seedDemoClinicData, type SeededClinicData } from '../../../src/server/seed';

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

describe('Auth, RBAC, Sessions & Patient Registry API (SQLite + Supertest)', () => {
  const activeApps: AppInstance[] = [];
  const tempDirs: string[] = [];

  async function setupSeededApp(options?: Parameters<typeof createApp>[0]): Promise<{
    instance: AppInstance;
    seeded: SeededClinicData;
  }> {
    const instance = createApp({
      dbPath: ':memory:',
      cookieSecret: 'test-integration-cookie-secret-32bytes!',
      logSink: () => {},
      ...options,
    });
    activeApps.push(instance);
    const seeded = await seedDemoClinicData(
      instance.repos,
      instance.services.auth,
      instance.services.dossier,
    );
    return { instance, seeded };
  }

  afterEach(() => {
    while (activeApps.length > 0) {
      activeApps.pop()?.close();
    }
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('serves /api/health publicly with security headers and rejects unauthenticated protected routes with 401', async () => {
    const { instance } = await setupSeededApp();

    const healthRes = await request(instance.app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body).toEqual({ status: 'ok' });
    expect(healthRes.headers['x-content-type-options']).toBe('nosniff');
    expect(healthRes.headers['x-frame-options']).toBe('DENY');
    expect(healthRes.headers['cache-control']).toBe('no-store');
    expect(healthRes.headers['x-powered-by']).toBeUndefined();

    for (const [method, path] of [
      ['get', '/api/auth/me'],
      ['post', '/api/auth/logout'],
      ['get', '/api/patients'],
      ['get', '/api/audit'],
      ['get', '/api/audit/verify'],
    ] as const) {
      const res = await request(instance.app)[method](path);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('AUTH_UNAUTHENTICATED');
    }
  });

  it('sets HttpOnly + SameSite=Strict signed cookie on login, rejects tampered cookies, and blocks replay after logout', async () => {
    const { instance } = await setupSeededApp({ secureCookie: true });

    // Invalid credentials -> 401 without cookie
    const badLogin = await request(instance.app)
      .post('/api/auth/login')
      .send({ email: 'clinician@clinic.local', password: 'WrongPassword123!' });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('AUTH_INVALID_CREDENTIALS');
    expect(badLogin.headers['set-cookie']).toBeUndefined();

    // Valid credentials -> 200 + strict cookie attributes
    const loginRes = await request(instance.app)
      .post('/api/auth/login')
      .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user).toMatchObject({
      email: 'clinician@clinic.local',
      role: 'CLINICIAN',
      fullName: 'Dr. Marcus Webb',
    });
    expect(loginRes.body.user.passwordHash).toBeUndefined();
    expect(loginRes.body.sessionToken).toBeUndefined();

    const setCookies = loginRes.headers['set-cookie'];
    const rawCookieHeader = Array.isArray(setCookies) ? setCookies[0]! : String(setCookies);
    expect(rawCookieHeader).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(rawCookieHeader).toContain('HttpOnly');
    expect(rawCookieHeader).toContain('SameSite=Strict');
    expect(rawCookieHeader).toContain('Path=/');
    expect(rawCookieHeader).toContain('Secure');

    const cookiePair = extractCookiePair(setCookies);

    // Tampered cookie signature -> 401
    const tamperedCookie = `${cookiePair.slice(0, -4)}XXXX`;
    const tamperedRes = await request(instance.app)
      .get('/api/auth/me')
      .set('Cookie', tamperedCookie);
    expect(tamperedRes.status).toBe(401);
    expect(tamperedRes.body.error.code).toBe('AUTH_UNAUTHENTICATED');

    // Valid cookie -> /api/auth/me succeeds
    const meRes = await request(instance.app).get('/api/auth/me').set('Cookie', cookiePair);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('clinician@clinic.local');

    // Logout -> 204 and clears cookie
    const logoutRes = await request(instance.app)
      .post('/api/auth/logout')
      .set('Cookie', cookiePair);
    expect(logoutRes.status).toBe(204);
    const clearedHeader = Array.isArray(logoutRes.headers['set-cookie'])
      ? logoutRes.headers['set-cookie'].join(';')
      : String(logoutRes.headers['set-cookie'] ?? '');
    expect(clearedHeader).toContain(`${SESSION_COOKIE_NAME}=;`);

    // Replay of revoked cookie -> 401 SESSION_REVOKED
    const replayRes = await request(instance.app)
      .get('/api/auth/me')
      .set('Cookie', cookiePair);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('SESSION_REVOKED');
  });

  it('rejects expired sessions with 401 AUTH_SESSION_EXPIRED', async () => {
    let currentTime = new Date('2026-01-01T10:00:00.000Z');
    const { instance } = await setupSeededApp({
      sessionTtlMs: 60_000,
      now: () => currentTime,
    });

    const loginRes = await request(instance.app)
      .post('/api/auth/login')
      .send({ email: 'admin@clinic.local', password: 'AdminPass123!' });
    const cookiePair = extractCookiePair(loginRes.headers['set-cookie']);

    // Still valid before expiry
    const okRes = await request(instance.app).get('/api/auth/me').set('Cookie', cookiePair);
    expect(okRes.status).toBe(200);

    // Advance past TTL
    currentTime = new Date('2026-01-01T10:02:00.000Z');
    const expiredRes = await request(instance.app)
      .get('/api/auth/me')
      .set('Cookie', cookiePair);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('AUTH_SESSION_EXPIRED');
  });

  it('enforces RBAC, patient CRUD, duplicate MRN 409, and cross-clinician anti-IDOR 403 isolation', async () => {
    const { instance, seeded } = await setupSeededApp();

    // Idempotency check: re-running seed does not duplicate records
    const reseeded = await seedDemoClinicData(
      instance.repos,
      instance.services.auth,
      instance.services.dossier,
    );
    expect(reseeded.patients.primary.id).toBe(seeded.patients.primary.id);
    expect(reseeded.patients.secondary.id).toBe(seeded.patients.secondary.id);

    const adminAgent = request.agent(instance.app);
    await adminAgent
      .post('/api/auth/login')
      .send({ email: 'admin@clinic.local', password: 'AdminPass123!' })
      .expect(200);

    const clinician1Agent = request.agent(instance.app);
    await clinician1Agent
      .post('/api/auth/login')
      .send({ email: 'clinician@clinic.local', password: 'ClinicianPass123!' })
      .expect(200);

    const patientAgent = request.agent(instance.app);
    await patientAgent
      .post('/api/auth/login')
      .send({ email: 'patient@clinic.local', password: 'PatientPass123!' })
      .expect(200);

    // PATIENT role rejected with 403 on patient registry routes
    const patientListRes = await patientAgent.get('/api/patients');
    expect(patientListRes.status).toBe(403);
    expect(patientListRes.body.error.code).toBe('AUTH_FORBIDDEN');

    const patientCreateRes = await patientAgent.post('/api/patients').send({
      fullName: 'Forbidden Patient',
      dateOfBirth: '1991-02-03',
      mrn: 'MRN-FORBIDDEN',
    });
    expect(patientCreateRes.status).toBe(403);
    expect(patientCreateRes.body.error.code).toBe('AUTH_FORBIDDEN');

    const patientReadRes = await patientAgent.get(
      `/api/patients/${seeded.patients.primary.id}`,
    );
    expect(patientReadRes.status).toBe(403);

    // Clinician 1 only sees assigned patient (MRN-1001), never MRN-1002
    const c1List = await clinician1Agent.get('/api/patients').expect(200);
    expect(c1List.body.patients).toHaveLength(1);
    expect(c1List.body.patients[0].mrn).toBe('MRN-1001');

    // Clinician 1 reading MRN-1002 (assigned only to clinician 2) -> 403 without PHI leak
    const idorRes = await clinician1Agent.get(
      `/api/patients/${seeded.patients.secondary.id}`,
    );
    expect(idorRes.status).toBe(403);
    expect(idorRes.body.error.code).toBe('AUTH_FORBIDDEN');
    expect(JSON.stringify(idorRes.body)).not.toContain('Samira Chen');
    expect(JSON.stringify(idorRes.body)).not.toContain('MRN-1002');

    // Clinician 1 probing nonexistent patient also receives 403 (no existence oracle)
    const nonExistentRes = await clinician1Agent.get('/api/patients/non-existent-id');
    expect(nonExistentRes.status).toBe(403);
    expect(nonExistentRes.body.error.code).toBe('AUTH_FORBIDDEN');

    // Clinician 1 registers a new patient -> 201 and auto-assigned
    const createdRes = await clinician1Agent
      .post('/api/patients')
      .send({
        fullName: 'Marcus Sterling',
        dateOfBirth: '1975-08-22',
        mrn: 'MRN-2001',
      })
      .expect(201);
    expect(createdRes.body.patient.mrn).toBe('MRN-2001');
    expect(createdRes.body.patient.assignedClinicianIds).toContain(seeded.users.clinician.id);

    // Duplicate MRN -> 409 DUPLICATE_MRN
    const dupRes = await adminAgent.post('/api/patients').send({
      fullName: 'Duplicate Name',
      dateOfBirth: '1980-01-01',
      mrn: 'MRN-2001',
      assignedClinicianIds: [seeded.users.clinician2.id],
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('DUPLICATE_MRN');

    // Invalid calendar DOB -> 400 VALIDATION_ERROR without leaking PHI
    const invalidDobRes = await clinician1Agent.post('/api/patients').send({
      fullName: 'TopSecret Patient Name',
      dateOfBirth: '2024-02-30',
      mrn: 'MRN-SECRET-400',
    });
    expect(invalidDobRes.status).toBe(400);
    expect(invalidDobRes.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(invalidDobRes.body)).not.toContain('TopSecret Patient Name');
    expect(JSON.stringify(invalidDobRes.body)).not.toContain('MRN-SECRET-400');

    // Malformed JSON -> 400 VALIDATION_ERROR
    const badJsonRes = await clinician1Agent
      .post('/api/patients')
      .set('Content-Type', 'application/json')
      .send('{"fullName": "Broken');
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.body.error.code).toBe('VALIDATION_ERROR');

    // Admin sees all 3 patients and gets 404 for nonexistent ID
    const adminList = await adminAgent.get('/api/patients').expect(200);
    expect(adminList.body.patients).toHaveLength(3);
    const adminMissing = await adminAgent.get('/api/patients/does-not-exist');
    expect(adminMissing.status).toBe(404);
  });

  it('enables WAL mode and foreign_keys on file-backed SQLite databases', () => {
    const dir = mkdtempSync(join(tmpdir(), 'medical-dossier-wal-'));
    tempDirs.push(dir);
    const dbPath = join(dir, 'nested', 'clinic.db');

    const instance = createApp({
      dbPath,
      cookieSecret: 'file-db-test-cookie-secret-32bytes!',
      logSink: () => {},
    });
    activeApps.push(instance);

    const journalMode = instance.db.prepare('PRAGMA journal_mode;').get() as {
      journal_mode: string;
    };
    const foreignKeys = instance.db.prepare('PRAGMA foreign_keys;').get() as {
      foreign_keys: number;
    };

    expect(journalMode.journal_mode.toLowerCase()).toBe('wal');
    expect(Number(foreignKeys.foreign_keys)).toBe(1);
  });
});
