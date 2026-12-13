import { useState, type FormEvent } from 'react';
import { AlertCircle, Lock, ShieldCheck } from 'lucide-react';
import type { SessionUser } from '../../contracts';
import { ApiError, api } from '../api';

interface LoginViewProps {
  onLoginSuccess: (user: SessionUser) => void;
}

export function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both your clinic email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await api.login({ email: trimmedEmail, password });
      onLoginSuccess(user);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401 || err.code === 'AUTH_INVALID_CREDENTIALS') {
          setErrorMessage('Invalid email or password. Please verify your credentials.');
        } else {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage('Unable to complete sign-in. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-card" aria-labelledby="login-heading">
        <div className="auth-header">
          <span className="brand-mark" aria-hidden="true">
            <ShieldCheck size={20} strokeWidth={2.2} />
          </span>
          <div>
            <h1 id="login-heading" className="auth-title">
              AegisMD Clinical Portal
            </h1>
            <p className="auth-subtitle">
              Sign in with your authorized clinic account to access assigned patient dossiers.
            </p>
          </div>
        </div>

        {errorMessage && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorMessage}</span>
          </div>
        )}

        <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
          <div className="field">
            <label htmlFor="login-email" className="field-label">
              Email Address
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              className="input"
              placeholder="clinician@clinic.local"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="field">
            <label htmlFor="login-password" className="field-label">
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              className="input"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              disabled={isSubmitting}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="auth-footer-note">
          <Lock size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>All authentication and clinical record access events are immutably audited.</span>
        </div>
      </section>
    </div>
  );
}
