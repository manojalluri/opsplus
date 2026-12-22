import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { averageMinutes, dailyHealth, uptimePercent } from '../utils/metrics.js';

const WINDOW_DAYS = 30;

export async function getDashboard(_req, res) {
  const now = new Date();
  const windowStart = new Date(now.getTime() - WINDOW_DAYS * 24 * 60 * 60 * 1000);

  const [services, incidents] = await Promise.all([
    Service.find().sort({ name: 1 }).lean(),
    // Anything still open, or active at some point inside the window.
    Incident.find({ $or: [{ resolvedAt: null }, { resolvedAt: { $gte: windowStart } }] })
      .select('-timeline')
      .sort({ startedAt: -1 })
      .populate('service', 'name')
      .populate('assignee', 'name')
      .lean(),
  ]);

  const open = incidents.filter((incident) => incident.status !== 'resolved');
  const recent = incidents.filter((incident) => incident.startedAt >= windowStart);

  const serviceHealth = services.map((service) => {
    const own = incidents.filter((i) => String(i.service?._id) === String(service._id));
    const openOwn = own.filter((i) => i.status !== 'resolved');
    const worst = openOwn.map((i) => i.severity).sort()[0] ?? null; // SEV1 sorts first

    return {
      _id: service._id,
      name: service.name,
      ownerTeam: service.ownerTeam,
      openSeverity: worst,
      uptime: uptimePercent(own, now, WINDOW_DAYS),
      days: dailyHealth(own, now, WINDOW_DAYS),
    };
  });

  res.json({
    summary: {
      open: open.length,
      critical: open.filter((i) => i.severity === 'SEV1').length,
      unacknowledged: open.filter((i) => !i.acknowledgedAt).length,
      last30Days: recent.length,
      meanMinutesToAcknowledge: averageMinutes(recent, 'acknowledgedAt'),
      meanMinutesToResolve: averageMinutes(recent, 'resolvedAt'),
    },
    openIncidents: open,
    services: serviceHealth,
  });
}
