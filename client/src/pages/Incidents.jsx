import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { token } from '../api/client.js';
import { IncidentFilters } from '../components/IncidentFilters.jsx';
import { IncidentForm } from '../components/IncidentForm.jsx';
import { IncidentRow } from '../components/IncidentRow.jsx';
import { Modal } from '../components/Modal.jsx';
import { Pager } from '../components/Pager.jsx';
import { Empty, ErrorState, Loading } from '../components/States.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApi } from '../hooks/useApi.js';

export default function Incidents() {
  // Filters live in the URL, so a filtered view can be bookmarked or shared.
  const [params, setParams] = useSearchParams();
  const urlSearch = params.get('search') ?? '';
  const [search, setSearch] = useState(urlSearch);
  const [lastUrlSearch, setLastUrlSearch] = useState(urlSearch);
  const [declaring, setDeclaring] = useState(false);
  const [exporting, setExporting] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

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

  async function exportCsv() {
    setExporting(true);
    try {
      const headers = token.get() ? { Authorization: `Bearer ${token.get()}` } : {};
      const response = await fetch(`/api/incidents/export?${params}`, { headers });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'Could not export incidents');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'incidents.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast('CSV exported');
    } catch (failure) {
      toast(failure.message, 'error');
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <header className="page-head">
        <h1>Incidents</h1>
        <div className="actions">
          <button type="button" className="button" onClick={exportCsv} disabled={exporting}>
            {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
          <button type="button" className="button primary" onClick={() => setDeclaring(true)}>
            Declare incident
          </button>
        </div>
      </header>

      <IncidentFilters
        search={search}
        setSearch={setSearch}
        status={params.get('status') ?? ''}
        onStatusChange={(value) => update('status', value)}
        severity={params.get('severity') ?? ''}
        onSeverityChange={(value) => update('severity', value)}
        service={params.get('service') ?? ''}
        onServiceChange={(value) => update('service', value)}
        services={services.data}
      />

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
              <IncidentRow key={incident._id} incident={incident} />
            ))}
          </ul>
          <Pager data={data} update={update} />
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
