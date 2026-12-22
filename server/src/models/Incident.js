import mongoose from 'mongoose';
import { SEVERITIES, STATUSES } from '../utils/workflow.js';

const { ObjectId } = mongoose.Schema.Types;

// Timeline entries live inside the incident: they are always read together
// with it and never queried on their own.
const timelineSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['created', 'note', 'status', 'update'], required: true },
    message: { type: String, required: true, maxlength: 1000 },
    author: { type: ObjectId, ref: 'User', required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: true },
);

const incidentSchema = new mongoose.Schema(
  {
    number: { type: Number, required: true, unique: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    service: { type: ObjectId, ref: 'Service', required: true, index: true },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: STATUSES, default: 'investigating' },
    assignee: { type: ObjectId, ref: 'User', default: null },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    startedAt: { type: Date, default: Date.now, index: true },
    acknowledgedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    rootCause: { type: String, trim: true, maxlength: 2000, default: '' },
    resolution: { type: String, trim: true, maxlength: 2000, default: '' },
    timeline: [timelineSchema],
  },
  // Two people saving the same incident at once: the second save fails
  // instead of silently overwriting the first.
  { timestamps: true, optimisticConcurrency: true },
);

incidentSchema.index({ status: 1, startedAt: -1 });

export const Incident = mongoose.model('Incident', incidentSchema);
