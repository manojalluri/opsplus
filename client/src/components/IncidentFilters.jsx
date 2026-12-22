import { SEVERITY_LABELS, STATUS_LABELS } from '../utils/format.js';

export function IncidentFilters({
  search,
  setSearch,
  status,
  onStatusChange,
  severity,
  onSeverityChange,
  service,
  onServiceChange,
  services,
}) {
  return (
    <div className="filters">
      <input
        type="search"
        aria-label="Search by title or number"
        placeholder="Search title or INC number"
        value={search}
        maxLength={100}
        onChange={(e) => setSearch(e.target.value)}
      />
      <select aria-label="Status" value={status} onChange={(e) => onStatusChange(e.target.value)}>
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
        value={severity}
        onChange={(e) => onSeverityChange(e.target.value)}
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
        value={service}
        onChange={(e) => onServiceChange(e.target.value)}
      >
        <option value="">Any service</option>
        {services?.services?.map((s) => (
          <option key={s._id} value={s._id}>
            {s.name}
          </option>
        ))}
      </select>
    </div>
  );
}
