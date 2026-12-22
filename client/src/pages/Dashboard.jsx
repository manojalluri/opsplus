import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Severity, Status } from '../components/Badges.jsx';
import { Elapsed } from '../components/Elapsed.jsx';
import { HealthStrip } from '../components/HealthStrip.jsx';
import { IncidentForm } from '../components/IncidentForm.jsx';
import { Modal } from '../components/Modal.jsx';
import { Empty, ErrorState, Loading } from '../components/States.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatMinutes, incidentCode } from '../utils/format.js';

function headline({ open, critical }) {
  if (open === 0) return { tone: 'ok', title: 'All services are running normally' };
  const title = `${open} ${open === 1 ? 'incident is' : 'incidents are'} open`;
  return { tone: critical > 0 ? 'sev1' : 'sev2', title };
}

function detail({ critical, unacknowledged, open }) {
  if (open === 0) return 'Nothing needs your attention right now.';
  const parts = [];
  if (critical) parts.push(`${critical} critical`);
  parts.push(unacknowledged ? `${unacknowledged} waiting to be acknowledged` : 'all acknowledged');
  return `${parts.join(', ')}.`;
}

export default function Dashboard() {
  const { data, error, loading, reload } = useApi('/dashboard');
  const [declaring, setDeclaring] = useState(false);
  const navigate = useNavigate();

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <Loading label="Loading overview" />;

  const { summary, openIncidents, services } = data;
  const banner = headline(summary);

  return (
    <>
      <header className={`banner ${banner.tone}`}>
        <div>
          <h1>{banner.title}</h1>
          <p>{detail(summary)}</p>
        </div>
        <button type="button" className="button primary" onClick={() => setDeclaring(true)}>
          Declare incident
        </button>
      </header>

      <dl className="metrics">
        <div>
          <dt>Average time to acknowledge</dt>
          <dd>{formatMinutes(summary.meanMinutesToAcknowledge)}</dd>
        </div>
        <div>
          <dt>Average time to resolve</dt>
          <dd>{formatMinutes(summary.meanMinutesToResolve)}</dd>
        </div>
        <div>
          <dt>Incidents in the last 30 days</dt>
          <dd>{summary.last30Days}</dd>
        </div>
      </dl>

      {openIncidents.length > 0 && (
        <section>
          <h2>Open now</h2>
          <ul className="list">
            {openIncidents.map((incident) => (
              <li key={incident._id}>
                <Link to={`/incidents/${incident._id}`} className="incident-row">
                  <Severity level={incident.severity} />
                  <div className="grow">
                    <strong>{incident.title}</strong>
                    <small>
                      {incidentCode(incident.number)}, {incident.service?.name},{' '}
                      {incident.assignee?.name ?? 'unassigned'}
                    </small>
                  </div>
                  <Status value={incident.status} />
                  <span className="duration">
                    <Elapsed from={incident.startedAt} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="section-head">
          <h2>Service health, last 30 days</h2>
          <ul className="legend">
            <li>
              <i className="ok" />
              Healthy
            </li>
            <li>
              <i className="sev3" />
              Minor
            </li>
            <li>
              <i className="sev2" />
              Major
            </li>
            <li>
              <i className="sev1" />
              Critical
            </li>
          </ul>
        </div>
        {services.length === 0 ? (
          <div className="panel">
            <Empty title="No services yet">
              <p>Add the systems your team looks after.</p>
              <Link to="/services" className="button">
                Go to services
              </Link>
            </Empty>
          </div>
        ) : (
          <ul className="list">
            {services.map((service) => (
              <li key={service._id} className="health-row">
                <div>
                  <strong>
                    <i className={`dot ${service.openSeverity?.toLowerCase() ?? 'ok'}`} />
                    {service.name}
                  </strong>
                  <small>{service.ownerTeam}</small>
                </div>
                <HealthStrip days={service.days} label={service.name} />
                <div className="uptime">
                  <strong>{service.uptime}%</strong>
                  <small>uptime</small>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="footnote">Uptime counts time with no critical or major incident open.</p>
      </section>

      {declaring && (
        <Modal title="Declare incident" onClose={() => setDeclaring(false)}>
          <IncidentForm
            onCancel={() => setDeclaring(false)}
            onSaved={(incident) => navigate(`/incidents/${incident._id}`)}
          />
        </Modal>
      )}
    </>
  );
}
