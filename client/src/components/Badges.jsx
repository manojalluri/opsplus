import { SEVERITY_LABELS, STATUS_LABELS } from '../utils/format.js';

export const Severity = ({ level }) => (
  <span className={`severity ${level.toLowerCase()}`} title={`${level}: ${SEVERITY_LABELS[level]}`}>
    {level}
  </span>
);

export const Status = ({ value }) => (
  <span className={`status ${value}`}>{STATUS_LABELS[value]}</span>
);
