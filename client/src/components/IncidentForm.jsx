import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { SEVERITY_LABELS } from '../utils/format.js';
import { Field, FormError, useSubmit } from './Form.jsx';
import { ErrorState, Loading } from './States.jsx';

/** Used both to declare a new incident and to edit an existing one. */
export function IncidentForm({ incident, onSaved, onCancel }) {
  const services = useApi('/services');
  const users = useApi('/users');

  const { busy, error, onSubmit } = useSubmit(async (values) => {
    const body = { ...values, assignee: values.assignee || null };
    const data = incident
      ? await api(`/incidents/${incident._id}`, { method: 'PATCH', body })
      : await api('/incidents', { method: 'POST', body });
    onSaved(data.incident);
  });

  if (services.error) return <ErrorState error={services.error} onRetry={services.reload} />;
  if (users.error) return <ErrorState error={users.error} onRetry={users.reload} />;
  if (!services.data || !users.data) return <Loading />;

  if (!incident && services.data.services.length === 0) {
    return (
      <p>
        Add a service first. Every incident belongs to one. An admin can add it on the Services
        page.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit}>
      <Field label="Title">
        <input
          name="title"
          required
          minLength={5}
          maxLength={120}
          defaultValue={incident?.title}
          placeholder="Checkout is returning errors"
          autoFocus
        />
      </Field>
      <Field label="What is happening?" hint="Who is affected, and what they see.">
        <textarea
          name="description"
          required
          minLength={10}
          maxLength={2000}
          rows={4}
          defaultValue={incident?.description}
        />
      </Field>
      <div className="field-row">
        {!incident && (
          <Field label="Affected service">
            <select name="service" required defaultValue="">
              <option value="" disabled>
                Choose a service
              </option>
              {services.data.services.map((service) => (
                <option key={service._id} value={service._id}>
                  {service.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Severity">
          <select name="severity" defaultValue={incident?.severity ?? 'SEV2'}>
            {Object.entries(SEVERITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {value}, {label.toLowerCase()}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Assignee">
          <select name="assignee" defaultValue={incident?.assignee?._id ?? ''}>
            <option value="">Unassigned</option>
            {users.data.users.map((user) => (
              <option key={user._id} value={user._id}>
                {user.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <FormError message={error} />
      <div className="form-actions">
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="button primary" disabled={busy}>
          {busy ? 'Saving…' : incident ? 'Save changes' : 'Declare incident'}
        </button>
      </div>
    </form>
  );
}
