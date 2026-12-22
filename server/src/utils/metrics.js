/**
 * Pure functions for dashboard numbers. They take plain objects and a "now"
 * value, so they can be tested without a database.
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const SEVERITY_RANK = { SEV1: 3, SEV2: 2, SEV3: 1 };

export function averageMinutes(incidents, endField) {
  const durations = incidents
    .filter((incident) => incident[endField])
    .map((incident) => (incident[endField] - incident.startedAt) / 60000);

  if (durations.length === 0) return null;
  return Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length);
}

/**
 * One entry per UTC day, oldest first. Each entry holds the worst severity
 * that was active on that day, or null if the day was clean.
 */
export function dailyHealth(incidents, now = new Date(), days = 30) {
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  return Array.from({ length: days }, (_, index) => {
    const dayStart = todayStart - (days - 1 - index) * DAY_MS;
    const dayEnd = dayStart + DAY_MS;

    const active = incidents.filter((incident) => {
      const start = incident.startedAt.getTime();
      const end = (incident.resolvedAt ?? now).getTime();
      return start < dayEnd && end >= dayStart;
    });

    const worst = active.reduce(
      (current, incident) =>
        SEVERITY_RANK[incident.severity] > (SEVERITY_RANK[current] ?? 0)
          ? incident.severity
          : current,
      null,
    );

    return {
      date: new Date(dayStart).toISOString().slice(0, 10),
      severity: worst,
      count: active.length,
    };
  });
}

/** Percentage of the window with no SEV1 or SEV2 incident open. */
export function uptimePercent(incidents, now = new Date(), days = 30) {
  const windowStart = now.getTime() - days * DAY_MS;

  const intervals = incidents
    .filter((incident) => incident.severity !== 'SEV3')
    .map((incident) => [
      Math.max(incident.startedAt.getTime(), windowStart),
      Math.min((incident.resolvedAt ?? now).getTime(), now.getTime()),
    ])
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0]);

  // Merge overlapping outages so the same minute is not counted twice.
  let downtime = 0;
  let coveredUntil = windowStart;
  for (const [start, end] of intervals) {
    if (end <= coveredUntil) continue;
    downtime += end - Math.max(start, coveredUntil);
    coveredUntil = end;
  }

  return Number((100 - (downtime / (days * DAY_MS)) * 100).toFixed(2));
}
