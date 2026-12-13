import type {
  AuditEvent,
  AuditQueryFilter,
  ClinicalEntry,
  ListEntriesFilter,
  Patient,
  Role,
  SessionRecord,
} from '../contracts';

export interface UserRecord {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  passwordHash: string;
  createdAt: string;
}

export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  create(user: UserRecord): Promise<UserRecord>;
}

export interface SessionRepository {
  create(session: SessionRecord): Promise<SessionRecord>;
  findByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  findById(id: string): Promise<SessionRecord | null>;
  revokeById(id: string, revokedAt: string): Promise<void>;
  revokeByTokenHash(tokenHash: string, revokedAt: string): Promise<void>;
}

export interface PatientRepository {
  create(patient: Patient): Promise<Patient>;
  findById(id: string): Promise<Patient | null>;
  findByMrn(mrn: string): Promise<Patient | null>;
  listAll(): Promise<Patient[]>;
  listByClinician(clinicianId: string): Promise<Patient[]>;
}

export interface ClinicalEntryRepository {
  create(entry: ClinicalEntry): Promise<ClinicalEntry>;
  findById(id: string): Promise<ClinicalEntry | null>;
  listByPatient(patientId: string, filter?: ListEntriesFilter): Promise<ClinicalEntry[]>;
  markSuperseded(entryId: string, supersededByEntryId: string): Promise<ClinicalEntry>;
  markVoided(
    entryId: string,
    voidedBy: string,
    voidedAt: string,
    voidReason: string,
  ): Promise<ClinicalEntry>;
}

export interface AuditRepository {
  getLatest(): Promise<AuditEvent | null>;
  append(event: AuditEvent): Promise<AuditEvent>;
  list(filter?: AuditQueryFilter): Promise<AuditEvent[]>;
  listAllOrdered(): Promise<AuditEvent[]>;
}

export interface InMemoryRepositories {
  users: UserRepository;
  sessions: SessionRepository;
  patients: PatientRepository;
  entries: ClinicalEntryRepository;
  audit: AuditRepository;
  /** Raw backing arrays for contract/unit test state inspection and tamper verification. */
  readonly stores: {
    users: UserRecord[];
    sessions: SessionRecord[];
    patients: Patient[];
    entries: ClinicalEntry[];
    auditEvents: AuditEvent[];
  };
}
