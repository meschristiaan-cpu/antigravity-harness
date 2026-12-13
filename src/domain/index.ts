import type {
  AuditService,
  AuthService,
  DossierService,
  LogSink,
  RedactPhiFn,
  SafeLogger,
  SanitizeErrorResponseFn,
} from '../contracts';
import type {
  AuditRepository,
  ClinicalEntryRepository,
  InMemoryRepositories,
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

export function createInMemoryRepositories(): InMemoryRepositories {
  throw new Error('NOT_IMPLEMENTED');
}

export function createAuthService(_deps: AuthServiceDeps): AuthService {
  throw new Error('NOT_IMPLEMENTED');
}

export function createDossierService(_deps: DossierServiceDeps): DossierService {
  throw new Error('NOT_IMPLEMENTED');
}

export function createAuditService(_deps: AuditServiceDeps): AuditService {
  throw new Error('NOT_IMPLEMENTED');
}

export function createSafeLogger(_sink?: LogSink): SafeLogger {
  throw new Error('NOT_IMPLEMENTED');
}

export const redactPhi: RedactPhiFn = (_value: unknown): unknown => {
  throw new Error('NOT_IMPLEMENTED');
};

export const sanitizeErrorResponse: SanitizeErrorResponseFn = (_err: unknown) => {
  throw new Error('NOT_IMPLEMENTED');
};
