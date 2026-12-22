import { useState } from 'react';
import { api } from '../api/client.js';
import { Field, FormError, useSubmit } from '../components/Form.jsx';
import { Modal } from '../components/Modal.jsx';
import { Empty, ErrorState, Loading } from '../components/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApi } from '../hooks/useApi.js';

function ServiceForm({ service, onSaved, onCancel }) {
  const { busy, error, onSubmit } = useSubmit(async (body) => {
    if (service._id) await api(`/services/${service._id}`, { method: 'PUT', body });
    else await api('/services', { method: 'POST', body });
    onSaved(service._id ? 'Changes saved' : 'Service added');
  });

  return (
    <form onSubmit={onSubmit}>
      <Field label="Name">
        <input
          name="name"
          required
          minLength={2}
          maxLength={60}
          defaultValue={service.name}
          autoFocus
        />
      </Field>
      <Field label="Owner team">
        <input
          name="ownerTeam"
          required
          minLength={2}
          maxLength={60}
          defaultValue={service.ownerTeam}
        />
      </Field>
      <Field label="Description (optional)">
        <textarea name="description" rows={3} maxLength={300} defaultValue={service.description} />
      </Field>
      <FormError message={error} />
      <div className="form-actions">
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="button primary" disabled={busy}>
          {busy ? 'Saving…' : service._id ? 'Save changes' : 'Add service'}
        </button>
      </div>
    </form>
  );
}

function TeamRoles() {
  const { data, error, reload } = useApi('/users');
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [savingId, setSavingId] = useState(null);

  async function changeRole(member, role) {
    setSavingId(member._id);
    try {
      await api(`/users/${member._id}/role`, { method: 'PATCH', body: { role } });
      toast(`Updated ${member.name} to ${role}`);
      await reload();
      if (member._id === user?._id) await refreshUser();
    } catch (failure) {
      toast(failure.message, 'error');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section>
      <h2>Team &amp; roles</h2>
      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && !error && <Loading label="Loading team" />}
      {data && (
        <ul className="list">
          {data.users.map((member) => (
            <li key={member._id} className="service-row">
              <div className="grow">
                <strong>{member.name}</strong>
                {member._id === user?._id && <small>You</small>}
              </div>
              <select
                aria-label={`Role for ${member.name}`}
                value={member.role}
                disabled={savingId === member._id}
                onChange={(e) => changeRole(member, e.target.value)}
                style={{ width: 'auto' }}
              >
                <option value="admin">Admin</option>
                <option value="engineer">Engineer</option>
              </select>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Services() {
  const { data, error, reload } = useApi('/services');
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState(null);

  async function remove(service) {
    if (!window.confirm(`Delete the service "${service.name}"?`)) return;
    try {
      await api(`/services/${service._id}`, { method: 'DELETE' });
      toast('Service deleted');
      reload();
    } catch (failure) {
      toast(failure.message, 'error');
    }
  }

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Loading label="Loading services" />;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Services</h1>
          <p>
            The systems your team looks after.
            {!isAdmin && ' Only an admin can change this list.'}
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="button primary" onClick={() => setEditing({})}>
            Add service
          </button>
        )}
      </header>

      <section>
        {data.services.length === 0 ? (
          <div className="panel">
            <Empty title="No services yet">
              <p>Incidents are logged against a service.</p>
            </Empty>
          </div>
        ) : (
          <ul className="list">
            {data.services.map((service) => (
              <li key={service._id} className="service-row">
                <div className="grow">
                  <strong>{service.name}</strong>
                  <small>{service.description || 'No description'}</small>
                </div>
                <span>{service.ownerTeam}</span>
                {isAdmin && (
                  <div className="actions">
                    <button type="button" className="button" onClick={() => setEditing(service)}>
                      Edit
                    </button>
                    <button type="button" className="button danger" onClick={() => remove(service)}>
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {isAdmin && <TeamRoles />}

      {editing && (
        <Modal
          title={editing._id ? 'Edit service' : 'Add service'}
          onClose={() => setEditing(null)}
        >
          <ServiceForm
            service={editing}
            onCancel={() => setEditing(null)}
            onSaved={(message) => {
              setEditing(null);
              toast(message);
              reload();
            }}
          />
        </Modal>
      )}
    </>
  );
}
