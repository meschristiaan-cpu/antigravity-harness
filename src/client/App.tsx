import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { SessionUser } from '../contracts';
import { api } from './api';
import { AppShell } from './components/AppShell';
import { AuditLogView } from './components/AuditLogView';
import { LoginView } from './components/LoginView';
import { PatientDossierView } from './components/PatientDossierView';
import { PatientRosterView } from './components/PatientRosterView';
import { usePathnameRouter } from './router';

export function App() {
  const { route, navigate } = usePathnameRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const currentUser = await api.getMe();
        if (mounted) {
          setUser(currentUser);
        }
      } catch {
        if (mounted) {
          setUser(null);
        }
      } finally {
        if (mounted) {
          setIsCheckingSession(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (isCheckingSession) {
      return;
    }

    if (!user) {
      if (route.name !== 'login') {
        navigate('/login', { replace: true });
      }
      return;
    }

    if (route.name === 'root' || route.name === 'login') {
      navigate('/patients', { replace: true });
    }
  }, [isCheckingSession, user, route.name, navigate]);

  const handleUnauthorized = useCallback(() => {
    setUser(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  const handleLoginSuccess = useCallback(
    (authenticatedUser: SessionUser) => {
      setUser(authenticatedUser);
      navigate('/patients', { replace: true });
    },
    [navigate],
  );

  const handleLogout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await api.logout();
    } catch {
      // Session may already be expired or revoked; clear local state regardless.
    } finally {
      setUser(null);
      setIsLoggingOut(false);
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  if (isCheckingSession) {
    return (
      <div className="auth-page" role="status" aria-live="polite">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <span
            className="brand-mark"
            aria-hidden="true"
            style={{ margin: '0 auto 0.85rem', display: 'inline-flex' }}
          >
            <ShieldCheck size={20} strokeWidth={2.2} />
          </span>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontWeight: 500 }}>
            Verifying clinical session...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <AppShell
      user={user}
      route={route}
      onNavigate={(to) => navigate(to)}
      onLogout={handleLogout}
      isLoggingOut={isLoggingOut}
    >
      {route.name === 'patients' && (
        <PatientRosterView
          user={user}
          onSelectPatient={(patientId) => navigate(`/patients/${encodeURIComponent(patientId)}`)}
          onUnauthorized={handleUnauthorized}
        />
      )}

      {route.name === 'patient-dossier' && (
        <PatientDossierView
          patientId={route.patientId}
          onBackToRoster={() => navigate('/patients')}
          onUnauthorized={handleUnauthorized}
        />
      )}

      {route.name === 'audit' && (
        <AuditLogView
          onBackToPatients={() => navigate('/patients')}
          onUnauthorized={handleUnauthorized}
        />
      )}

      {route.name === 'not-found' && (
        <section className="card state-box" aria-labelledby="not-found-heading">
          <h1 id="not-found-heading">Page Not Found</h1>
          <p>The requested clinical route does not exist.</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/patients')}>
            Go to Patient Roster
          </button>
        </section>
      )}
    </AppShell>
  );
}
