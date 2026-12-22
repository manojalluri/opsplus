import { Link } from 'react-router-dom';
import { formatDateTime, incidentCode } from '../utils/format.js';
import { Severity, Status } from './Badges.jsx';
import { Elapsed } from './Elapsed.jsx';

export function IncidentRow({ incident }) {
  return (
    <li>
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
  );
}
