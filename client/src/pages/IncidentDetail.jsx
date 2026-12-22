import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { Severity, Status } from '../components/Badges.jsx';
import { Elapsed } from '../components/Elapsed.jsx';
import { Field, FormError, useSubmit } from '../components/Form.jsx';
import { IncidentForm } from '../components/IncidentForm.jsx';
import { Modal } from '../components/Modal.jsx';
import { ErrorState, Loading } from '../components/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatDateTime, incidentCode, STATUS_LABELS } from '../utils/format.js';

const STAGES = Object.keys(STATUS_LABELS);

/** Where the incident is on its way from alert to fix. */
const Stages = ({ status }) => (
  <ol className="stages">
    {STAGES.map((stage, index) => (
      <li
        key={stage}
        className={index <= STAGES.indexOf(status) ? 'done' : ''}
        aria-current={stage === status ? 'step' : undefined}
      >
        {STATUS_LABELS[stage]}
      </li>
    ))}
  </ol>
);

function StatusForm({ incident, onSaved }) {
  const resolved = incident.status === 'resolved';
  const choices = resolved ? ['investigating'] : STAGES.filter((s) => s !== incident.status);
  const [next, setNext] = useState(choices[0]);

  const { busy, error, onSubmit } = useSubmit(async (values) => {
    const data = await api(`/incidents/${incident._id}/status`, { method: 'POST', body: values });
    onSaved(data.incident, resolved ? 'Incident reopened' : `Status changed to ${next}`);
  });

  return (
    <form className="panel" onSubmit={onSubmit}>
      <h2>{resolved ? 'Reopen incident' : 'Update status'}</h2>
      <Field label="New status">
        <select name="status" value={next} onChange={(e) => setNext(e.target.value)}>
          {choices.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </Field>
      {next === 'resolved' && (
        <>
          <Field label="Root cause">
            <textarea
              name="rootCause"
              rows={3}
              required
              maxLength={2000}
              defaultValue={incident.rootCause}
            />
          </Field>
          <Field label="How was it fixed?">
            <textarea
              name="resolution"
              rows={3}
              required
              maxLength={2000}
              defaultValue={incident.resolution}
            />
          </Field>
        </>
      )}
      <Field label="Comment (optional)">
        <input name="message" maxLength={900} />
      </Field>
      <FormError message={error} />
      <button type="submit" className="button primary wide" disabled={busy}>
        {busy ? 'Saving…' : resolved ? 'Reopen incident' : 'Update status'}
      </button>
    </form>
  );
}

function NoteForm({ incident, onSaved }) {
  const [message, setMessage] = useState('');
  const { busy, error, onSubmit } = useSubmit(async (values) => {
    const data = await api(`/incidents/${incident._id}/notes`, { method: 'POST', body: values });
    setMessage('');
    onSaved(data.incident, 'Note added');
  });

  return (
    <form className="note-form" onSubmit={onSubmit}>
      <textarea
        name="message"
        rows={2}
        required
        maxLength={1000}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        aria-label="Add a note"
        placeholder="What did you check, change or find?"
      />
      <FormError message={error} />
      <button type="submit" className="button" disabled={busy || !message.trim()}>
        Add note
      </button>
    </form>
  );
}

export default function IncidentDetail() {
  const { id } = useParams();
  const { data, error, loading, reload, setData } = useApi(`/incidents/${id}`);
  const { isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  // The id check avoids flashing the previous incident while the next one loads.
  if (!data || (loading && data.incident._id !== id)) return <Loading label="Loading incident" />;

  const { incident } = data;

  function saved(updated, message) {
    setData({ incident: updated });
    toast(message);
  }

  async function run(action) {
    try {
      await action();
    } catch (failure) {
      toast(failure.message, 'error');
      reload();
    }
  }

  const acknowledge = () =>
    run(async () => {
      const result = await api(`/incidents/${id}/acknowledge`, { method: 'POST' });
      saved(result.incident, 'Incident acknowledged');
    });

  const remove = () =>
    run(async () => {
      if (!window.confirm(`Delete ${incidentCode(incident.number)}? This cannot be undone.`))
        return;
      await api(`/incidents/${id}`, { method: 'DELETE' });
      toast('Incident deleted');
      navigate('/incidents');
    });

  const canAcknowledge = !incident.acknowledgedAt && incident.status !== 'resolved';

  return (
    <>
      <Link to="/incidents" className="back">
        Back to incidents
      </Link>
      <header className="incident-head">
        <div>
          <div className="meta">
            <Severity level={incident.severity} />
            <span>{incidentCode(incident.number)}</span>
            <Status value={incident.status} />
          </div>
          <h1>{incident.title}</h1>
        </div>
        <div className="actions">
          {canAcknowledge && (
            <button type="button" className="button primary" onClick={acknowledge}>
              Acknowledge
            </button>
          )}
          <button type="button" className="button" onClick={() => setEditing(true)}>
            Edit
          </button>
          {isAdmin && (
            <button type="button" className="button danger" onClick={remove}>
              Delete
            </button>
          )}
        </div>
      </header>

      <Stages status={incident.status} />

      <div className="detail-grid">
        <div>
          <section className="panel">
            <h2>What happened</h2>
            <p className="prose">{incident.description}</p>
            {incident.status === 'resolved' && (
              <div className="postmortem">
                <h3>Root cause</h3>
                <p className="prose">{incident.rootCause}</p>
                <h3>Fix</h3>
                <p className="prose">{incident.resolution}</p>
              </div>
            )}
          </section>

          <section>
            <h2>Timeline</h2>
            <NoteForm incident={incident} onSaved={saved} />
            <ol className="timeline">
              {[...incident.timeline].reverse().map((entry) => (
                <li key={entry._id} className={entry.type}>
                  <p className="prose">{entry.message}</p>
                  <small>
                    {entry.author?.name ?? 'Former user'}, {formatDateTime(entry.at)}
                  </small>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside>
          <dl className="panel facts">
            <div>
              <dt>Service</dt>
              <dd>{incident.service?.name}</dd>
            </div>
            <div>
              <dt>Owner team</dt>
              <dd>{incident.service?.ownerTeam}</dd>
            </div>
            <div>
              <dt>Assignee</dt>
              <dd>{incident.assignee?.name ?? 'Unassigned'}</dd>
            </div>
            <div>
              <dt>Declared by</dt>
              <dd>{incident.createdBy?.name ?? 'Former user'}</dd>
            </div>
            <div>
              <dt>Started</dt>
              <dd>{formatDateTime(incident.startedAt)}</dd>
            </div>
            <div>
              <dt>{incident.resolvedAt ? 'Time to resolve' : 'Open for'}</dt>
              <dd>
                <Elapsed from={incident.startedAt} to={incident.resolvedAt} />
              </dd>
            </div>
          </dl>
          {/* The key resets the form whenever the status changes. */}
          <StatusForm key={incident.status} incident={incident} onSaved={saved} />
        </aside>
      </div>

      {editing && (
        <Modal title="Edit incident" onClose={() => setEditing(false)}>
          <IncidentForm
            incident={incident}
            onCancel={() => setEditing(false)}
            onSaved={(updated) => {
              setEditing(false);
              saved(updated, 'Changes saved');
            }}
          />
        </Modal>
      )}
    </>
  );
}
