import { useState } from 'react';

/** A label, its control, and an optional hint. */
export const Field = ({ label, hint, children }) => (
  <label className="field">
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);

/** Shared submit handling: busy state, and the server's error message. */
// eslint-disable-next-line react-refresh/only-export-components
export function useSubmit(action) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await action(Object.fromEntries(new FormData(event.currentTarget)));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, onSubmit };
}

export const FormError = ({ message }) =>
  message ? (
    <p className="form-error" role="alert">
      {message}
    </p>
  ) : null;
