import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import {
  DomainError,
  type AuditAction,
  type AuditEvent,
  type AuditOutcome,
  type AuditQueryFilter,
  type AuditResourceType,
  type ClinicalCategory,
  type ClinicalEntry,
  type ClinicalPayload,
  type EntryStatus,
  type ListEntriesFilter,
  type Patient,
  type Role,
  type SessionRecord,
} from '../contracts';
import type {
  AuditRepository,
  ClinicalEntryRepository,
  PatientRepository,
  SessionRepository,
  UserRecord,
  UserRepository,
} from '../domain';

export interface RepositoryBundle {
  users: UserRepository;
  sessions: SessionRepository;
  patients: PatientRepository;
  entries: ClinicalEntryRepository;
  audit: AuditRepository;
}

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  password_hash: string;
  created_at: string;
}

interface SessionRow {
  id: string;
  token_hash: string;
  user_id: string;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
}

interface PatientRow {
  id: string;
  full_name: string;
  date_of_birth: string;
  mrn: string;
  created_by: string;
  created_at: string;
}

interface PatientClinicianRow {
  clinician_id: string;
}

interface ClinicalEntryRow {
  id: string;
  patient_id: string;
  category: ClinicalCategory;
  status: EntryStatus;
  payload_json: string;
  author_id: string;
  created_at: string;
  supersedes_entry_id: string | null;
  superseded_by_entry_id: string | null;
  amendment_reason: string | null;
  voided_at: string | null;
  voided_by: string | null;
  void_reason: string | null;
}

interface AuditEventRow {
  id: string;
  sequence: number;
  actor_id: string | null;
  role: Role | 'ANONYMOUS';
  action: AuditAction;
  resource_type: AuditResourceType;
  resource_id: string | null;
  outcome: AuditOutcome;
  timestamp: string;
  metadata_json: string | null;
  prev_hash: string;
  entry_hash: string;
}

function getSqliteErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

function isUniqueConstraintError(err: unknown, columnHint?: string): boolean {
  const message = getSqliteErrorMessage(err);
  if (!message.includes('UNIQUE constraint failed')) {
    return false;
  }
  return columnHint ? message.includes(columnHint) : true;
}

function isForeignKeyConstraintError(err: unknown): boolean {
  return getSqliteErrorMessage(err).includes('FOREIGN KEY constraint failed');
}

function mapUserRow(row: UserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
  };
}

function mapSessionRow(row: SessionRow): SessionRecord {
  return {
    id: row.id,
    tokenHash: row.token_hash,
    userId: row.user_id,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
  };
}

function mapClinicalEntryRow(row: ClinicalEntryRow): ClinicalEntry {
  return {
    id: row.id,
    patientId: row.patient_id,
    category: row.category,
    status: row.status,
    payload: JSON.parse(row.payload_json) as ClinicalPayload,
    authorId: row.author_id,
    createdAt: row.created_at,
    supersedesEntryId: row.supersedes_entry_id,
    supersededByEntryId: row.superseded_by_entry_id,
    amendmentReason: row.amendment_reason,
    voidedAt: row.voided_at,
    voidedBy: row.voided_by,
    voidReason: row.void_reason,
  };
}

function mapAuditEventRow(row: AuditEventRow): AuditEvent {
  const base: AuditEvent = {
    id: row.id,
    sequence: Number(row.sequence),
    actorId: row.actor_id,
    role: row.role,
    action: row.action,
    resourceType: row.resource_type,
    resourceId: row.resource_id,
    outcome: row.outcome,
    timestamp: row.timestamp,
    prevHash: row.prev_hash,
    entryHash: row.entry_hash,
  };
  if (row.metadata_json !== null) {
    base.metadata = JSON.parse(row.metadata_json) as Record<string, unknown>;
  }
  return base;
}

export function createSqliteRepositories(db: DatabaseSync): RepositoryBundle {
  const selectUserByIdStmt = db.prepare(
    'SELECT id, email, full_name, role, password_hash, created_at FROM users WHERE id = ?',
  );
  const selectUserByEmailStmt = db.prepare(
    'SELECT id, email, full_name, role, password_hash, created_at FROM users WHERE LOWER(email) = ?',
  );
  const insertUserStmt = db.prepare(
    'INSERT INTO users (id, email, full_name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );

  const insertSessionStmt = db.prepare(
    'INSERT INTO sessions (id, token_hash, user_id, created_at, expires_at, revoked_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const selectSessionByTokenHashStmt = db.prepare(
    'SELECT id, token_hash, user_id, created_at, expires_at, revoked_at FROM sessions WHERE token_hash = ?',
  );
  const selectSessionByIdStmt = db.prepare(
    'SELECT id, token_hash, user_id, created_at, expires_at, revoked_at FROM sessions WHERE id = ?',
  );
  const revokeSessionByIdStmt = db.prepare(
    'UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
  );
  const revokeSessionByTokenHashStmt = db.prepare(
    'UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL',
  );

  const insertPatientStmt = db.prepare(
    'INSERT INTO patients (id, full_name, date_of_birth, mrn, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const insertPatientClinicianStmt = db.prepare(
    'INSERT OR IGNORE INTO patient_clinicians (patient_id, clinician_id) VALUES (?, ?)',
  );
  const selectPatientByIdStmt = db.prepare(
    'SELECT id, full_name, date_of_birth, mrn, created_by, created_at FROM patients WHERE id = ?',
  );
  const selectPatientByMrnStmt = db.prepare(
    'SELECT id, full_name, date_of_birth, mrn, created_by, created_at FROM patients WHERE mrn = ?',
  );
  const selectAllPatientsStmt = db.prepare(
    'SELECT id, full_name, date_of_birth, mrn, created_by, created_at FROM patients ORDER BY created_at ASC, rowid ASC',
  );
  const selectPatientsByClinicianStmt = db.prepare(
    `SELECT p.id, p.full_name, p.date_of_birth, p.mrn, p.created_by, p.created_at
     FROM patients p
     INNER JOIN patient_clinicians pc ON pc.patient_id = p.id
     WHERE pc.clinician_id = ?
     ORDER BY p.created_at ASC, p.rowid ASC`,
  );
  const selectCliniciansForPatientStmt = db.prepare(
    'SELECT clinician_id FROM patient_clinicians WHERE patient_id = ? ORDER BY rowid ASC',
  );

  const insertEntryStmt = db.prepare(
    `INSERT INTO clinical_entries (
      id, patient_id, category, status, payload_json, author_id, created_at,
      supersedes_entry_id, superseded_by_entry_id, amendment_reason,
      voided_at, voided_by, void_reason
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const selectEntryByIdStmt = db.prepare(
    `SELECT
      id, patient_id, category, status, payload_json, author_id, created_at,
      supersedes_entry_id, superseded_by_entry_id, amendment_reason,
      voided_at, voided_by, void_reason
     FROM clinical_entries
     WHERE id = ?`,
  );
  const markEntrySupersededStmt = db.prepare(
    `UPDATE clinical_entries
     SET status = 'SUPERSEDED', superseded_by_entry_id = ?
     WHERE id = ? AND status = 'ACTIVE'`,
  );
  const markEntryVoidedStmt = db.prepare(
    `UPDATE clinical_entries
     SET status = 'VOIDED', voided_by = ?, voided_at = ?, void_reason = ?
     WHERE id = ? AND status = 'ACTIVE'`,
  );

  const selectLatestAuditStmt = db.prepare(
    `SELECT
      id, sequence, actor_id, role, action, resource_type, resource_id,
      outcome, timestamp, metadata_json, prev_hash, entry_hash
     FROM audit_events
     ORDER BY sequence DESC
     LIMIT 1`,
  );
  const insertAuditStmt = db.prepare(
    `INSERT INTO audit_events (
      id, sequence, actor_id, role, action, resource_type, resource_id,
      outcome, timestamp, metadata_json, prev_hash, entry_hash
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const selectAllAuditOrderedStmt = db.prepare(
    `SELECT
      id, sequence, actor_id, role, action, resource_type, resource_id,
      outcome, timestamp, metadata_json, prev_hash, entry_hash
     FROM audit_events
     ORDER BY sequence ASC`,
  );

  function hydratePatient(row: PatientRow): Patient {
    const clinicianRows = selectCliniciansForPatientStmt.all(
      row.id,
    ) as unknown as PatientClinicianRow[];
    return {
      id: row.id,
      fullName: row.full_name,
      dateOfBirth: row.date_of_birth,
      mrn: row.mrn,
      assignedClinicianIds: clinicianRows.map((c) => c.clinician_id),
      createdBy: row.created_by,
      createdAt: row.created_at,
    };
  }

  const users: UserRepository = {
    async findById(id: string): Promise<UserRecord | null> {
      const row = selectUserByIdStmt.get(id) as UserRow | undefined;
      return row ? mapUserRow(row) : null;
    },

    async findByEmail(email: string): Promise<UserRecord | null> {
      const normalized = email.trim().toLowerCase();
      const row = selectUserByEmailStmt.get(normalized) as UserRow | undefined;
      return row ? mapUserRow(row) : null;
    },

    async create(user: UserRecord): Promise<UserRecord> {
      const normalizedEmail = user.email.trim().toLowerCase();
      try {
        insertUserStmt.run(
          user.id,
          normalizedEmail,
          user.fullName,
          user.role,
          user.passwordHash,
          user.createdAt,
        );
      } catch (err) {
        if (isUniqueConstraintError(err, 'users.email')) {
          throw new DomainError('CONFLICT', 409, 'A user with this email already exists');
        }
        throw err;
      }
      return {
        ...user,
        email: normalizedEmail,
      };
    },
  };

  const sessions: SessionRepository = {
    async create(session: SessionRecord): Promise<SessionRecord> {
      insertSessionStmt.run(
        session.id,
        session.tokenHash,
        session.userId,
        session.createdAt,
        session.expiresAt,
        session.revokedAt,
      );
      return { ...session };
    },

    async findByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
      const row = selectSessionByTokenHashStmt.get(tokenHash) as SessionRow | undefined;
      return row ? mapSessionRow(row) : null;
    },

    async findById(id: string): Promise<SessionRecord | null> {
      const row = selectSessionByIdStmt.get(id) as SessionRow | undefined;
      return row ? mapSessionRow(row) : null;
    },

    async revokeById(id: string, revokedAt: string): Promise<void> {
      revokeSessionByIdStmt.run(revokedAt, id);
    },

    async revokeByTokenHash(tokenHash: string, revokedAt: string): Promise<void> {
      revokeSessionByTokenHashStmt.run(revokedAt, tokenHash);
    },
  };

  const patients: PatientRepository = {
    async create(patient: Patient): Promise<Patient> {
      const uniqueClinicianIds = Array.from(new Set(patient.assignedClinicianIds));
      db.exec('BEGIN IMMEDIATE');
      try {
        insertPatientStmt.run(
          patient.id,
          patient.fullName,
          patient.dateOfBirth,
          patient.mrn,
          patient.createdBy,
          patient.createdAt,
        );
        for (const clinicianId of uniqueClinicianIds) {
          insertPatientClinicianStmt.run(patient.id, clinicianId);
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        if (isUniqueConstraintError(err, 'patients.mrn')) {
          throw new DomainError(
            'DUPLICATE_MRN',
            409,
            'A patient with the provided MRN already exists',
          );
        }
        if (isForeignKeyConstraintError(err)) {
          throw new DomainError(
            'VALIDATION_ERROR',
            400,
            'Invalid clinician assignment reference',
          );
        }
        throw err;
      }

      return {
        ...patient,
        assignedClinicianIds: uniqueClinicianIds,
      };
    },

    async findById(id: string): Promise<Patient | null> {
      const row = selectPatientByIdStmt.get(id) as PatientRow | undefined;
      return row ? hydratePatient(row) : null;
    },

    async findByMrn(mrn: string): Promise<Patient | null> {
      const row = selectPatientByMrnStmt.get(mrn) as PatientRow | undefined;
      return row ? hydratePatient(row) : null;
    },

    async listAll(): Promise<Patient[]> {
      const rows = selectAllPatientsStmt.all() as unknown as PatientRow[];
      return rows.map((row) => hydratePatient(row));
    },

    async listByClinician(clinicianId: string): Promise<Patient[]> {
      const rows = selectPatientsByClinicianStmt.all(clinicianId) as unknown as PatientRow[];
      return rows.map((row) => hydratePatient(row));
    },
  };

  const entries: ClinicalEntryRepository = {
    async create(entry: ClinicalEntry): Promise<ClinicalEntry> {
      try {
        insertEntryStmt.run(
          entry.id,
          entry.patientId,
          entry.category,
          entry.status,
          JSON.stringify(entry.payload),
          entry.authorId,
          entry.createdAt,
          entry.supersedesEntryId,
          entry.supersededByEntryId,
          entry.amendmentReason,
          entry.voidedAt,
          entry.voidedBy,
          entry.voidReason,
        );
      } catch (err) {
        if (
          isUniqueConstraintError(err, 'supersedes_entry_id') ||
          isUniqueConstraintError(err, 'idx_clinical_entries_unique_supersedes')
        ) {
          throw new DomainError(
            'TERMINAL_STATE_CONFLICT',
            409,
            'Clinical entry has already been superseded',
          );
        }
        throw err;
      }
      return structuredClone(entry);
    },

    async findById(id: string): Promise<ClinicalEntry | null> {
      const row = selectEntryByIdStmt.get(id) as ClinicalEntryRow | undefined;
      return row ? mapClinicalEntryRow(row) : null;
    },

    async listByPatient(
      patientId: string,
      filter?: ListEntriesFilter,
    ): Promise<ClinicalEntry[]> {
      const clauses: string[] = ['patient_id = ?'];
      const params: SQLInputValue[] = [patientId];

      if (filter?.category !== undefined) {
        clauses.push('category = ?');
        params.push(filter.category);
      }
      if (filter?.status !== undefined) {
        clauses.push('status = ?');
        params.push(filter.status);
      }

      const sql = `SELECT
        id, patient_id, category, status, payload_json, author_id, created_at,
        supersedes_entry_id, superseded_by_entry_id, amendment_reason,
        voided_at, voided_by, void_reason
       FROM clinical_entries
       WHERE ${clauses.join(' AND ')}
       ORDER BY created_at ASC, rowid ASC`;

      const rows = db.prepare(sql).all(...params) as unknown as ClinicalEntryRow[];
      return rows.map((row) => mapClinicalEntryRow(row));
    },

    async markSuperseded(
      entryId: string,
      supersededByEntryId: string,
    ): Promise<ClinicalEntry> {
      const existing = selectEntryByIdStmt.get(entryId) as ClinicalEntryRow | undefined;
      if (!existing) {
        throw new DomainError('NOT_FOUND', 404, 'Clinical entry not found');
      }
      if (existing.status !== 'ACTIVE') {
        throw new DomainError(
          'TERMINAL_STATE_CONFLICT',
          409,
          'Cannot supersede a clinical entry in a terminal state',
        );
      }

      const result = markEntrySupersededStmt.run(supersededByEntryId, entryId);
      if (Number(result.changes) === 0) {
        throw new DomainError(
          'TERMINAL_STATE_CONFLICT',
          409,
          'Cannot supersede a clinical entry in a terminal state',
        );
      }

      const updated = selectEntryByIdStmt.get(entryId) as unknown as ClinicalEntryRow;
      return mapClinicalEntryRow(updated);
    },

    async markVoided(
      entryId: string,
      voidedBy: string,
      voidedAt: string,
      voidReason: string,
    ): Promise<ClinicalEntry> {
      const existing = selectEntryByIdStmt.get(entryId) as ClinicalEntryRow | undefined;
      if (!existing) {
        throw new DomainError('NOT_FOUND', 404, 'Clinical entry not found');
      }
      if (existing.status !== 'ACTIVE') {
        throw new DomainError(
          'TERMINAL_STATE_CONFLICT',
          409,
          'Cannot void a clinical entry in a terminal state',
        );
      }

      const result = markEntryVoidedStmt.run(voidedBy, voidedAt, voidReason, entryId);
      if (Number(result.changes) === 0) {
        throw new DomainError(
          'TERMINAL_STATE_CONFLICT',
          409,
          'Cannot void a clinical entry in a terminal state',
        );
      }

      const updated = selectEntryByIdStmt.get(entryId) as unknown as ClinicalEntryRow;
      return mapClinicalEntryRow(updated);
    },
  };

  // Append-only audit repository: intentionally exposes NO update or delete methods.
  const audit: AuditRepository = {
    async getLatest(): Promise<AuditEvent | null> {
      const row = selectLatestAuditStmt.get() as AuditEventRow | undefined;
      return row ? mapAuditEventRow(row) : null;
    },

    async append(event: AuditEvent): Promise<AuditEvent> {
      insertAuditStmt.run(
        event.id,
        event.sequence,
        event.actorId,
        event.role,
        event.action,
        event.resourceType,
        event.resourceId,
        event.outcome,
        event.timestamp,
        event.metadata !== undefined ? JSON.stringify(event.metadata) : null,
        event.prevHash,
        event.entryHash,
      );
      return structuredClone(event);
    },

    async list(filter?: AuditQueryFilter): Promise<AuditEvent[]> {
      const clauses: string[] = [];
      const params: SQLInputValue[] = [];

      if (filter?.actorId !== undefined) {
        clauses.push('actor_id = ?');
        params.push(filter.actorId);
      }
      if (filter?.action !== undefined) {
        clauses.push('action = ?');
        params.push(filter.action);
      }
      if (filter?.resourceType !== undefined) {
        clauses.push('resource_type = ?');
        params.push(filter.resourceType);
      }
      if (filter?.resourceId !== undefined) {
        clauses.push('resource_id = ?');
        params.push(filter.resourceId);
      }
      if (filter?.outcome !== undefined) {
        clauses.push('outcome = ?');
        params.push(filter.outcome);
      }

      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      let paginationSql = '';
      if (filter?.limit !== undefined) {
        paginationSql = ' LIMIT ? OFFSET ?';
        params.push(filter.limit, filter.offset ?? 0);
      } else if (filter?.offset !== undefined && filter.offset > 0) {
        paginationSql = ' LIMIT -1 OFFSET ?';
        params.push(filter.offset);
      }

      const sql = `SELECT
        id, sequence, actor_id, role, action, resource_type, resource_id,
        outcome, timestamp, metadata_json, prev_hash, entry_hash
       FROM audit_events
       ${whereSql}
       ORDER BY sequence ASC${paginationSql}`;

      const rows = db.prepare(sql).all(...params) as unknown as AuditEventRow[];
      return rows.map((row) => mapAuditEventRow(row));
    },

    async listAllOrdered(): Promise<AuditEvent[]> {
      const rows = selectAllAuditOrderedStmt.all() as unknown as AuditEventRow[];
      return rows.map((row) => mapAuditEventRow(row));
    },
  };

  return {
    users,
    sessions,
    patients,
    entries,
    audit,
  };
}
