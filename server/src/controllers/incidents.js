import { nextSequence } from '../models/Counter.js';
import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/httpError.js';
import { canTransition } from '../utils/workflow.js';

const POPULATE = [
  { path: 'service', select: 'name ownerTeam' },
  { path: 'assignee', select: 'name' },
  { path: 'createdBy', select: 'name' },
  { path: 'timeline.author', select: 'name' },
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildIncidentFilter({ status, severity, service, search }) {
  const filter = {};
  if (status === 'open') filter.status = { $ne: 'resolved' };
  else if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (service) filter.service = service;
  if (search) {
    const number = /^(?:inc-?)?(\d+)$/i.exec(search);
    filter.$or = [{ title: new RegExp(escapeRegex(search), 'i') }];
    if (number) filter.$or.push({ number: Number(number[1]) });
  }
  return filter;
}

function csvCell(value) {
  let text = value instanceof Date ? value.toISOString() : String(value ?? '');
  // Prefix formula triggers so spreadsheet apps treat values as plain text.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function findIncident(id) {
  const incident = await Incident.findById(id);
  if (!incident) throw new HttpError(404, 'Incident not found');
  return incident;
}

async function assertUserExists(id) {
  if (id && !(await User.exists({ _id: id }))) throw new HttpError(400, 'Assignee not found');
}

async function send(res, incident, status = 200) {
  await incident.populate(POPULATE);
  res.status(status).json({ incident });
}

export async function listIncidents(req, res) {
  const { page, limit } = req.valid;
  const filter = buildIncidentFilter(req.valid);

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .select('-timeline')
      .sort({ startedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(POPULATE.slice(0, 2)),
    Incident.countDocuments(filter),
  ]);

  res.json({ incidents, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
}

export async function exportIncidents(req, res) {
  const filter = buildIncidentFilter(req.valid);
  const incidents = await Incident.find(filter)
    .select('-timeline')
    .sort({ startedAt: -1 })
    .populate(POPULATE.slice(0, 2))
    .lean();

  const header = [
    'Number',
    'Title',
    'Service',
    'Severity',
    'Status',
    'Assignee',
    'Started At',
    'Acknowledged At',
    'Resolved At',
  ];
  const rows = incidents.map((incident) => [
    `INC-${String(incident.number).padStart(3, '0')}`,
    incident.title,
    incident.service?.name ?? '',
    incident.severity,
    incident.status,
    incident.assignee?.name ?? '',
    incident.startedAt ?? '',
    incident.acknowledgedAt ?? '',
    incident.resolvedAt ?? '',
  ]);

  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="incidents.csv"');
  res.send(csv);
}

export async function getIncident(req, res) {
  await send(res, await findIncident(req.params.id));
}

export async function createIncident(req, res) {
  const data = req.valid;
  if (!(await Service.exists({ _id: data.service }))) throw new HttpError(400, 'Service not found');
  await assertUserExists(data.assignee);

  const incident = await Incident.create({
    ...data,
    number: await nextSequence('incident'),
    createdBy: req.user._id,
    timeline: [
      { type: 'created', message: `Incident declared as ${data.severity}`, author: req.user._id },
    ],
  });

  await send(res, incident, 201);
}

export async function updateIncident(req, res) {
  const incident = await findIncident(req.params.id);
  const changes = req.valid;
  await assertUserExists(changes.assignee);

  const notes = [];
  if (changes.severity && changes.severity !== incident.severity) {
    notes.push(`Severity changed from ${incident.severity} to ${changes.severity}`);
  }
  if (changes.assignee !== undefined && String(changes.assignee) !== String(incident.assignee)) {
    const assignee = changes.assignee && (await User.findById(changes.assignee));
    notes.push(assignee ? `Assigned to ${assignee.name}` : 'Assignee removed');
  }
  if (
    (changes.title && changes.title !== incident.title) ||
    (changes.description && changes.description !== incident.description)
  ) {
    notes.push('Details edited');
  }

  incident.set(changes);
  notes.forEach((message) =>
    incident.timeline.push({ type: 'update', message, author: req.user._id }),
  );
  await incident.save();
  await send(res, incident);
}

/** "I've seen this and I'm on it." Used to measure response time. */
export async function acknowledgeIncident(req, res) {
  const incident = await findIncident(req.params.id);
  if (incident.acknowledgedAt) throw new HttpError(409, 'This incident is already acknowledged');
  if (incident.status === 'resolved') throw new HttpError(409, 'This incident is already resolved');

  incident.acknowledgedAt = new Date();
  incident.assignee ??= req.user._id;
  incident.timeline.push({ type: 'update', message: 'Acknowledged', author: req.user._id });
  await incident.save();
  await send(res, incident);
}

export async function changeStatus(req, res) {
  const incident = await findIncident(req.params.id);
  const { status, message, rootCause, resolution } = req.valid;
  const from = incident.status;

  if (!canTransition(from, status)) {
    throw new HttpError(409, `An incident cannot move from ${from} to ${status}`);
  }

  if (status === 'resolved') {
    if (!rootCause || !resolution) {
      throw new HttpError(400, 'Add the root cause and the fix before resolving');
    }
    incident.rootCause = rootCause;
    incident.resolution = resolution;
    incident.resolvedAt = new Date();
    incident.acknowledgedAt ??= incident.resolvedAt;
  } else if (from === 'resolved') {
    incident.resolvedAt = null;
  }

  incident.status = status;
  const summary = `Status changed from ${from} to ${status}`;
  incident.timeline.push({
    type: 'status',
    message: message ? `${summary}. ${message}`.slice(0, 1000) : summary,
    author: req.user._id,
  });

  await incident.save();
  await send(res, incident);
}

export async function addNote(req, res) {
  const incident = await findIncident(req.params.id);
  incident.timeline.push({ type: 'note', message: req.valid.message, author: req.user._id });
  await incident.save();
  await send(res, incident, 201);
}

export async function deleteIncident(req, res) {
  const incident = await findIncident(req.params.id);
  await incident.deleteOne();
  res.status(204).end();
}
