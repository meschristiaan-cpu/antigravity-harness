import { describe, expect, it } from 'vitest';
import { isDomainError, type SessionUser } from '../../src/contracts';
import {
  createAuditService,
  createAuthService,
  createInMemoryRepositories,
} from '../../src/domain';

describe('Auth & RBAC Unit Tests', () => {
  it('rejects malformed scrypt hashes safely without throwing', async () => {
    const repos = createInMemoryRepositories();
    const auth = createAuthService({ users: repos.users, sessions: repos.sessions });

    expect(await auth.verifyPassword('Password123!', '')).toBe(false);
    expect(await auth.verifyPassword('Password123!', 'scrypt$100$8$1$aa$bb')).toBe(false); // N not power of 2
    expect(await auth.verifyPassword('Password123!', 'scrypt$16384$8$1$zzz$1234')).toBe(false); // non-hex
    expect(await auth.verifyPassword('Password123!', 'bcrypt$10$abc')).toBe(false);
    expect(await auth.verifyPassword('Password123!', 'scrypt$16384$8$1$a$bb')).toBe(false); // odd hex length
  });

  it('enforces exact session expiry boundaries, case-insensitive login email, and admin session revocation', async () => {
    const start = new Date('2026-04-01T12:00:00.000Z');
    const ttlMs = 10_000;
    const repos = createInMemoryRepositories();
    const audit = createAuditService({ audit: repos.audit, now: () => start });
    const auth = createAuthService({
      users: repos.users,
      sessions: repos.sessions,
      audit,
      sessionTtlMs: ttlMs,
      now: () => start,
    });

    const hash = await auth.hashPassword('SecurePass99!');
    await repos.users.create({
      id: 'clin-1',
      email: 'dr.smith@clinic.example',
      fullName: 'Dr. Smith',
      role: 'CLINICIAN',
      passwordHash: hash,
      createdAt: start.toISOString(),
    });

    // Mixed-case email still logs in
    const login = await auth.login({
      email: '  DR.SMITH@CLINIC.EXAMPLE ',
      password: 'SecurePass99!',
    });

    // 1ms before expiry is valid
    const justBefore = new Date(start.getTime() + ttlMs - 1);
    const valid = await auth.validateSession(login.sessionToken, justBefore);
    expect(valid.sessionId).toBe(login.sessionId);

    // Exact expiry timestamp is expired
    const exactExpiry = new Date(start.getTime() + ttlMs);
    let expiryErr: unknown;
    try {
      await auth.validateSession(login.sessionToken, exactExpiry);
    } catch (err) {
      expiryErr = err;
    }
    expect(
      isDomainError(expiryErr) &&
        expiryErr.code === 'AUTH_SESSION_EXPIRED' &&
        expiryErr.statusCode === 401,
    ).toBe(true);

    // Admin revoking another user's session by sessionId emits AUTH_SESSION_REVOKED
    const admin: SessionUser = {
      id: 'admin-1',
      email: 'admin@clinic.example',
      fullName: 'Admin',
      role: 'ADMIN',
    };
    await auth.revokeSession(login.sessionId, admin);

    let revokedErr: unknown;
    try {
      await auth.validateSession(login.sessionToken, start);
    } catch (err) {
      revokedErr = err;
    }
    expect(
      isDomainError(revokedErr) &&
        revokedErr.code === 'SESSION_REVOKED' &&
        revokedErr.statusCode === 401,
    ).toBe(true);

    const events = await repos.audit.listAllOrdered();
    expect(
      events.some(
        (e) =>
          e.actorId === admin.id &&
          e.action === 'AUTH_SESSION_REVOKED' &&
          e.resourceId === login.sessionId &&
          e.outcome === 'SUCCESS',
      ),
    ).toBe(true);
  });

  it('enforces PATIENT self-access when linked and returns 404 for ADMIN on null patient target', () => {
    const repos = createInMemoryRepositories();
    const auth = createAuthService({ users: repos.users, sessions: repos.sessions });

    const admin: SessionUser = {
      id: 'admin-1',
      email: 'admin@clinic.example',
      fullName: 'Admin',
      role: 'ADMIN',
    };
    const patientSelf: SessionUser = {
      id: 'pat-u-1',
      email: 'self@clinic.example',
      fullName: 'Self Patient',
      role: 'PATIENT',
    };

    expect(() =>
      auth.assertPatientAccess(patientSelf, {
        id: 'p-1',
        assignedClinicianIds: ['clin-1'],
        patientUserId: 'pat-u-1',
      }),
    ).not.toThrow();

    let adminNullErr: unknown;
    try {
      auth.assertPatientAccess(admin, null);
    } catch (err) {
      adminNullErr = err;
    }
    expect(
      isDomainError(adminNullErr) &&
        adminNullErr.code === 'NOT_FOUND' &&
        adminNullErr.statusCode === 404,
    ).toBe(true);
  });
});
