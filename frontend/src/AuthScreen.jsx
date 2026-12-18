import { useState } from 'react';
import { api } from './services/api.js';
export function Logo() {
  return (
    <div className="brand-mark">
      <span>R</span>
      <strong>resolvo</strong>
    </div>
  );
}

export function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    const registering = mode === 'register';
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const result = await api(`/auth/${registering ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (registering) {
        setMode('login');
        setNotice(result || 'If registration is available, you can now sign in.');
        return;
      }
      onAuthenticated(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-brand">
        <Logo />
      </div>
      <section className="auth-card">
        <p className="eyebrow">SOFTWARE QUALITY, IN FOCUS</p>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="muted">
          {mode === 'login'
            ? 'Sign in to pick up where your team left off.'
            : 'Bring your team’s quality workflow together.'}
        </p>
        <form onSubmit={submit} className="form-stack">
          {mode === 'register' && (
            <label>
              Full name
              <input name="name" autoComplete="name" required maxLength="100" />
            </label>
          )}
          <label>
            Email address
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength="8"
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="alert alert-success" role="status">
              {notice}
            </p>
          )}
          <button className="button button-primary button-wide" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <p className="auth-switch">
          {mode === 'login' ? 'New to Resolvo?' : 'Already have an account?'}
          <button
            className="text-button"
            onClick={() => {
              setError('');
              setNotice('');
              setMode(mode === 'login' ? 'register' : 'login');
            }}
          >
            {mode === 'login' ? 'Create account' : 'Sign in'}
          </button>
        </p>
      </section>
      <p className="auth-tagline">Find defects. Validate fixes. Release with confidence.</p>
    </main>
  );
}
