import {
  DomainError,
  type AuditEvent,
  type AuditQueryFilter,
  type ClinicalEntry,
  type ListEntriesFilter,
  type Patient,
  type SessionRecord,
} from '../contracts';
import type {
  AuditRepository,
  ClinicalEntryRepository,
  InMemoryRepositories,
  PatientRepository,
  SessionRepository,
  UserRecord,
  UserRepository,
} from './repositories';

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function createInMemoryRepositories(): InMemoryRepositories {
  const stores = {
    users: [] as UserRecord[],
    sessions: [] as SessionRecord[],
    patients: [] as Patient[],
    entries: [] as ClinicalEntry[],
    auditEvents: [] as AuditEvent[],
  };

  const users: UserRepository = {
    async findById(id: string): Promise<UserRecord | null> {
      const found = stores.users.find((u) => u.id === id);
      return found ? clone(found) : null;
    },

    async findByEmail(email: string): Promise<UserRecord | null> {
      const normalized = email.trim().toLowerCase();
      const found = stores.users.find((u) => u.email.toLowerCase() === normalized);
      return found ? clone(found) : null;
    },

    async create(user: UserRecord): Promise<UserRecord> {
      const normalizedEmail = user.email.trim().toLowerCase();
      if (stores.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        throw new DomainError('CONFLICT', 409, 'A user with this email already exists');
      }
      const record: UserRecord = clone({
        ...user,
        email: normalizedEmail,
      });
      stores.users.push(record);
      return clone(record);
    },
  };

  const sessions: SessionRepository = {
    async create(session: SessionRecord): Promise<SessionRecord> {
      const record = clone(session);
      stores.sessions.push(record);
      return clone(record);
    },

    async findByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
      const found = stores.sessions.find((s) => s.tokenHash === tokenHash);
      return found ? clone(found) : null;
    },

    async findById(id: string): Promise<SessionRecord | null> {
      const found = stores.sessions.find((s) => s.id === id);
      return found ? clone(found) : null;
    },

    async revokeById(id: string, revokedAt: string): Promise<void> {
      const found = stores.sessions.find((s) => s.id === id);
      if (found && found.revokedAt === null) {
        found.revokedAt = revokedAt;
      }
    },

    async revokeByTokenHash(tokenHash: string, revokedAt: string): Promise<void> {
      const found = stores.sessions.find((s) => s.tokenHash === tokenHash);
      if (found && found.revokedAt === null) {
        found.revokedAt = revokedAt;
      }
    },
  };

  const patients: PatientRepository = {
    async create(patient: Patient): Promise<Patient> {
      if (stores.patients.some((p) => p.mrn === patient.mrn)) {
        throw new DomainError(
          'DUPLICATE_MRN',
          409,
          'A patient with the provided MRN already exists',
        );
      }
      const record = clone(patient);
      stores.patients.push(record);
      return clone(record);
    },

    async findById(id: string): Promise<Patient | null> {
      const found = stores.patients.find((p) => p.id === id);
      return found ? clone(found) : null;
    },

    async findByMrn(mrn: string): Promise<Patient | null> {
      const found = stores.patients.find((p) => p.mrn === mrn);
      return found ? clone(found) : null;
    },

    async listAll(): Promise<Patient[]> {
      return stores.patients.map((p) => clone(p));
    },

    async listByClinician(clinicianId: string): Promise<Patient[]> {
      return stores.patients
        .filter((p) => p.assignedClinicianIds.includes(clinicianId))
        .map((p) => clone(p));
    },
  };

  const entries: ClinicalEntryRepository = {
    async create(entry: ClinicalEntry): Promise<ClinicalEntry> {
      const record = clone(entry);
      stores.entries.push(record);
      return clone(record);
    },

    async findById(id: string): Promise<ClinicalEntry | null> {
      const found = stores.entries.find((e) => e.id === id);
      return found ? clone(found) : null;
    },

    async listByPatient(
      patientId: string,
      filter?: ListEntriesFilter,
    ): Promise<ClinicalEntry[]> {
      const indexed = stores.entries
        .map((entry, idx) => ({ entry, idx }))
        .filter(({ entry }) => {
          if (entry.patientId !== patientId) {
            return false;
          }
          if (filter?.category !== undefined && entry.category !== filter.category) {
            return false;
          }
          if (filter?.status !== undefined && entry.status !== filter.status) {
            return false;
          }
          return true;
        });

      indexed.sort((a, b) => {
        const timeDiff =
          new Date(a.entry.createdAt).getTime() - new Date(b.entry.createdAt).getTime();
        if (timeDiff !== 0) {
          return timeDiff;
        }
        return a.idx - b.idx;
      });

      return indexed.map(({ entry }) => clone(entry));
    },

    async markSuperseded(
      entryId: string,
      supersededByEntryId: string,
    ): Promise<ClinicalEntry> {
      const found = stores.entries.find((e) => e.id === entryId);
      if (!found) {
        throw new DomainError('NOT_FOUND', 404, 'Clinical entry not found');
      }
      if (found.status !== 'ACTIVE') {
        throw new DomainError(
          'TERMINAL_STATE_CONFLICT',
          409,
          'Cannot supersede a clinical entry in a terminal state',
        );
      }
      found.status = 'SUPERSEDED';
      found.supersededByEntryId = supersededByEntryId;
      return clone(found);
    },

    async markVoided(
      entryId: string,
      voidedBy: string,
      voidedAt: string,
      voidReason: string,
    ): Promise<ClinicalEntry> {
      const found = stores.entries.find((e) => e.id === entryId);
      if (!found) {
        throw new DomainError('NOT_FOUND', 404, 'Clinical entry not found');
      }
      if (found.status !== 'ACTIVE') {
        throw new DomainError(
          'TERMINAL_STATE_CONFLICT',
          409,
          'Cannot void a clinical entry in a terminal state',
        );
      }
      found.status = 'VOIDED';
      found.voidedBy = voidedBy;
      found.voidedAt = voidedAt;
      found.voidReason = voidReason;
      return clone(found);
    },
  };

  // Append-only audit repository: intentionally exposes NO update or delete methods.
  const audit: AuditRepository = {
    async getLatest(): Promise<AuditEvent | null> {
      const latest = stores.auditEvents[stores.auditEvents.length - 1];
      return latest ? clone(latest) : null;
    },

    async append(event: AuditEvent): Promise<AuditEvent> {
      const record = clone(event);
      stores.auditEvents.push(record);
      return clone(record);
    },

    async list(filter?: AuditQueryFilter): Promise<AuditEvent[]> {
      let filtered = stores.auditEvents.filter((event) => {
        if (filter?.actorId !== undefined && event.actorId !== filter.actorId) {
          return false;
        }
        if (filter?.action !== undefined && event.action !== filter.action) {
          return false;
        }
        if (
          filter?.resourceType !== undefined &&
          event.resourceType !== filter.resourceType
        ) {
          return false;
        }
        if (filter?.resourceId !== undefined && event.resourceId !== filter.resourceId) {
          return false;
        }
        if (filter?.outcome !== undefined && event.outcome !== filter.outcome) {
          return false;
        }
        return true;
      });

      const offset = filter?.offset ?? 0;
      if (offset > 0) {
        filtered = filtered.slice(offset);
      }
      if (filter?.limit !== undefined) {
        filtered = filtered.slice(0, filter.limit);
      }

      return filtered.map((e) => clone(e));
    },

    async listAllOrdered(): Promise<AuditEvent[]> {
      return stores.auditEvents.map((e) => clone(e));
    },
  };

  return {
    users,
    sessions,
    patients,
    entries,
    audit,
    stores,
  };
}
