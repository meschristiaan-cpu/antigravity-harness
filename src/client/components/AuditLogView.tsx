import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { AuditChainVerificationResult, AuditEvent } from '../../contracts';
import { ApiError, api } from '../api';

interface AuditLogViewProps {
  onBackToPatients: () => void;
  onUnauthorized: () => void;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

function truncateHash(hash: string): string {
  if (hash.length <= 16) {
    return hash;
  }
  return `${hash.slice(0, 12)}...${hash.slice(-4)}`;
}

function formatActor(actorId: string | null): string {
  if (!actorId) {
    return 'ANONYMOUS';
  }
  return actorId.length > 14 ? `${actorId.slice(0, 8)}...` : actorId;
}

function formatResource(resourceType: string, resourceId: string | null): string {
  if (!resourceId) {
    return resourceType;
  }
  const shortId = resourceId.length > 12 ? `${resourceId.slice(0, 8)}...` : resourceId;
  return `${resourceType} (${shortId})`;
}

export function AuditLogView({ onBackToPatients, onUnauthorized }: AuditLogViewProps) {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [verification, setVerification] = useState<AuditChainVerificationResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; message: string } | null>(null);

  const loadAuditTrail = useCallback(async () => {
    setIsLoading(true);
    setErrorState(null);
    try {
      const [auditData, verifyData] = await Promise.all([
        api.listAuditEvents(),
        api.verifyAuditChain(),
      ]);
      setEvents(auditData.events);
      setVerification(verifyData ?? auditData.verification);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setErrorState({ status: err.status, message: err.message });
      } else {
        setErrorState({ status: 500, message: 'Unable to load audit log.' });
      }
    } finally {
      setIsLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    void loadAuditTrail();
  }, [loadAuditTrail]);

  if (errorState?.status === 403) {
    return (
      <section className="restricted-card" role="alert" aria-labelledby="audit-restricted-heading">
        <div className="restricted-header">
          <ShieldAlert size={24} aria-hidden="true" />
          <h1 id="audit-restricted-heading">
            403 — Access Restricted (Administrator Role Required)
          </h1>
        </div>
        <p>
          Audit log inspection is strictly restricted to accounts with the <strong>ADMIN</strong>{' '}
          role. This denied access attempt has been recorded in the append-only audit trail.
        </p>
        <button type="button" className="btn btn-secondary" onClick={onBackToPatients}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Patients
        </button>
      </section>
    );
  }

  return (
    <section aria-labelledby="audit-log-heading">
      <div className="page-header">
        <div>
          <h1 id="audit-log-heading" className="page-title">
            Security &amp; Clinical Audit Trail
          </h1>
          <p className="page-subtitle">
            Append-only cryptographic hash-chained log of authentication, PHI access, clinical
            mutations, and authorization denials. Zero PHI is stored or displayed.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => void loadAuditTrail()}
          disabled={isLoading}
        >
          <RefreshCw size={15} aria-hidden="true" />
          Re-Verify Chain
        </button>
      </div>

      {errorState && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{errorState.message}</span>
        </div>
      )}

      {verification && (
        <div
          className={`chain-banner ${
            verification.valid ? 'chain-banner--valid' : 'chain-banner--invalid'
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="chain-banner-left">
            {verification.valid ? (
              <CheckCircle2 size={22} aria-hidden="true" />
            ) : (
              <XCircle size={22} aria-hidden="true" />
            )}
            <div>
              <div className="chain-title">
                {verification.valid ? 'Chain Verified' : 'Tamper Alert'}
              </div>
              <div className="chain-meta tabular">
                {verification.valid
                  ? `All ${verification.checkedCount} sequential audit entries verified against SHA-256 hash links.`
                  : `Hash chain integrity failure detected${
                      verification.brokenAtSequence !== undefined
                        ? ` at sequence #${verification.brokenAtSequence}`
                        : ''
                    }${verification.reason ? `: ${verification.reason}` : '.'}`}
              </div>
            </div>
          </div>

          <span
            className={`badge ${
              verification.valid ? 'badge-status--ACTIVE' : 'badge-status--VOIDED'
            }`}
          >
            {verification.valid ? 'Chain Verified' : 'Tamper Alert'}
          </span>
        </div>
      )}

      <div className="card">
        {isLoading ? (
          <div className="state-box" role="status" aria-live="polite">
            <p>Loading and verifying append-only audit trail...</p>
          </div>
        ) : events.length === 0 ? (
          <div className="state-box">
            <ClipboardList size={28} aria-hidden="true" color="var(--text-muted)" />
            <h2>No audit events recorded</h2>
            <p>Audit events will appear here in strict chronological order.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Timestamp</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Role</th>
                  <th scope="col">Action</th>
                  <th scope="col">Resource</th>
                  <th scope="col">Outcome</th>
                  <th scope="col">Entry Hash</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td className="tabular" style={{ whiteSpace: 'nowrap' }}>
                      {formatTimestamp(event.timestamp)}
                    </td>
                    <td className="mono" title={event.actorId ?? 'ANONYMOUS'}>
                      {formatActor(event.actorId)}
                    </td>
                    <td>
                      <span className={`role-badge role-badge--${event.role}`}>{event.role}</span>
                    </td>
                    <td className="mono" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {event.action}
                    </td>
                    <td className="mono" style={{ fontSize: '0.82rem' }}>
                      {formatResource(event.resourceType, event.resourceId)}
                    </td>
                    <td>
                      <span className={`badge badge-outcome--${event.outcome}`}>
                        {event.outcome}
                      </span>
                    </td>
                    <td>
                      <span className="hash-chip" title={event.entryHash}>
                        {truncateHash(event.entryHash)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
