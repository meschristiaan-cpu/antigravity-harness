import { createHash, randomUUID } from 'node:crypto';
import {
  AuditQueryFilterSchema,
  DomainError,
  GENESIS_AUDIT_HASH,
  type AuditChainVerificationResult,
  type AuditEvent,
  type AuditQueryFilter,
  type AuditService,
  type RecordAuditInput,
  type SessionUser,
} from '../contracts';
import { redactPhi } from './redaction';
import type { AuditServiceDeps } from './index';

function canonicalizeValue(value: unknown): unknown {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeValue(item));
  }

  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const result: Record<string, unknown> = {};
  for (const key of sortedKeys) {
    const prop = record[key];
    if (prop !== undefined) {
      result[key] = canonicalizeValue(prop);
    }
  }
  return result;
}

export function computeAuditEntryHash(
  event: Omit<AuditEvent, 'entryHash'>,
): string {
  const canonicalPayload = canonicalizeValue({
    id: event.id,
    sequence: event.sequence,
    actorId: event.actorId,
    role: event.role,
    action: event.action,
    resourceType: event.resourceType,
    resourceId: event.resourceId,
    outcome: event.outcome,
    timestamp: event.timestamp,
    metadata: event.metadata ?? null,
    prevHash: event.prevHash,
  });

  return createHash('sha256')
    .update(JSON.stringify(canonicalPayload))
    .digest('hex');
}

export function createAuditService(deps: AuditServiceDeps): AuditService {
  const getNow = deps.now ?? (() => new Date());
  let writeChain: Promise<unknown> = Promise.resolve();

  function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    const next = writeChain.then(task, task);
    writeChain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async function record(input: RecordAuditInput): Promise<AuditEvent> {
    return enqueueWrite(async () => {
      const latest = await deps.audit.getLatest();
      const sequence = latest ? latest.sequence + 1 : 1;
      const prevHash = latest ? latest.entryHash : GENESIS_AUDIT_HASH;

      const sanitizedMetadata =
        input.metadata !== undefined
          ? (redactPhi(input.metadata) as Record<string, unknown>)
          : undefined;

      const baseEvent: Omit<AuditEvent, 'entryHash'> = {
        id: randomUUID(),
        sequence,
        actorId: input.actorId,
        role: input.role,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        outcome: input.outcome,
        timestamp: input.timestamp ?? getNow().toISOString(),
        ...(sanitizedMetadata !== undefined ? { metadata: sanitizedMetadata } : {}),
        prevHash,
      };

      const entryHash = computeAuditEntryHash(baseEvent);
      const event: AuditEvent = {
        ...baseEvent,
        entryHash,
      };

      return deps.audit.append(event);
    });
  }

  async function enforceAdminAccess(actor: SessionUser): Promise<void> {
    if (!actor) {
      throw new DomainError('AUTH_UNAUTHENTICATED', 401, 'Authentication required');
    }

    if (deps.auth) {
      try {
        deps.auth.assertRole(actor, ['ADMIN']);
        return;
      } catch (err) {
        await record({
          actorId: actor.id,
          role: actor.role,
          action: 'AUDIT_READ',
          resourceType: 'AUDIT',
          resourceId: null,
          outcome: 'DENIED',
        });
        throw err;
      }
    }

    if (actor.role !== 'ADMIN') {
      await record({
        actorId: actor.id,
        role: actor.role,
        action: 'AUDIT_READ',
        resourceType: 'AUDIT',
        resourceId: null,
        outcome: 'DENIED',
      });
      throw new DomainError('AUTH_FORBIDDEN', 403, 'Admin role required to access audit log');
    }
  }

  async function list(
    actor: SessionUser,
    filter?: AuditQueryFilter,
  ): Promise<AuditEvent[]> {
    await enforceAdminAccess(actor);

    let parsedFilter: AuditQueryFilter | undefined;
    if (filter !== undefined) {
      const parsed = AuditQueryFilterSchema.safeParse(filter);
      if (!parsed.success) {
        throw new DomainError('VALIDATION_ERROR', 400, 'Invalid audit query filter', {
          issues: parsed.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            code: issue.code,
          })),
        });
      }
      parsedFilter = parsed.data;
    }

    const events = await deps.audit.list(parsedFilter);
    return events;
  }

  async function verifyChain(
    actor?: SessionUser,
  ): Promise<AuditChainVerificationResult> {
    if (actor !== undefined) {
      await enforceAdminAccess(actor);
    }

    const events = await deps.audit.listAllOrdered();
    let expectedPrevHash = GENESIS_AUDIT_HASH;

    for (let i = 0; i < events.length; i++) {
      const event = events[i];
      const expectedSequence = i + 1;

      if (!event) {
        return {
          valid: false,
          checkedCount: i + 1,
          brokenAtSequence: expectedSequence,
          reason: 'MISSING_EVENT',
        };
      }

      if (event.sequence !== expectedSequence) {
        return {
          valid: false,
          checkedCount: i + 1,
          brokenAtSequence: expectedSequence,
          reason: 'SEQUENCE_MISMATCH',
        };
      }

      if (event.prevHash !== expectedPrevHash) {
        return {
          valid: false,
          checkedCount: i + 1,
          brokenAtSequence: event.sequence,
          reason: 'PREV_HASH_MISMATCH',
        };
      }

      const recomputedHash = computeAuditEntryHash({
        id: event.id,
        sequence: event.sequence,
        actorId: event.actorId,
        role: event.role,
        action: event.action,
        resourceType: event.resourceType,
        resourceId: event.resourceId,
        outcome: event.outcome,
        timestamp: event.timestamp,
        ...(event.metadata !== undefined ? { metadata: event.metadata } : {}),
        prevHash: event.prevHash,
      });

      if (event.entryHash !== recomputedHash) {
        return {
          valid: false,
          checkedCount: i + 1,
          brokenAtSequence: event.sequence,
          reason: 'ENTRY_HASH_MISMATCH',
        };
      }

      expectedPrevHash = event.entryHash;
    }

    return {
      valid: true,
      checkedCount: events.length,
    };
  }

  return {
    record,
    list,
    verifyChain,
  };
}
