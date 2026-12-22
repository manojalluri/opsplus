import { z } from 'zod';
import { SEVERITIES, STATUSES } from '../utils/workflow.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const text = (label, min, max) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));

export const registerSchema = z.strictObject({
  name: text('Name', 2, 60),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters')
    .regex(/[A-Za-z]/, 'Password needs at least one letter')
    .regex(/\d/, 'Password needs at least one number'),
});

export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1, 'Password is required').max(72),
});

export const serviceSchema = z.strictObject({
  name: text('Name', 2, 60),
  ownerTeam: text('Owner team', 2, 60),
  description: z.string().trim().max(300).optional(),
});

export const createIncidentSchema = z.strictObject({
  title: text('Title', 5, 120),
  description: text('Description', 10, 2000),
  service: objectId,
  severity: z.enum(SEVERITIES),
  assignee: objectId.nullable().optional(),
  startedAt: z.coerce
    .date()
    .refine((date) => date.getTime() <= Date.now() + 60_000, 'Start time cannot be in the future')
    .optional(),
});

export const updateIncidentSchema = z
  .strictObject({
    title: text('Title', 5, 120),
    description: text('Description', 10, 2000),
    severity: z.enum(SEVERITIES),
    assignee: objectId.nullable(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Nothing to update');

export const statusSchema = z.strictObject({
  status: z.enum(STATUSES),
  message: z.string().trim().max(1000).optional(),
  rootCause: z.string().trim().max(2000).optional(),
  resolution: z.string().trim().max(2000).optional(),
});

export const noteSchema = z.strictObject({ message: text('Note', 1, 1000) });

export const updateUserRoleSchema = z.strictObject({
  role: z.enum(['admin', 'engineer']),
});

export const listIncidentsSchema = z.object({
  status: z.enum([...STATUSES, 'open']).optional(),
  severity: z.enum(SEVERITIES).optional(),
  service: objectId.optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
