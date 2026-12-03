import mongoose from 'mongoose';

const { Schema } = mongoose;

// A single document holding all 7 weekdays, so "save opening hours" is one atomic write.
const day = new Schema(
  { weekday: { type: Number, min: 0, max: 6 }, openMin: Number, closeMin: Number }, // null = closed
  { _id: false },
);

const schema = new Schema({
  key: { type: String, default: 'main', unique: true },
  days: [day],
});

export default mongoose.model('BusinessHours', schema);
