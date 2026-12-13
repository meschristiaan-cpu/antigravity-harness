import { z } from 'zod';
import type { Role, SessionUser } from './auth.contract';

export const GENESIS_AUDIT_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';

export const AuditActionSchema = z.enum([
  'AUTH_LOGIN',
  'AUTH_LOGOUT',
  'AUTH_SESSION_REVOKED',
  'AUTH_DENIED',
  'PATIENT_CREATE',
  'PATIENT_LIST',
  'PATIENT_READ',
  'ENTRY_CREATE',
  'ENTRY_LIST',
  'ENTRY_AMEND',
  'ENTRY_VOID',
  'AUDIT_READ',
]);
export type AuditAction = z.infer<typeof AuditActionSchema>;

export const AuditOutcomeSchema = z.enum(['SUCCESS', 'FAILURE', 'DENIED']);
export type AuditOutcome = z.infer<typeof AuditOutcomeSchema>;

export const AuditResourceTypeSchema = z.enum([
  'AUTH',
  'SESSION',
  'PATIENT',
  'CLINICAL_ENTRY',
  'AUDIT',
]);
export type AuditResourceType = z.infer<typeof AuditResourceTypeSchema>;

export interface AuditEvent {
  id: string;
  sequence: number;
  actorId: string | null;
  role: Role | 'ANONYMOUS';
  action: AuditAction;
  resourceType: AuditResourceType;
  resourceId: string | null;
  outcome: AuditOutcome;
  timestamp: string;
  metadata?: Record<string, unknown>;
  prevHash: string;
  entryHash: string;
}

export interface RecordAuditInput {
  actorId: string | null;
  role: Role | 'ANONYMOUS';
  action: AuditAction;
  resourceType: AuditResourceType;
  resourceId?: string | null;
  outcome: AuditOutcome;
  timestamp?: string;
  metadata?: Record<string, unknown>;
}

export const AuditQueryFilterSchema = z.object({
  actorId: z.string().trim().min(1).optional(),
  action: AuditActionSchema.optional(),
  resourceType: AuditResourceTypeSchema.optional(),
  resourceId: z.string().trim().min(1).optional(),
  outcome: AuditOutcomeSchema.optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});
export type AuditQueryFilter = z.infer<typeof AuditQueryFilterSchema>;

export interface AuditChainVerificationResult {
  valid: boolean;
  checkedCount: number;
  brokenAtSequence?: number;
  reason?: string;
}

export interface AuditService {
  record(input: RecordAuditInput): Promise<AuditEvent>;
  list(actor: SessionUser, filter?: AuditQueryFilter): Promise<AuditEvent[]>;
  verifyChain(actor?: SessionUser): Promise<AuditChainVerificationResult>;
}
