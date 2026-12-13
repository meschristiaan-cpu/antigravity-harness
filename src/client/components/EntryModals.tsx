import { useState, type FormEvent } from 'react';
import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import type {
  AllergyPayload,
  ClinicalCategory,
  ClinicalEntry,
  CreateEntryInput,
  DiagnosisPayload,
  EncounterPayload,
  MedicationPayload,
} from '../../contracts';
import { ApiError, api } from '../api';
import {
  buildPayloadFromFormState,
  createEmptyEntryFormState,
  createFormStateFromPayload,
  EntryFormFields,
  type EntryFormState,
} from './EntryFormFields';

interface AddEntryModalProps {
  patientId: string;
  initialCategory?: ClinicalCategory;
  onClose: () => void;
  onCreated: (entry: ClinicalEntry) => Promise<void>;
  onUnauthorized: () => void;
}

export function AddEntryModal({
  patientId,
  initialCategory = 'DIAGNOSIS',
  onClose,
  onCreated,
  onUnauthorized,
}: AddEntryModalProps) {
  const [category, setCategory] = useState<ClinicalCategory>(initialCategory);
  const [formState, setFormState] = useState<EntryFormState>(() => createEmptyEntryFormState());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function updateForm(patch: Partial<EntryFormState>): void {
    setFormState((prev) => ({ ...prev, ...patch }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrorMessage(null);

    const { payload, validationError } = buildPayloadFromFormState(category, formState);
    if (validationError || !payload) {
      setErrorMessage(validationError ?? 'Please complete all required clinical fields.');
      return;
    }

    let input: CreateEntryInput;
    switch (category) {
      case 'DIAGNOSIS':
        input = { category: 'DIAGNOSIS', payload: payload as DiagnosisPayload };
        break;
      case 'MEDICATION':
        input = { category: 'MEDICATION', payload: payload as MedicationPayload };
        break;
      case 'ALLERGY':
        input = { category: 'ALLERGY', payload: payload as AllergyPayload };
        break;
      case 'ENCOUNTER':
        input = { category: 'ENCOUNTER', payload: payload as EncounterPayload };
        break;
    }

    setIsSubmitting(true);
    try {
      const created = await api.createEntry(patientId, input);
      await onCreated(created);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to record clinical entry.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-entry-modal-title"
      >
        <div className="modal-header">
          <h2 id="add-entry-modal-title" className="modal-title">
            Add Clinical Entry
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close add clinical entry modal"
            disabled={isSubmitting}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          {errorMessage && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
            <div className="field">
              <label htmlFor="add-entry-category" className="field-label">
                Clinical Category
              </label>
              <select
                id="add-entry-category"
                className="select"
                value={category}
                onChange={(event) => {
                  setCategory(event.target.value as ClinicalCategory);
                  setErrorMessage(null);
                }}
                disabled={isSubmitting}
              >
                <option value="DIAGNOSIS">DIAGNOSIS</option>
                <option value="MEDICATION">MEDICATION</option>
                <option value="ALLERGY">ALLERGY</option>
                <option value="ENCOUNTER">ENCOUNTER</option>
              </select>
            </div>

            <EntryFormFields
              idPrefix="add-entry"
              category={category}
              state={formState}
              disabled={isSubmitting}
              onChange={updateForm}
            />

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting ? 'Saving Entry...' : 'Save Clinical Entry'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

interface AmendEntryModalProps {
  patientId: string;
  entry: ClinicalEntry;
  onClose: () => void;
  onAmended: () => Promise<void>;
  onUnauthorized: () => void;
}

export function AmendEntryModal({
  patientId,
  entry,
  onClose,
  onAmended,
  onUnauthorized,
}: AmendEntryModalProps) {
  const [reason, setReason] = useState('');
  const [formState, setFormState] = useState<EntryFormState>(() =>
    createFormStateFromPayload(entry.category, entry.payload),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function updateForm(patch: Partial<EntryFormState>): void {
    setFormState((prev) => ({ ...prev, ...patch }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      setErrorMessage('Amendment reason is required (minimum 3 characters).');
      return;
    }

    const { payload, validationError } = buildPayloadFromFormState(entry.category, formState);
    if (validationError || !payload) {
      setErrorMessage(validationError ?? 'Please complete all required clinical fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.amendEntry(patientId, entry.id, {
        reason: trimmedReason,
        payload,
      });
      await onAmended();
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to amend clinical entry.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="amend-entry-modal-title"
      >
        <div className="modal-header">
          <h2 id="amend-entry-modal-title" className="modal-title">
            Amend {entry.category} Entry
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close amend clinical entry modal"
            disabled={isSubmitting}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          <div className="alert alert-warning" role="note">
            <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Original record will be preserved as <strong>SUPERSEDED</strong> and linked to a new{' '}
              <strong>ACTIVE</strong> superseding record.
            </span>
          </div>

          {errorMessage && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
            <div className="field">
              <label htmlFor="amend-reason" className="field-label">
                Amendment Reason
              </label>
              <input
                id="amend-reason"
                type="text"
                className="input"
                placeholder="e.g., Updated severity following repeat clinical readings"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>

            <EntryFormFields
              idPrefix="amend-entry"
              category={entry.category}
              state={formState}
              disabled={isSubmitting}
              onChange={updateForm}
            />

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting ? 'Submitting Amendment...' : 'Confirm Amendment'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

interface VoidEntryModalProps {
  patientId: string;
  entry: ClinicalEntry;
  onClose: () => void;
  onVoided: () => Promise<void>;
  onUnauthorized: () => void;
}

export function VoidEntryModal({
  patientId,
  entry,
  onClose,
  onVoided,
  onUnauthorized,
}: VoidEntryModalProps) {
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      setErrorMessage('Void reason is required (minimum 3 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.voidEntry(patientId, entry.id, { reason: trimmedReason });
      await onVoided();
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to void clinical entry.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="void-entry-modal-title"
      >
        <div className="modal-header">
          <h2 id="void-entry-modal-title" className="modal-title">
            Void {entry.category} Entry
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close void clinical entry modal"
            disabled={isSubmitting}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          <div className="alert alert-error" role="note">
            <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Voiding transitions this record to terminal <strong>VOIDED</strong> status. Voided
              entries remain preserved in the timeline and cannot be amended or voided again.
            </span>
          </div>

          {errorMessage && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
            <div className="field">
              <label htmlFor="void-reason" className="field-label">
                Void Reason
              </label>
              <textarea
                id="void-reason"
                className="textarea"
                placeholder="e.g., Entered in error; confirmed negative allergy challenge"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
                disabled={isSubmitting}
              />
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-danger" disabled={isSubmitting}>
                {isSubmitting ? 'Voiding Entry...' : 'Confirm Void'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
