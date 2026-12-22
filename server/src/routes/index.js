import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as auth from '../controllers/auth.js';
import { getDashboard } from '../controllers/dashboard.js';
import * as incidents from '../controllers/incidents.js';
import * as services from '../controllers/services.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as s from '../validators/schemas.js';

export const router = Router();

// Slows down password guessing.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Try again in a few minutes' },
  skip: () => process.env.NODE_ENV === 'test',
});

router.get('/health', (_req, res) => res.json({ status: 'ok' }));
router.post('/auth/register', authLimiter, validate(s.registerSchema), auth.register);
router.post('/auth/login', authLimiter, validate(s.loginSchema), auth.login);

// Everything below needs a signed-in user.
router.use(requireAuth);

router.get('/auth/me', auth.me);
router.get('/users', auth.listUsers);
router.patch(
  '/users/:id/role',
  requireRole('admin'),
  validate(s.updateUserRoleSchema),
  auth.updateUserRole,
);
router.get('/dashboard', getDashboard);

router.get('/services', services.listServices);
router.post('/services', requireRole('admin'), validate(s.serviceSchema), services.createService);
router.put(
  '/services/:id',
  requireRole('admin'),
  validate(s.serviceSchema),
  services.updateService,
);
router.delete('/services/:id', requireRole('admin'), services.deleteService);

router.get('/incidents', validate(s.listIncidentsSchema, 'query'), incidents.listIncidents);
router.get(
  '/incidents/export',
  validate(s.listIncidentsSchema, 'query'),
  incidents.exportIncidents,
);
router.post('/incidents', validate(s.createIncidentSchema), incidents.createIncident);
router.get('/incidents/:id', incidents.getIncident);
router.patch('/incidents/:id', validate(s.updateIncidentSchema), incidents.updateIncident);
router.post('/incidents/:id/acknowledge', incidents.acknowledgeIncident);
router.post('/incidents/:id/status', validate(s.statusSchema), incidents.changeStatus);
router.post('/incidents/:id/notes', validate(s.noteSchema), incidents.addNote);
router.delete('/incidents/:id', requireRole('admin'), incidents.deleteIncident);
