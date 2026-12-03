import mongoose from 'mongoose';

const { Schema } = mongoose;

const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    service: { type: Schema.Types.ObjectId, ref: 'Service', required: true },
    date: { type: String, required: true },       // 'YYYY-MM-DD' (business-local)
    startMin: { type: Number, required: true },   // minutes from midnight
    endMin: { type: Number, required: true },     // stored, so later duration edits don't move old bookings
    priceCents: { type: Number, required: true }, // price snapshot at booking time
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
    note: { type: String, default: '' },
  },
  { timestamps: true },
);

schema.index({ date: 1, status: 1 });
schema.index({ user: 1, date: -1 });

export default mongoose.model('Booking', schema);
