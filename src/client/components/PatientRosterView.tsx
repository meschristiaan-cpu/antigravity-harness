import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ChevronRight,
  RefreshCw,
  Search,
  ShieldAlert,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { Patient, SessionUser } from '../../contracts';
import { ApiError, api } from '../api';

interface PatientRosterViewProps {
  user: SessionUser;
  onSelectPatient: (patientId: string) => void;
  onUnauthorized: () => void;
}

export function PatientRosterView({
  user,
  onSelectPatient,
  onUnauthorized,
}: PatientRosterViewProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; message: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [mrn, setMrn] = useState('');
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);

  const canRegister = user.role === 'ADMIN' || user.role === 'CLINICIAN';

  const loadPatients = useCallback(async () => {
    setIsLoading(true);
    setErrorState(null);
    try {
      const list = await api.listPatients();
      setPatients(list);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setErrorState({ status: err.status, message: err.message });
      } else {
        setErrorState({ status: 500, message: 'Failed to load patient roster.' });
      }
    } finally {
      setIsLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    void loadPatients();
  }, [loadPatients]);

  const filteredPatients = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return patients;
    }
    return patients.filter(
      (patient) =>
        patient.fullName.toLowerCase().includes(query) ||
        patient.mrn.toLowerCase().includes(query),
    );
  }, [patients, searchQuery]);

  function openRegisterModal(): void {
    setFullName('');
    setDateOfBirth('');
    setMrn('');
    setRegisterError(null);
    setIsRegisterOpen(true);
  }

  function closeRegisterModal(): void {
    if (!isRegistering) {
      setIsRegisterOpen(false);
      setRegisterError(null);
    }
  }

  async function handleRegisterSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setRegisterError(null);

    const trimmedName = fullName.trim();
    const trimmedDob = dateOfBirth.trim();
    const trimmedMrn = mrn.trim();

    if (!trimmedName || !trimmedDob || !trimmedMrn) {
      setRegisterError('Full Name, Date of Birth, and MRN are all required.');
      return;
    }

    setIsRegistering(true);
    try {
      const created = await api.createPatient({
        fullName: trimmedName,
        dateOfBirth: trimmedDob,
        mrn: trimmedMrn,
      });
      setPatients((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      setIsRegisterOpen(false);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        if (err.status === 409 || err.code === 'DUPLICATE_MRN') {
          setRegisterError(
            err.message || 'A patient with this MRN is already registered (409 Conflict).',
          );
        } else {
          setRegisterError(err.message);
        }
      } else {
        setRegisterError('Unable to register patient. Please try again.');
      }
    } finally {
      setIsRegistering(false);
    }
  }

  return (
    <section aria-labelledby="roster-heading">
      <div className="page-header">
        <div>
          <h1 id="roster-heading" className="page-title">
            Patient Roster
          </h1>
          <p className="page-subtitle">
            {user.role === 'ADMIN'
              ? 'All clinic patient dossiers authorized under administrator scope.'
              : 'Patients currently assigned to your care team.'}
          </p>
        </div>

        {canRegister && (
          <button type="button" className="btn btn-primary" onClick={openRegisterModal}>
            <UserPlus size={16} aria-hidden="true" />
            Register Patient
          </button>
        )}
      </div>

      {errorState && errorState.status === 403 ? (
        <div className="restricted-card" role="alert">
          <div className="restricted-header">
            <ShieldAlert size={24} aria-hidden="true" />
            <h1>Access Restricted (403)</h1>
          </div>
          <p>
            Your role does not have permission to view the clinic patient roster. This access
            check has been recorded in the audit log.
          </p>
        </div>
      ) : (
        <div className="card">
          <div className="toolbar">
            <div className="search-box">
              <Search size={16} className="search-icon" aria-hidden="true" />
              <label htmlFor="patient-search" className="sr-only">
                Search patients by name or MRN
              </label>
              <input
                id="patient-search"
                type="search"
                className="input search-input"
                placeholder="Search by full name or MRN..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span className="tabular" style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {filteredPatients.length} of {patients.length}{' '}
                {patients.length === 1 ? 'patient' : 'patients'}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void loadPatients()}
                disabled={isLoading}
                aria-label="Refresh patient roster"
              >
                <RefreshCw size={14} aria-hidden="true" />
                Refresh
              </button>
            </div>
          </div>

          {errorState && (
            <div style={{ padding: '1rem 1.25rem 0' }}>
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{errorState.message}</span>
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="state-box" role="status" aria-live="polite">
              <p>Loading assigned patient roster...</p>
            </div>
          ) : filteredPatients.length === 0 ? (
            <div className="state-box">
              <Users size={28} aria-hidden="true" color="var(--text-muted)" />
              <h2>{patients.length === 0 ? 'No patients registered yet' : 'No matching patients'}</h2>
              <p>
                {patients.length === 0
                  ? 'Register a patient to begin documenting immutable diagnoses, medications, allergies, and encounters.'
                  : 'Try adjusting your name or MRN search query.'}
              </p>
              {patients.length === 0 && canRegister && (
                <button type="button" className="btn btn-primary" onClick={openRegisterModal}>
                  <UserPlus size={16} aria-hidden="true" />
                  Register Patient
                </button>
              )}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Patient Name</th>
                    <th scope="col">MRN</th>
                    <th scope="col">Date of Birth</th>
                    <th scope="col" style={{ textAlign: 'right' }}>
                      Dossier
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPatients.map((patient) => (
                    <tr
                      key={patient.id}
                      className="patient-row"
                      onClick={() => onSelectPatient(patient.id)}
                    >
                      <td>
                        <button
                          type="button"
                          className="patient-name-link"
                          onClick={(event) => {
                            event.stopPropagation();
                            onSelectPatient(patient.id);
                          }}
                        >
                          {patient.fullName}
                        </button>
                      </td>
                      <td className="mono">{patient.mrn}</td>
                      <td className="tabular">{patient.dateOfBirth}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(event) => {
                            event.stopPropagation();
                            onSelectPatient(patient.id);
                          }}
                        >
                          Open Dossier
                          <ChevronRight size={15} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {isRegisterOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeRegisterModal();
            }
          }}
        >
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="register-patient-title"
          >
            <div className="modal-header">
              <h2 id="register-patient-title" className="modal-title">
                Register New Patient
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closeRegisterModal}
                aria-label="Close registration modal"
                disabled={isRegistering}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="modal-body">
              {registerError && (
                <div className="alert alert-error" role="alert">
                  <AlertCircle
                    size={18}
                    aria-hidden="true"
                    style={{ flexShrink: 0, marginTop: 2 }}
                  />
                  <span>{registerError}</span>
                </div>
              )}

              <form
                className="form-stack"
                onSubmit={(event) => void handleRegisterSubmit(event)}
                noValidate
              >
                <div className="field">
                  <label htmlFor="patient-full-name" className="field-label">
                    Full Name
                  </label>
                  <input
                    id="patient-full-name"
                    name="fullName"
                    type="text"
                    className="input"
                    placeholder="e.g., Maya Lin"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    required
                    disabled={isRegistering}
                  />
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="patient-dob" className="field-label">
                      Date of Birth
                    </label>
                    <input
                      id="patient-dob"
                      name="dateOfBirth"
                      type="date"
                      className="input tabular"
                      value={dateOfBirth}
                      onChange={(event) => setDateOfBirth(event.target.value)}
                      required
                      disabled={isRegistering}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="patient-mrn" className="field-label">
                      MRN
                    </label>
                    <input
                      id="patient-mrn"
                      name="mrn"
                      type="text"
                      className="input mono"
                      placeholder="e.g., MRN-2048"
                      value={mrn}
                      onChange={(event) => setMrn(event.target.value)}
                      required
                      disabled={isRegistering}
                    />
                    <span className="field-hint">Letters, numbers, hyphens, or underscores.</span>
                  </div>
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={closeRegisterModal}
                    disabled={isRegistering}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={isRegistering}>
                    {isRegistering ? 'Registering...' : 'Register Patient'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
