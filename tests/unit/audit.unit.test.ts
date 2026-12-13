import { describe, expect, it } from 'vitest';
import {
  GENESIS_AUDIT_HASH,
  isDomainError,
  type SessionUser,
} from '../../src/contracts';
import {
  computeAuditEntryHash,
  createAuditService,
  createAuthService,
  createInMemoryRepositories,
} from '../../src/domain';

describe('Hash-Chained Audit Service Unit Tests', () => {
  it('verifies an empty audit chain as valid with checkedCount 0', async () => {
    const repos = createInMemoryRepositories();
    const audit = createAuditService({ audit: repos.audit });

    const result = await audit.verifyChain();
    expect(result).toEqual({ valid: true, checkedCount: 0 });
  });

  it('serializes concurrent audit writes with monotonic sequences and intact hash links', async () => {
    const repos = createInMemoryRepositories();
    const audit = createAuditService({ audit: repos.audit });

    const results = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        audit.record({
          actorId: `clin-${idx}`,
          role: 'CLINICIAN',
          action: 'PATIENT_READ',
          resourceType: 'PATIENT',
          resourceId: `patient-${idx}`,
          outcome: 'SUCCESS',
        }),
      ),
    );

    expect(results.map((e) => e.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(results[0]?.prevHash).toBe(GENESIS_AUDIT_HASH);

    const verification = await audit.verifyChain();
    expect(verification).toEqual({ valid: true, checkedCount: 10 });
  });

  it('detects broken prevHash links, deleted events, and reordered events', async () => {
    const setupChain = async () => {
      const repos = createInMemoryRepositories();
      const audit = createAuditService({ audit: repos.audit });
      for (let i = 1; i <= 3; i++) {
        await audit.record({
          actorId: 'admin-1',
          role: 'ADMIN',
          action: 'PATIENT_READ',
          resourceType: 'PATIENT',
          resourceId: `pat-${i}`,
          outcome: 'SUCCESS',
        });
      }
      return { repos, audit };
    };

    // 1. Deleted middle event
    {
      const { repos, audit } = await setupChain();
      repos.stores.auditEvents.splice(1, 1);
      const res = await audit.verifyChain();
      expect(res.valid).toBe(false);
      expect(res.brokenAtSequence).toBe(2);
      expect(res.reason).toBe('SEQUENCE_MISMATCH');
    }

    // 2. Reordered events
    {
      const { repos, audit } = await setupChain();
      const [first, second] = repos.stores.auditEvents;
      if (first && second) {
        repos.stores.auditEvents[0] = second;
        repos.stores.auditEvents[1] = first;
      }
      const res = await audit.verifyChain();
      expect(res.valid).toBe(false);
      expect(res.brokenAtSequence).toBe(1);
    }

    // 3. Rehashed event with forged prevHash
    {
      const { repos, audit } = await setupChain();
      const third = repos.stores.auditEvents[2];
      if (third) {
        third.prevHash = 'f'.repeat(64);
        third.entryHash = computeAuditEntryHash({
          id: third.id,
          sequence: third.sequence,
          actorId: third.actorId,
          role: third.role,
          action: third.action,
          resourceType: third.resourceType,
          resourceId: third.resourceId,
          outcome: third.outcome,
          timestamp: third.timestamp,
          ...(third.metadata !== undefined ? { metadata: third.metadata } : {}),
          prevHash: third.prevHash,
        });
      }
      const res = await audit.verifyChain();
      expect(res.valid).toBe(false);
      expect(res.brokenAtSequence).toBe(3);
      expect(res.reason).toBe('PREV_HASH_MISMATCH');
    }
  });

  it('supports filtering, pagination, and rejects non-admin verifyChain with 403 + DENIED audit', async () => {
    const repos = createInMemoryRepositories();
    const auth = createAuthService({ users: repos.users, sessions: repos.sessions });
    const audit = createAuditService({ audit: repos.audit, auth });

    const admin: SessionUser = {
      id: 'admin-1',
      email: 'admin@clinic.example',
      fullName: 'Admin',
      role: 'ADMIN',
    };
    const clinician: SessionUser = {
      id: 'clin-1',
      email: 'clin@clinic.example',
      fullName: 'Clinician',
      role: 'CLINICIAN',
    };

    await audit.record({
      actorId: 'clin-1',
      role: 'CLINICIAN',
      action: 'PATIENT_CREATE',
      resourceType: 'PATIENT',
      resourceId: 'p1',
      outcome: 'SUCCESS',
    });
    await audit.record({
      actorId: 'clin-1',
      role: 'CLINICIAN',
      action: 'PATIENT_READ',
      resourceType: 'PATIENT',
      resourceId: 'p1',
      outcome: 'SUCCESS',
    });
    await audit.record({
      actorId: 'clin-2',
      role: 'CLINICIAN',
      action: 'PATIENT_READ',
      resourceType: 'PATIENT',
      resourceId: 'p1',
      outcome: 'DENIED',
    });

    const page = await audit.list(admin, {
      action: 'PATIENT_READ',
      limit: 1,
      offset: 1,
    });
    expect(page).toHaveLength(1);
    expect(page[0]?.actorId).toBe('clin-2');

    let thrown: unknown;
    try {
      await audit.verifyChain(clinician);
    } catch (err) {
      thrown = err;
    }
    expect(isDomainError(thrown) && thrown.code === 'AUTH_FORBIDDEN' && thrown.statusCode === 403).toBe(true);

    const allEvents = await audit.list(admin);
    expect(
      allEvents.some(
        (e) =>
          e.actorId === clinician.id &&
          e.action === 'AUDIT_READ' &&
          e.outcome === 'DENIED',
      ),
    ).toBe(true);
    expect((await audit.verifyChain(admin)).valid).toBe(true);
  });
});
