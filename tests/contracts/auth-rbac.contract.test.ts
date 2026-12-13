import { describe, expect, it } from 'vitest';
import {
  DomainError,
  isDomainError,
  type SessionUser,
} from '../../src/contracts';
import {
  createAuditService,
  createAuthService,
  createInMemoryRepositories,
} from '../../src/domain';

async function expectDomainError(
  fn: () => Promise<unknown> | unknown,
  expectedCode: DomainError['code'],
  expectedStatus: number,
): Promise<DomainError> {
  try {
    await fn();
  } catch (err) {
    expect(isDomainError(err)).toBe(true);
    if (isDomainError(err)) {
      expect(err.code).toBe(expectedCode);
      expect(err.statusCode).toBe(expectedStatus);
      return err;
    }
  }
  throw new Error(`Expected DomainError(${expectedCode}, ${expectedStatus}) to be thrown`);
}

describe('Auth & RBAC Contract (AC-1, AC-2, INV-D1)', () => {
  it('hashes passwords with unique per-password salts and verifies correctly', async () => {
    const repos = createInMemoryRepositories();
    const audit = createAuditService({ audit: repos.audit });
    const auth = createAuthService({
      users: repos.users,
      sessions: repos.sessions,
      audit,
    });

    const plain = 'Sup3r-S3cure-Clinic!';
    const hash1 = await auth.hashPassword(plain);
    const hash2 = await auth.hashPassword(plain);

    expect(hash1).not.toContain(plain);
    expect(hash1).not.toBe(hash2);
    expect(await auth.verifyPassword(plain, hash1)).toBe(true);
    expect(await auth.verifyPassword(plain, hash2)).toBe(true);
    expect(await auth.verifyPassword('wrong-password-123', hash1)).toBe(false);
    expect(await auth.verifyPassword(plain, 'malformed-hash')).toBe(false);
  });

  it('logs in valid users, issues revocable TTL sessions, and records audit events', async () => {
    let currentTime = new Date('2026-01-15T10:00:00.000Z');
    const repos = createInMemoryRepositories();
    const audit = createAuditService({
      audit: repos.audit,
      now: () => currentTime,
    });
    const auth = createAuthService({
      users: repos.users,
      sessions: repos.sessions,
      audit,
      sessionTtlMs: 60 * 60 * 1000, // 1 hour
      now: () => currentTime,
    });

    const passwordHash = await auth.hashPassword('ClinicianPass123!');
    await repos.users.create({
      id: 'clinician-1',
      email: 'dr.ada@clinic.example',
      fullName: 'Dr. Ada Lovelace',
      role: 'CLINICIAN',
      passwordHash,
      createdAt: currentTime.toISOString(),
    });

    const loginResult = await auth.login({
      email: 'dr.ada@clinic.example',
      password: 'ClinicianPass123!',
    });

    expect(loginResult.sessionId).toBeTruthy();
    expect(loginResult.sessionToken).toBeTruthy();
    expect(loginResult.sessionToken.length).toBeGreaterThanOrEqual(32);
    expect(new Date(loginResult.expiresAt).getTime()).toBe(
      currentTime.getTime() + 60 * 60 * 1000,
    );
    expect(loginResult.user).toEqual({
      id: 'clinician-1',
      email: 'dr.ada@clinic.example',
      fullName: 'Dr. Ada Lovelace',
      role: 'CLINICIAN',
    });
    expect('passwordHash' in loginResult.user).toBe(false);

    // Valid session within TTL
    const validated = await auth.validateSession(loginResult.sessionToken, currentTime);
    expect(validated.user.id).toBe('clinician-1');
    expect(validated.sessionId).toBe(loginResult.sessionId);

    // Expired session past TTL
    const afterExpiry = new Date(currentTime.getTime() + 61 * 60 * 1000);
    await expectDomainError(
      () => auth.validateSession(loginResult.sessionToken, afterExpiry),
      'AUTH_SESSION_EXPIRED',
      401,
    );

    // Revoked session immediately rejected even before expiry
    currentTime = new Date('2026-01-15T10:15:00.000Z');
    await auth.revokeSession(loginResult.sessionToken, loginResult.user);
    await expectDomainError(
      () => auth.validateSession(loginResult.sessionToken, currentTime),
      'SESSION_REVOKED',
      401,
    );

    // Audit trail recorded login success and logout/revocation
    const auditEvents = await repos.audit.listAllOrdered();
    expect(
      auditEvents.some((e) => e.action === 'AUTH_LOGIN' && e.outcome === 'SUCCESS'),
    ).toBe(true);
    expect(
      auditEvents.some(
        (e) =>
          (e.action === 'AUTH_LOGOUT' || e.action === 'AUTH_SESSION_REVOKED') &&
          e.outcome === 'SUCCESS',
      ),
    ).toBe(true);
  });

  it('rejects invalid credentials and unknown session tokens with 401 and logs failures without secrets', async () => {
    const repos = createInMemoryRepositories();
    const audit = createAuditService({ audit: repos.audit });
    const auth = createAuthService({
      users: repos.users,
      sessions: repos.sessions,
      audit,
    });

    const passwordHash = await auth.hashPassword('CorrectHorseBattery1!');
    await repos.users.create({
      id: 'admin-1',
      email: 'admin@clinic.example',
      fullName: 'Clinic Admin',
      role: 'ADMIN',
      passwordHash,
      createdAt: new Date().toISOString(),
    });

    await expectDomainError(
      () =>
        auth.login({
          email: 'admin@clinic.example',
          password: 'WrongPassword999!',
        }),
      'AUTH_INVALID_CREDENTIALS',
      401,
    );

    await expectDomainError(
      () =>
        auth.login({
          email: 'nobody@clinic.example',
          password: 'WrongPassword999!',
        }),
      'AUTH_INVALID_CREDENTIALS',
      401,
    );

    await expectDomainError(
      () => auth.validateSession('nonexistent-session-token'),
      'AUTH_UNAUTHENTICATED',
      401,
    );

    const auditEvents = await repos.audit.listAllOrdered();
    const failureEvents = auditEvents.filter(
      (e) => e.action === 'AUTH_LOGIN' && e.outcome === 'FAILURE',
    );
    expect(failureEvents.length).toBe(2);
    expect(JSON.stringify(failureEvents)).not.toContain('WrongPassword999!');
    expect(JSON.stringify(failureEvents)).not.toContain('admin@clinic.example');
  });

  it('enforces RBAC role guards and anti-IDOR patient access rules', async () => {
    const repos = createInMemoryRepositories();
    const auth = createAuthService({
      users: repos.users,
      sessions: repos.sessions,
    });

    const admin: SessionUser = {
      id: 'admin-1',
      email: 'admin@clinic.example',
      fullName: 'Admin One',
      role: 'ADMIN',
    };
    const assignedClinician: SessionUser = {
      id: 'clin-1',
      email: 'clin1@clinic.example',
      fullName: 'Dr. Assigned',
      role: 'CLINICIAN',
    };
    const unassignedClinician: SessionUser = {
      id: 'clin-2',
      email: 'clin2@clinic.example',
      fullName: 'Dr. Unassigned',
      role: 'CLINICIAN',
    };
    const patientUser: SessionUser = {
      id: 'pat-user-1',
      email: 'patient@clinic.example',
      fullName: 'Patient User',
      role: 'PATIENT',
    };

    // assertRole checks
    await expectDomainError(
      () => auth.assertRole(null, ['ADMIN', 'CLINICIAN']),
      'AUTH_UNAUTHENTICATED',
      401,
    );
    expect(() => auth.assertRole(admin, ['ADMIN'])).not.toThrow();
    await expectDomainError(
      () => auth.assertRole(assignedClinician, ['ADMIN']),
      'AUTH_FORBIDDEN',
      403,
    );
    await expectDomainError(
      () => auth.assertRole(patientUser, ['ADMIN', 'CLINICIAN']),
      'AUTH_FORBIDDEN',
      403,
    );

    // assertPatientAccess checks
    const patientTarget = {
      id: 'patient-100',
      assignedClinicianIds: ['clin-1'],
      patientUserId: 'pat-user-other',
    };

    await expectDomainError(
      () => auth.assertPatientAccess(null, patientTarget),
      'AUTH_UNAUTHENTICATED',
      401,
    );
    expect(() => auth.assertPatientAccess(admin, patientTarget)).not.toThrow();
    expect(() => auth.assertPatientAccess(assignedClinician, patientTarget)).not.toThrow();

    // Anti-IDOR: unassigned clinician gets 403 for both real unassigned patient and missing patient
    await expectDomainError(
      () => auth.assertPatientAccess(unassignedClinician, patientTarget),
      'AUTH_FORBIDDEN',
      403,
    );
    await expectDomainError(
      () => auth.assertPatientAccess(unassignedClinician, null),
      'AUTH_FORBIDDEN',
      403,
    );
    await expectDomainError(
      () => auth.assertPatientAccess(patientUser, patientTarget),
      'AUTH_FORBIDDEN',
      403,
    );
  });
});
