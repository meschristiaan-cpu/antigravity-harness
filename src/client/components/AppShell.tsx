import type { ReactNode } from 'react';
import { ClipboardList, LogOut, ShieldCheck, Users } from 'lucide-react';
import type { SessionUser } from '../../contracts';
import type { AppRoute } from '../router';

interface AppShellProps {
  user: SessionUser;
  route: AppRoute;
  onNavigate: (to: string) => void;
  onLogout: () => Promise<void>;
  isLoggingOut: boolean;
  children: ReactNode;
}

export function AppShell({
  user,
  route,
  onNavigate,
  onLogout,
  isLoggingOut,
  children,
}: AppShellProps) {
  const isPatientsActive = route.name === 'patients' || route.name === 'patient-dossier';
  const isAuditActive = route.name === 'audit';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <button
              type="button"
              className="brand-link"
              onClick={() => onNavigate('/patients')}
              aria-label="AegisMD Home — Patient Roster"
            >
              <span className="brand-mark" aria-hidden="true">
                <ShieldCheck size={19} strokeWidth={2.2} />
              </span>
              <span>
                AegisMD
                <span className="brand-subtitle">Clinical Medical Dossier</span>
              </span>
            </button>

            <nav className="nav-links" aria-label="Primary navigation">
              <a
                href="/patients"
                className="nav-link"
                aria-current={isPatientsActive ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  onNavigate('/patients');
                }}
              >
                <Users size={16} aria-hidden="true" />
                Patients
              </a>

              {user.role === 'ADMIN' && (
                <a
                  href="/audit"
                  className="nav-link"
                  aria-current={isAuditActive ? 'page' : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    onNavigate('/audit');
                  }}
                >
                  <ClipboardList size={16} aria-hidden="true" />
                  Audit Log
                </a>
              )}
            </nav>
          </div>

          <div className="user-panel">
            <div className="user-meta" aria-label="Signed-in clinician">
              <span className="user-name">{user.fullName}</span>
              <span className={`role-badge role-badge--${user.role}`}>{user.role}</span>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                void onLogout();
              }}
              disabled={isLoggingOut}
            >
              <LogOut size={15} aria-hidden="true" />
              {isLoggingOut ? 'Signing Out...' : 'Sign Out'}
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">{children}</main>
    </div>
  );
}
