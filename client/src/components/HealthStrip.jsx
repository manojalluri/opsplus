const describe = ({ date, severity, count }) =>
  severity
    ? `${date}: ${count} ${count === 1 ? 'incident' : 'incidents'}, worst ${severity}`
    : `${date}: no incidents`;

/** 30 bars, one per day, coloured by the worst incident on that day. */
export function HealthStrip({ days, label }) {
  const affected = days.filter((day) => day.severity).length;
  return (
    <div
      className="strip"
      role="img"
      aria-label={`${label}: incidents on ${affected} of the last ${days.length} days`}
    >
      {days.map((day) => (
        <span
          key={day.date}
          className={day.severity?.toLowerCase() ?? 'ok'}
          title={describe(day)}
        />
      ))}
    </div>
  );
}
