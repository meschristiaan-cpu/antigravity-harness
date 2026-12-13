import type { AuditService, AuthService } from '../contracts';
import type {
  AuditRepository,
  ClinicalEntryRepository,
  PatientRepository,
  SessionRepository,
  UserRepository,
} from './repositories';

export type {
  AuditRepository,
  ClinicalEntryRepository,
  InMemoryRepositories,
  PatientRepository,
  SessionRepository,
  UserRecord,
  UserRepository,
} from './repositories';

export interface AuthServiceDeps {
  users: UserRepository;
  sessions: SessionRepository;
  audit?: AuditService;
  sessionTtlMs?: number;
  now?: () => Date;
}

export interface DossierServiceDeps {
  patients: PatientRepository;
  entries: ClinicalEntryRepository;
  auth: AuthService;
  audit: AuditService;
  now?: () => Date;
}

export interface AuditServiceDeps {
  audit: AuditRepository;
  auth?: AuthService;
  now?: () => Date;
}

export { createInMemoryRepositories } from './in-memory-repositories';
export { createAuthService, hashSessionToken } from './auth';
export { createDossierService } from './dossier';
export { createAuditService, computeAuditEntryHash } from './audit';
export {
  createSafeLogger,
  isSensitiveKey,
  redactPhi,
  sanitizeErrorResponse,
  scrubSensitiveText,
} from './redaction';
