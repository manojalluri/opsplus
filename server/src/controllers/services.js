import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { HttpError } from '../utils/httpError.js';

export async function listServices(_req, res) {
  const services = await Service.find().sort({ name: 1 });
  res.json({ services });
}

export async function createService(req, res) {
  const service = await Service.create(req.valid);
  res.status(201).json({ service });
}

export async function updateService(req, res) {
  const service = await Service.findByIdAndUpdate(req.params.id, req.valid, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!service) throw new HttpError(404, 'Service not found');
  res.json({ service });
}

export async function deleteService(req, res) {
  // Keep history intact: a service with incidents cannot be removed.
  if (await Incident.exists({ service: req.params.id })) {
    throw new HttpError(409, 'This service has incidents, so it cannot be deleted');
  }
  const service = await Service.findByIdAndDelete(req.params.id);
  if (!service) throw new HttpError(404, 'Service not found');
  res.status(204).end();
}
