import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Severity, Status } from '../components/Badges.jsx';
import { Elapsed } from '../components/Elapsed.jsx';
import { IncidentForm } from '../components/IncidentForm.jsx';
import { Modal } from '../components/Modal.jsx';
import { Empty, ErrorState, Loading } from '../components/States.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatDateTime, incidentCode, SEVERITY_LABELS, STATUS_LABELS } from '../utils/format.js';

export default function Incidents() {
  // Filters live in the URL, so a filtered view can be bookmarked or shared.
  const [params, setParams] = useSearchParams();
  const urlSearch = params.get('search') ?? '';
  const [search, setSearch] = useState(urlSearch);
  const [lastUrlSearch, setLastUrlSearch] = useState(urlSearch);
  const [declaring, setDeclaring] = useState(false);
  const navigate = useNavigate();

  // Keep the box in step when the URL changes, e.g. with the back button.
  if (urlSearch !== lastUrlSearch) {
    setLastUrlSearch(urlSearch);
    if (search.trim() !== urlSearch) setSearch(urlSearch);
  }

  const services = useApi('/services');
  const { data, error, loading, reload } = useApi(`/incidents?${params}`);

  const update = useCallback(
    (key, value) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set(key, value);
          else next.delete(key);
          if (key !== 'page') next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Wait until typing pauses before searching.
  useEffect(() => {
    if (search.trim() === urlSearch) return undefined;
    const id = setTimeout(() => update('search', search.trim()), 300);
    return () => clearTimeout(id);
  }, [search, urlSearch, update]);

  const filtered = ['search', 'status', 'severity', 'service'].some((key) => params.has(key));

  return (
    <>
      <header className="page-head">
        <h1>Incidents</h1>
        <button type="button" className="button primary" onClick={() => setDeclaring(true)}>
          Declare incident
        </button>
      </header>

      <div className="filters">
        <input
          type="search"
          aria-label="Search by title or number"
          placeholder="Search title or INC number"
          value={search}
          maxLength={100}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Status"
          value={params.get('status') ?? ''}
          onChange={(e) => update('status', e.target.value)}
        >
          <option value="">Any status</option>
          <option value="open">All open</option>
          {Object.entries(STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select
          aria-label="Severity"
          value={params.get('severity') ?? ''}
          onChange={(e) => update('severity', e.target.value)}
        >
          <option value="">Any severity</option>
          {Object.entries(SEVERITY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {v}, {l.toLowerCase()}
            </option>
          ))}
        </select>
        <select
          aria-label="Service"
          value={params.get('service') ?? ''}
          onChange={(e) => update('service', e.target.value)}
        >
          <option value="">Any service</option>
          {services.data?.services.map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}
      {!data && loading && <Loading label="Loading incidents" />}

      {data && data.incidents.length === 0 && (
        <div className="panel">
          <Empty title={filtered ? 'No incidents match these filters' : 'No incidents yet'}>
            {filtered ? (
              <button
                type="button"
                className="button"
                onClick={() => {
                  setSearch('');
                  setParams({});
                }}
              >
                Clear filters
              </button>
            ) : (
              <p>Declare one when something breaks.</p>
            )}
          </Empty>
        </div>
      )}

      {data && data.incidents.length > 0 && (
        <>
          <ul className="list" aria-busy={loading}>
            {data.incidents.map((incident) => (
              <li key={incident._id}>
                <Link to={`/incidents/${incident._id}`} className="incident-row">
                  <Severity level={incident.severity} />
                  <div className="grow">
                    <strong>{incident.title}</strong>
                    <small>
                      {incidentCode(incident.number)}, {incident.service?.name},{' '}
                      {formatDateTime(incident.startedAt)}
                    </small>
                  </div>
                  <Status value={incident.status} />
                  <span className="duration">
                    <Elapsed from={incident.startedAt} to={incident.resolvedAt} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <nav className="pager" aria-label="Pages">
            <span>
              {data.total} {data.total === 1 ? 'incident' : 'incidents'}
            </span>
            <button
              type="button"
              className="button"
              disabled={data.page <= 1}
              onClick={() => update('page', String(data.page - 1))}
            >
              Previous
            </button>
            <span>
              Page {data.page} of {data.pages}
            </span>
            <button
              type="button"
              className="button"
              disabled={data.page >= data.pages}
              onClick={() => update('page', String(data.page + 1))}
            >
              Next
            </button>
          </nav>
        </>
      )}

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
