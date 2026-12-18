import { useAuth } from '../../hooks/useAuth.js';
import Logo from '../layout/Logo.jsx';
import Alert from './Alert.jsx';

// Shown when a saved session could not be checked because the server was unavailable.
export default function SessionRestoreError() {
  const { restoreError, retryRestore, logout } = useAuth();

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Logo />
        <h1 className="auth-title">We couldn&apos;t restore your session</h1>
        <p className="auth-subtitle">You are still signed in. Try again once the server is reachable.</p>
        <div className="form">
          <Alert>{restoreError}</Alert>
          <button type="button" className="btn btn-primary btn-block" onClick={retryRestore}>
            Try again
          </button>
          <button type="button" className="btn btn-secondary btn-block" onClick={logout}>
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}
