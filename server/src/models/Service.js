import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    durationMin: { type: Number, required: true, min: 1 },
    priceCents: { type: Number, required: true, min: 0 },
    active: { type: Boolean, default: true }, // soft-hide instead of deleting
  },
  { timestamps: true },
);

export default mongoose.model('Service', schema);
