import { describe, expect, it } from 'vitest';
import {
  DomainError,
  GENESIS_AUDIT_HASH,
  isDomainError,
  REDACTED_VALUE,
  type LogEntry,
  type SessionUser,
} from '../../src/contracts';
import {
  createAuditService,
  createAuthService,
  createInMemoryRepositories,
  createSafeLogger,
  redactPhi,
  sanitizeErrorResponse,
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

describe('Append-Only Hash-Chained Audit & Zero-PHI Redaction Contract (AC-5, AC-6, INV-D3, INV-D4)', () => {
  it('writes SHA-256 hash-chained audit events and detects out-of-band tampering via verifyChain', async () => {
    const repos = createInMemoryRepositories();
    const auth = createAuthService({
      users: repos.users,
      sessions: repos.sessions,
    });
    const audit = createAuditService({
      audit: repos.audit,
      auth,
    });

    const e1 = await audit.record({
      actorId: 'admin-1',
      role: 'ADMIN',
      action: 'AUTH_LOGIN',
      resourceType: 'AUTH',
      resourceId: 'admin-1',
      outcome: 'SUCCESS',
    });
    const e2 = await audit.record({
      actorId: 'clin-1',
      role: 'CLINICIAN',
      action: 'PATIENT_CREATE',
      resourceType: 'PATIENT',
      resourceId: 'patient-1',
      outcome: 'SUCCESS',
      metadata: {
        // PHI accidentally passed into metadata must be scrubbed before persistence
        fullName: 'Secret Patient Name',
        mrn: 'MRN-SECRET-99',
        safeTag: 'intake',
      },
    });
    const e3 = await audit.record({
      actorId: 'clin-2',
      role: 'CLINICIAN',
      action: 'PATIENT_READ',
      resourceType: 'PATIENT',
      resourceId: 'patient-1',
      outcome: 'DENIED',
    });

    expect(e1.sequence).toBe(1);
    expect(e1.prevHash).toBe(GENESIS_AUDIT_HASH);
    expect(e1.entryHash).toMatch(/^[a-f0-9]{64}$/);

    expect(e2.sequence).toBe(2);
    expect(e2.prevHash).toBe(e1.entryHash);
    expect(e2.entryHash).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(e2)).not.toContain('Secret Patient Name');
    expect(JSON.stringify(e2)).not.toContain('MRN-SECRET-99');
    expect(e2.metadata?.safeTag).toBe('intake');

    expect(e3.sequence).toBe(3);
    expect(e3.prevHash).toBe(e2.entryHash);

    const validCheck = await audit.verifyChain();
    expect(validCheck.valid).toBe(true);
    expect(validCheck.checkedCount).toBe(3);

    // Simulate out-of-band tampering of event #2 in backing store
    const storedEvent2 = repos.stores.auditEvents[1];
    expect(storedEvent2).toBeDefined();
    if (storedEvent2) {
      storedEvent2.outcome = 'DENIED';
    }

    const tamperedCheck = await audit.verifyChain();
    expect(tamperedCheck.valid).toBe(false);
    expect(tamperedCheck.brokenAtSequence).toBe(2);
  });

  it('restricts audit log listing to ADMIN role and logs denied attempts', async () => {
    const repos = createInMemoryRepositories();
    const auth = createAuthService({
      users: repos.users,
      sessions: repos.sessions,
    });
    const audit = createAuditService({
      audit: repos.audit,
      auth,
    });

    const admin: SessionUser = {
      id: 'admin-1',
      email: 'admin@clinic.example',
      fullName: 'Admin One',
      role: 'ADMIN',
    };
    const clinician: SessionUser = {
      id: 'clin-1',
      email: 'clin@clinic.example',
      fullName: 'Clinician One',
      role: 'CLINICIAN',
    };
    const patient: SessionUser = {
      id: 'pat-1',
      email: 'pat@clinic.example',
      fullName: 'Patient One',
      role: 'PATIENT',
    };

    await audit.record({
      actorId: admin.id,
      role: 'ADMIN',
      action: 'AUTH_LOGIN',
      resourceType: 'AUTH',
      resourceId: admin.id,
      outcome: 'SUCCESS',
    });

    await expectDomainError(() => audit.list(clinician), 'AUTH_FORBIDDEN', 403);
    await expectDomainError(() => audit.list(patient), 'AUTH_FORBIDDEN', 403);

    const adminView = await audit.list(admin);
    expect(adminView.length).toBeGreaterThanOrEqual(3);
    expect(
      adminView.some(
        (e) =>
          e.actorId === clinician.id &&
          e.action === 'AUDIT_READ' &&
          e.outcome === 'DENIED',
      ),
    ).toBe(true);

    const filteredDenied = await audit.list(admin, { outcome: 'DENIED' });
    expect(filteredDenied.every((e) => e.outcome === 'DENIED')).toBe(true);
    expect(filteredDenied.length).toBe(2);
  });

  it('redacts PHI/credentials recursively across nested objects, arrays, and circular structures without mutating input', () => {
    const input: Record<string, unknown> = {
      requestId: 'req-42',
      action: 'PATIENT_CREATE',
      status: 'ACTIVE',
      headers: {
        Authorization: 'Bearer secret-jwt-token',
        Cookie: 'dossier_session=super-secret-cookie',
      },
      body: {
        fullName: 'Jane Confidential',
        dateOfBirth: '1984-09-12',
        mrn: 'MRN-884422',
        password: 'PlaintextPassword!',
        nestedEntries: [
          {
            category: 'DIAGNOSIS',
            diagnosis: 'Acute Asthma',
            notes: 'Private clinical note text',
          },
          {
            category: 'MEDICATION',
            medication: 'Metformin',
            allergy: 'Sulfonamides',
          },
        ],
      },
    };
    input.self = input; // circular reference

    const redacted = redactPhi(input) as Record<string, unknown>;
    const serialized = JSON.stringify(redacted);

    // Original input must not be mutated
    expect((input.body as Record<string, unknown>).fullName).toBe('Jane Confidential');

    // Operational metadata preserved
    expect(redacted.requestId).toBe('req-42');
    expect(redacted.action).toBe('PATIENT_CREATE');
    expect(redacted.status).toBe('ACTIVE');

    // Zero PHI or credentials in output
    const forbiddenValues = [
      'Bearer secret-jwt-token',
      'dossier_session=super-secret-cookie',
      'Jane Confidential',
      '1984-09-12',
      'MRN-884422',
      'PlaintextPassword!',
      'Acute Asthma',
      'Private clinical note text',
      'Metformin',
      'Sulfonamides',
    ];
    for (const secret of forbiddenValues) {
      expect(serialized).not.toContain(secret);
    }
    expect(serialized).toContain(REDACTED_VALUE);
  });

  it('emits zero-PHI structured JSON logs via SafeLogger and strips PHI/stacks via sanitizeErrorResponse', () => {
    const lines: string[] = [];
    const entries: LogEntry[] = [];
    const logger = createSafeLogger((line, entry) => {
      lines.push(line);
      entries.push(entry);
    });

    logger.info('patient.accessed', {
      patientId: 'pat-123',
      fullName: 'John Sensitive',
      mrn: 'MRN-999111',
      cookie: 'session=abc123',
    });
    logger.error('request.failed', {
      statusCode: 400,
      notes: 'Confidential psychiatric note',
      password: 'TopSecretPassword!',
    });

    expect(lines).toHaveLength(2);
    expect(entries[0]?.level).toBe('info');
    expect(entries[1]?.level).toBe('error');

    const allLogs = lines.join('\n');
    expect(allLogs).toContain('pat-123');
    expect(allLogs).not.toContain('John Sensitive');
    expect(allLogs).not.toContain('MRN-999111');
    expect(allLogs).not.toContain('session=abc123');
    expect(allLogs).not.toContain('Confidential psychiatric note');
    expect(allLogs).not.toContain('TopSecretPassword!');

    // DomainError preserves safe status/code while redacting details
    const domainErr = new DomainError('VALIDATION_ERROR', 400, 'Invalid patient payload', {
      field: 'dateOfBirth',
      fullName: 'Leaked Name In Details',
      mrn: 'MRN-LEAK-1',
    });
    const sanitizedDomain = sanitizeErrorResponse(domainErr);
    expect(sanitizedDomain.statusCode).toBe(400);
    expect(sanitizedDomain.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(sanitizedDomain.body)).not.toContain('Leaked Name In Details');
    expect(JSON.stringify(sanitizedDomain.body)).not.toContain('MRN-LEAK-1');

    // Unexpected Error never leaks raw message, SQL, stack trace, or PHI
    const rawErr = new Error(
      'SQLITE_CONSTRAINT: patient fullName=Alice Secret mrn=MRN-7777',
    );
    const sanitizedUnknown = sanitizeErrorResponse(rawErr);
    expect(sanitizedUnknown.statusCode).toBe(500);
    expect(sanitizedUnknown.body.error.code).toBe('INTERNAL_ERROR');
    const serializedUnknown = JSON.stringify(sanitizedUnknown.body);
    expect(serializedUnknown).not.toContain('Alice Secret');
    expect(serializedUnknown).not.toContain('MRN-7777');
    expect(serializedUnknown).not.toContain('SQLITE_CONSTRAINT');
  });
});
