import { useState } from 'react';
import { Field, FormError, useSubmit } from '../components/Form.jsx';
import { Logo } from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

// Decorative preview of the 30-day health strip.
const PREVIEW = Array.from(
  { length: 30 },
  (_, i) => ({ 6: 'sev3', 17: 'sev1', 25: 'sev2' })[i] ?? 'ok',
);

export default function Login() {
  const { authenticate } = useAuth();
  const [mode, setMode] = useState('login');
  const registering = mode === 'register';
  const { busy, error, onSubmit } = useSubmit((values) => authenticate(mode, values));

  return (
    <div className="auth">
      <section className="auth-intro">
        <Logo />
        <div>
          <h1>From first alert to root cause, in one place.</h1>
          <p>
            Declare incidents, keep a shared timeline while you fix them, and see how quickly your
            team recovers.
          </p>
          <div className="strip large" aria-hidden="true">
            {PREVIEW.map((tone, i) => (
              <span key={i} className={tone} />
            ))}
          </div>
        </div>
      </section>

      <section className="auth-form">
        <form onSubmit={onSubmit} key={mode}>
          <h2>{registering ? 'Create your account' : 'Sign in'}</h2>
          {registering && (
            <Field label="Name">
              <input name="name" required minLength={2} maxLength={60} autoComplete="name" />
            </Field>
          )}
          <Field label="Email">
            <input name="email" type="email" required autoComplete="email" />
          </Field>
          <Field
            label="Password"
            hint={registering ? 'At least 8 characters, with a letter and a number.' : null}
          >
            <input
              name="password"
              type="password"
              required
              minLength={registering ? 8 : 1}
              maxLength={72}
              autoComplete={registering ? 'new-password' : 'current-password'}
            />
          </Field>
          <FormError message={error} />
          <button type="submit" className="button primary wide" disabled={busy}>
            {busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
          </button>
          <p className="switch">
            {registering ? 'Already have an account?' : 'New here?'}{' '}
            <button
              type="button"
              className="link"
              onClick={() => setMode(registering ? 'login' : 'register')}
            >
              {registering ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}
