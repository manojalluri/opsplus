import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    ownerTeam: { type: String, required: true, trim: true, maxlength: 60 },
  },
  { timestamps: true },
);

export const Service = mongoose.model('Service', serviceSchema);
