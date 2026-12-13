import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'CLINICIAN', 'PATIENT')),
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

CREATE TABLE IF NOT EXISTS patients (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  date_of_birth TEXT NOT NULL,
  mrn TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS patient_clinicians (
  patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  clinician_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (patient_id, clinician_id)
);

CREATE INDEX IF NOT EXISTS idx_patient_clinicians_clinician_id
  ON patient_clinicians(clinician_id);

CREATE TABLE IF NOT EXISTS clinical_entries (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES patients(id),
  category TEXT NOT NULL CHECK (category IN ('DIAGNOSIS', 'MEDICATION', 'ALLERGY', 'ENCOUNTER')),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'SUPERSEDED', 'VOIDED')),
  payload_json TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  supersedes_entry_id TEXT REFERENCES clinical_entries(id),
  superseded_by_entry_id TEXT REFERENCES clinical_entries(id),
  amendment_reason TEXT,
  voided_at TEXT,
  voided_by TEXT REFERENCES users(id),
  void_reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_clinical_entries_patient_created
  ON clinical_entries(patient_id, created_at);

CREATE UNIQUE INDEX IF NOT EXISTS idx_clinical_entries_unique_supersedes
  ON clinical_entries(supersedes_entry_id)
  WHERE supersedes_entry_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  sequence INTEGER NOT NULL UNIQUE,
  actor_id TEXT,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'CLINICIAN', 'PATIENT', 'ANONYMOUS')),
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('SUCCESS', 'FAILURE', 'DENIED')),
  timestamp TEXT NOT NULL,
  metadata_json TEXT,
  prev_hash TEXT NOT NULL,
  entry_hash TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_events_sequence ON audit_events(sequence);
CREATE INDEX IF NOT EXISTS idx_audit_events_actor_id ON audit_events(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_events_action ON audit_events(action);

-- INV-D3: Append-only audit trail enforcement at the SQLite layer
CREATE TRIGGER IF NOT EXISTS trg_audit_events_no_update
BEFORE UPDATE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit_events is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_events_no_delete
BEFORE DELETE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit_events is append-only');
END;

-- INV-D2: Immutable clinical history enforcement at the SQLite layer
CREATE TRIGGER IF NOT EXISTS trg_clinical_entries_no_delete
BEFORE DELETE ON clinical_entries
BEGIN
  SELECT RAISE(ABORT, 'clinical_entries cannot be deleted');
END;

CREATE TRIGGER IF NOT EXISTS trg_clinical_entries_immutable_update
BEFORE UPDATE ON clinical_entries
WHEN
  OLD.status IN ('VOIDED', 'SUPERSEDED')
  OR NEW.status = 'ACTIVE'
  OR NEW.id IS NOT OLD.id
  OR NEW.patient_id IS NOT OLD.patient_id
  OR NEW.category IS NOT OLD.category
  OR NEW.payload_json IS NOT OLD.payload_json
  OR NEW.author_id IS NOT OLD.author_id
  OR NEW.created_at IS NOT OLD.created_at
  OR NEW.supersedes_entry_id IS NOT OLD.supersedes_entry_id
  OR NEW.amendment_reason IS NOT OLD.amendment_reason
  OR (
    NEW.status = 'SUPERSEDED'
    AND (
      NEW.superseded_by_entry_id IS NULL
      OR NEW.voided_at IS NOT OLD.voided_at
      OR NEW.voided_by IS NOT OLD.voided_by
      OR NEW.void_reason IS NOT OLD.void_reason
    )
  )
  OR (
    NEW.status = 'VOIDED'
    AND (
      NEW.voided_at IS NULL
      OR NEW.voided_by IS NULL
      OR NEW.void_reason IS NULL
      OR NEW.superseded_by_entry_id IS NOT OLD.superseded_by_entry_id
    )
  )
BEGIN
  SELECT RAISE(ABORT, 'clinical_entries is immutable; only ACTIVE -> SUPERSEDED/VOIDED transitions are permitted');
END;
`;

export function openSqliteDatabase(dbPath: string = ':memory:'): DatabaseSync {
  const isMemory = dbPath === ':memory:' || dbPath.startsWith('file::memory:');
  if (!isMemory && !dbPath.startsWith('file:')) {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);

  if (!isMemory) {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA busy_timeout = 5000;');
  }

  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA_SQL);

  return db;
}
