import { describe, expect, it } from 'vitest';
import {
  DomainError,
  REDACTED_VALUE,
  type LogEntry,
} from '../../src/contracts';
import {
  createSafeLogger,
  isSensitiveKey,
  redactPhi,
  sanitizeErrorResponse,
} from '../../src/domain';

describe('Zero-PHI Redaction & SafeLogger Unit Tests', () => {
  it('handles circular references and preserves shared non-circular sibling objects', () => {
    const sharedSafe = { requestId: 'req-99', status: 'ACTIVE' };
    const cyclic: Record<string, unknown> = {
      first: sharedSafe,
      second: sharedSafe,
      patient_mrn: 'MRN-55555',
    };
    cyclic.self = cyclic;

    const redacted = redactPhi(cyclic) as Record<string, unknown>;
    expect(redacted.self).toBe('[Circular]');
    expect(redacted.first).toEqual({ requestId: 'req-99', status: 'ACTIVE' });
    expect(redacted.second).toEqual({ requestId: 'req-99', status: 'ACTIVE' });
    expect(redacted.patient_mrn).toBe(REDACTED_VALUE);
  });

  it('matches sensitive keys case-insensitively across camelCase, snake_case, and kebab-case without over-redacting safe keys', () => {
    expect(isSensitiveKey('fullName')).toBe(true);
    expect(isSensitiveKey('patient_full_name')).toBe(true);
    expect(isSensitiveKey('Set-Cookie')).toBe(true);
    expect(isSensitiveKey('X-Authorization')).toBe(true);
    expect(isSensitiveKey('userEmail')).toBe(true);
    expect(isSensitiveKey('clinical_notes')).toBe(true);
    expect(isSensitiveKey('patientMrn')).toBe(true);

    // Safe operational keys must remain unredacted
    expect(isSensitiveKey('requestId')).toBe(false);
    expect(isSensitiveKey('patientId')).toBe(false);
    expect(isSensitiveKey('statusCode')).toBe(false);
    expect(isSensitiveKey('category')).toBe(false);
    expect(isSensitiveKey('explanation')).toBe(false);
    expect(isSensitiveKey('safeTag')).toBe(false);
  });

  it('redacts Map, Set, Date, BigInt, Error, and DomainError instances cleanly without leaking stacks or PHI', () => {
    const map = new Map<string, unknown>([
      ['safeKey', 'ok'],
      ['fullName', 'Hidden Name'],
    ]);
    const set = new Set<unknown>(['safe-val', { password: 'secret-password' }]);
    const rawErr = new Error('DB failed for mrn=MRN-4444 email=test@clinic.example');
    const domainErr = new DomainError('VALIDATION_ERROR', 400, 'Invalid field', {
      field: 'mrn',
      mrn: 'MRN-4444',
    });

    const output = redactPhi({
      map,
      set,
      when: new Date('2026-03-01T00:00:00.000Z'),
      count: 42n,
      rawErr,
      domainErr,
    }) as Record<string, unknown>;

    const serialized = JSON.stringify(output);
    expect(serialized).not.toContain('Hidden Name');
    expect(serialized).not.toContain('secret-password');
    expect(serialized).not.toContain('MRN-4444');
    expect(serialized).not.toContain('test@clinic.example');
    expect(serialized).not.toContain('DB failed');
    expect(serialized).not.toContain('at ');
    expect(output.when).toBe('2026-03-01T00:00:00.000Z');
    expect(output.count).toBe('42');
    expect((output.map as Record<string, unknown>).safeKey).toBe('ok');
    expect((output.map as Record<string, unknown>).fullName).toBe(REDACTED_VALUE);
  });

  it('scrubs inline credentials, emails, and MRNs from SafeLogger messages and non-Error throws in sanitizeErrorResponse', () => {
    const entries: LogEntry[] = [];
    const lines: string[] = [];
    const logger = createSafeLogger((line, entry) => {
      lines.push(line);
      entries.push(entry);
    });

    logger.debug('auth check Bearer superSecretToken123 for admin@clinic.example');
    logger.warn('lookup failed for MRN-88888', { patientId: 'pat-77', cookie: 'sid=xyz' });

    const combined = lines.join('\n');
    expect(entries.map((e) => e.level)).toEqual(['debug', 'warn']);
    expect(combined).toContain('pat-77');
    expect(combined).not.toContain('superSecretToken123');
    expect(combined).not.toContain('admin@clinic.example');
    expect(combined).not.toContain('MRN-88888');
    expect(combined).not.toContain('sid=xyz');

    const stringThrow = sanitizeErrorResponse('secret password=abc MRN-1234');
    expect(stringThrow).toEqual({
      statusCode: 500,
      body: {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected internal error occurred',
        },
      },
    });
  });
});
