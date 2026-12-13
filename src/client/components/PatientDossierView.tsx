import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Ban,
  Edit3,
  FileText,
  History,
  Pill,
  Plus,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import type {
  AllergyPayload,
  ClinicalCategory,
  ClinicalEntry,
  DiagnosisPayload,
  EncounterPayload,
  MedicationPayload,
  Patient,
} from '../../contracts';
import { ApiError, api } from '../api';
import { AddEntryModal, AmendEntryModal, VoidEntryModal } from './EntryModals';

interface PatientDossierViewProps {
  patientId: string;
  onBackToRoster: () => void;
  onUnauthorized: () => void;
}

type CategoryTab = 'ALL' | ClinicalCategory;

const CATEGORY_TABS: readonly { id: CategoryTab; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'DIAGNOSIS', label: 'Diagnoses' },
  { id: 'MEDICATION', label: 'Medications' },
  { id: 'ALLERGY', label: 'Allergies' },
  { id: 'ENCOUNTER', label: 'Encounters' },
];

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

function shortId(id: string): string {
  return id.length > 10 ? `${id.slice(0, 8)}...` : id;
}

function renderCategoryIcon(category: ClinicalCategory) {
  switch (category) {
    case 'DIAGNOSIS':
      return <FileText size={13} aria-hidden="true" />;
    case 'MEDICATION':
      return <Pill size={13} aria-hidden="true" />;
    case 'ALLERGY':
      return <AlertTriangle size={13} aria-hidden="true" />;
    case 'ENCOUNTER':
      return <Stethoscope size={13} aria-hidden="true" />;
  }
}

function renderStructuredFields(entry: ClinicalEntry) {
  const fields: { label: string; value: string; mono?: boolean }[] = [];

  switch (entry.category) {
    case 'DIAGNOSIS': {
      const payload = entry.payload as DiagnosisPayload;
      fields.push({ label: 'Code', value: payload.code, mono: true });
      fields.push({ label: 'Description', value: payload.description });
      if (payload.severity) {
        fields.push({ label: 'Severity', value: payload.severity });
      }
      if (payload.notes) {
        fields.push({ label: 'Clinical Notes', value: payload.notes });
      }
      break;
    }
    case 'MEDICATION': {
      const payload = entry.payload as MedicationPayload;
      fields.push({ label: 'Medication', value: payload.name });
      fields.push({ label: 'Dosage', value: payload.dosage });
      fields.push({ label: 'Frequency', value: payload.frequency });
      if (payload.route) {
        fields.push({ label: 'Route', value: payload.route });
      }
      if (payload.notes) {
        fields.push({ label: 'Clinical Notes', value: payload.notes });
      }
      break;
    }
    case 'ALLERGY': {
      const payload = entry.payload as AllergyPayload;
      fields.push({ label: 'Substance', value: payload.substance });
      fields.push({ label: 'Reaction', value: payload.reaction });
      fields.push({ label: 'Severity', value: payload.severity });
      if (payload.notes) {
        fields.push({ label: 'Clinical Notes', value: payload.notes });
      }
      break;
    }
    case 'ENCOUNTER': {
      const payload = entry.payload as EncounterPayload;
      fields.push({ label: 'Encounter Type', value: payload.encounterType });
      fields.push({ label: 'Chief Complaint', value: payload.chiefComplaint });
      fields.push({ label: 'Assessment', value: payload.assessment });
      if (payload.plan) {
        fields.push({ label: 'Care Plan', value: payload.plan });
      }
      if (payload.notes) {
        fields.push({ label: 'Clinical Notes', value: payload.notes });
      }
      break;
    }
  }

  return (
    <dl className={`entry-fields ${entry.status === 'VOIDED' ? 'entry-body--voided' : ''}`}>
      {fields.map((field) => (
        <div key={field.label} className="entry-field">
          <dt>{field.label}</dt>
          <dd className={field.mono ? 'mono' : undefined}>{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PatientDossierView({
  patientId,
  onBackToRoster,
  onUnauthorized,
}: PatientDossierViewProps) {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [entries, setEntries] = useState<ClinicalEntry[]>([]);
  const [activeCategory, setActiveCategory] = useState<CategoryTab>('ALL');

  const [isLoadingPatient, setIsLoadingPatient] = useState(true);
  const [isLoadingEntries, setIsLoadingEntries] = useState(true);
  const [patientError, setPatientError] = useState<{ status: number; message: string } | null>(
    null,
  );
  const [entriesError, setEntriesError] = useState<string | null>(null);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [amendingEntry, setAmendingEntry] = useState<ClinicalEntry | null>(null);
  const [voidingEntry, setVoidingEntry] = useState<ClinicalEntry | null>(null);

  const loadPatient = useCallback(async (): Promise<boolean> => {
    setIsLoadingPatient(true);
    setPatientError(null);
    setPatient(null);
    try {
      const loaded = await api.getPatient(patientId);
      setPatient(loaded);
      return true;
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return false;
        }
        setPatientError({ status: err.status, message: err.message });
      } else {
        setPatientError({ status: 500, message: 'Unable to load patient dossier.' });
      }
      return false;
    } finally {
      setIsLoadingPatient(false);
    }
  }, [patientId, onUnauthorized]);

  const loadEntries = useCallback(
    async (category: CategoryTab): Promise<void> => {
      setIsLoadingEntries(true);
      setEntriesError(null);
      try {
        const list = await api.listEntries(
          patientId,
          category === 'ALL' ? undefined : { category },
        );
        setEntries(list);
      } catch (err: unknown) {
        if (err instanceof ApiError) {
          if (err.status === 401) {
            onUnauthorized();
            return;
          }
          if (err.status === 403 || err.status === 404) {
            setPatientError({ status: err.status, message: err.message });
            return;
          }
          setEntriesError(err.message);
        } else {
          setEntriesError('Unable to load clinical entries.');
        }
      } finally {
        setIsLoadingEntries(false);
      }
    },
    [patientId, onUnauthorized],
  );

  useEffect(() => {
    let active = true;
    setActiveCategory('ALL');
    void (async () => {
      const ok = await loadPatient();
      if (ok && active) {
        await loadEntries('ALL');
      } else if (active) {
        setIsLoadingEntries(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadPatient, loadEntries]);

  function handleSelectTab(tab: CategoryTab): void {
    setActiveCategory(tab);
    void loadEntries(tab);
  }

  if (isLoadingPatient) {
    return (
      <div className="card state-box" role="status" aria-live="polite">
        <p>Loading patient dossier...</p>
      </div>
    );
  }

  if (patientError) {
    const isForbidden = patientError.status === 403;
    const isNotFound = patientError.status === 404;

    return (
      <section className="restricted-card" role="alert" aria-labelledby="dossier-error-heading">
        <div className="restricted-header">
          <ShieldAlert size={24} aria-hidden="true" />
          <h1 id="dossier-error-heading">
            {isForbidden
              ? 'Access Restricted (403)'
              : isNotFound
                ? 'Patient Not Found (404)'
                : `Unable to Open Dossier (${patientError.status})`}
          </h1>
        </div>
        <p>
          {isForbidden
            ? 'You are not authorized to access this patient dossier. This authorization denial has been recorded in the tamper-evident audit log.'
            : isNotFound
              ? 'The requested patient dossier could not be found.'
              : patientError.message}
        </p>
        <button type="button" className="btn btn-secondary" onClick={onBackToRoster}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Roster
        </button>
      </section>
    );
  }

  if (!patient) {
    return null;
  }

  return (
    <section aria-labelledby="patient-dossier-heading">
      <div className="dossier-banner">
        <div className="dossier-banner-top">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBackToRoster}>
            <ArrowLeft size={15} aria-hidden="true" />
            Back to Roster
          </button>

          <button type="button" className="btn btn-primary" onClick={() => setIsAddOpen(true)}>
            <Plus size={16} aria-hidden="true" />
            Add Clinical Entry
          </button>
        </div>

        <div className="dossier-identity">
          <div>
            <h1 id="patient-dossier-heading" className="page-title">
              {patient.fullName}
            </h1>
            <div className="patient-meta-strip">
              <span className="meta-pill">
                <span>MRN</span>
                <span className="mono">{patient.mrn}</span>
              </span>
              <span className="meta-pill">
                <span>DOB</span>
                <span className="tabular">{patient.dateOfBirth}</span>
              </span>
              <span className="meta-pill">
                <span>Entries Shown</span>
                <span className="tabular">{entries.length}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="tab-bar" role="tablist" aria-label="Filter clinical entries by category">
        {CATEGORY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={activeCategory === tab.id}
            onClick={() => handleSelectTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {entriesError && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{entriesError}</span>
        </div>
      )}

      {isLoadingEntries ? (
        <div className="card state-box" role="status" aria-live="polite">
          <p>Loading clinical timeline...</p>
        </div>
      ) : entries.length === 0 ? (
        <div className="card state-box">
          <History size={28} aria-hidden="true" color="var(--text-muted)" />
          <h2>No clinical entries found</h2>
          <p>
            {activeCategory === 'ALL'
              ? 'This dossier has no clinical entries recorded yet.'
              : `No ${activeCategory.toLowerCase()} entries recorded for this patient.`}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setIsAddOpen(true)}>
            <Plus size={16} aria-hidden="true" />
            Add Clinical Entry
          </button>
        </div>
      ) : (
        <div className="timeline-list" aria-label="Clinical entry timeline">
          {entries.map((entry) => {
            const isActionable = entry.status === 'ACTIVE';
            return (
              <article
                key={entry.id}
                className={`entry-card entry-card--${entry.status}`}
                aria-label={`${entry.category} entry (${entry.status})`}
              >
                <div className="entry-card-header">
                  <div className="badge-group">
                    <span className={`badge badge-category--${entry.category}`}>
                      {renderCategoryIcon(entry.category)}
                      {entry.category}
                    </span>
                    <span className={`badge badge-status--${entry.status}`}>{entry.status}</span>
                  </div>

                  <div className="entry-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={!isActionable}
                      onClick={() => setAmendingEntry(entry)}
                      title={
                        isActionable
                          ? 'Create a linked superseding amendment'
                          : `Cannot amend a ${entry.status} record`
                      }
                    >
                      <Edit3 size={14} aria-hidden="true" />
                      Amend
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      disabled={!isActionable}
                      onClick={() => setVoidingEntry(entry)}
                      title={
                        isActionable
                          ? 'Transition record to terminal VOIDED state'
                          : `Cannot void a ${entry.status} record`
                      }
                    >
                      <Ban size={14} aria-hidden="true" />
                      Void
                    </button>
                  </div>
                </div>

                {renderStructuredFields(entry)}

                {(entry.supersedesEntryId ||
                  entry.supersededByEntryId ||
                  entry.amendmentReason ||
                  entry.voidReason) && (
                  <div
                    className={`entry-lineage ${
                      entry.status === 'VOIDED'
                        ? 'entry-lineage--void'
                        : entry.status === 'SUPERSEDED' || entry.supersedesEntryId
                          ? 'entry-lineage--amend'
                          : ''
                    }`}
                  >
                    {entry.supersedesEntryId && (
                      <div>
                        <strong>Supersedes Entry:</strong>{' '}
                        <span className="mono">{shortId(entry.supersedesEntryId)}</span>
                      </div>
                    )}
                    {entry.amendmentReason && (
                      <div>
                        <strong>Amendment Reason:</strong> {entry.amendmentReason}
                      </div>
                    )}
                    {entry.supersededByEntryId && (
                      <div>
                        <strong>Superseded By:</strong>{' '}
                        <span className="mono">{shortId(entry.supersededByEntryId)}</span>
                      </div>
                    )}
                    {entry.voidReason && (
                      <div>
                        <strong>Void Reason:</strong> {entry.voidReason}
                        {entry.voidedAt && (
                          <span className="tabular"> ({formatTimestamp(entry.voidedAt)})</span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="entry-footer">
                  <span>
                    Entry <span className="mono">{shortId(entry.id)}</span> · Author{' '}
                    <span className="mono">{shortId(entry.authorId)}</span>
                  </span>
                  <time className="tabular" dateTime={entry.createdAt}>
                    {formatTimestamp(entry.createdAt)}
                  </time>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {isAddOpen && (
        <AddEntryModal
          patientId={patient.id}
          initialCategory={activeCategory === 'ALL' ? 'DIAGNOSIS' : activeCategory}
          onClose={() => setIsAddOpen(false)}
          onCreated={async (created) => {
            const nextCategory: CategoryTab =
              activeCategory !== 'ALL' && activeCategory !== created.category
                ? 'ALL'
                : activeCategory;
            setActiveCategory(nextCategory);
            await loadEntries(nextCategory);
            setIsAddOpen(false);
          }}
          onUnauthorized={onUnauthorized}
        />
      )}

      {amendingEntry && (
        <AmendEntryModal
          patientId={patient.id}
          entry={amendingEntry}
          onClose={() => setAmendingEntry(null)}
          onAmended={async () => {
            await loadEntries(activeCategory);
            setAmendingEntry(null);
          }}
          onUnauthorized={onUnauthorized}
        />
      )}

      {voidingEntry && (
        <VoidEntryModal
          patientId={patient.id}
          entry={voidingEntry}
          onClose={() => setVoidingEntry(null)}
          onVoided={async () => {
            await loadEntries(activeCategory);
            setVoidingEntry(null);
          }}
          onUnauthorized={onUnauthorized}
        />
      )}
    </section>
  );
}
