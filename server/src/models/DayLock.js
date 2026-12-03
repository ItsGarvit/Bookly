import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * One document per calendar date that holds every reserved time interval for that day.
 * Booking = one atomic update on this single document ("add my interval only if it overlaps
 * no existing interval"). MongoDB guarantees single-document updates are atomic, so this
 * prevents double-booking without multi-document transactions (which need a replica set).
 */
const interval = new Schema(
  { booking: { type: Schema.Types.ObjectId, required: true }, start: Number, end: Number },
  { _id: false },
);

const schema = new Schema({
  date: { type: String, required: true, unique: true },
  intervals: [interval],
});

export default mongoose.model('DayLock', schema);
