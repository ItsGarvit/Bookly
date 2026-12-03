import { SLOT_STEP } from '../config.js';
import BusinessHours from '../models/BusinessHours.js';
import Booking from '../models/Booking.js';
import { isPast, toHHMM, weekdayOf } from './time.js';

export const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && aEnd > bStart;

export async function getHours(date) {
  const doc = await BusinessHours.findOne({ key: 'main' }).lean();
  const row = doc?.days.find((d) => d.weekday === weekdayOf(date));
  return row && row.openMin != null ? row : null;
}

/**
 * All candidate start times for a service on a date, each flagged available or not.
 * A slot is unavailable if it is in the past or overlaps a confirmed booking.
 * Back-to-back bookings (one ends exactly when the next starts) are allowed.
 * This list is for display and quick validation; the atomic guarantee is in locks.js.
 */
export async function computeSlots(date, durationMin) {
  const hours = await getHours(date);
  if (!hours) return [];
  const booked = await Booking.find({ date, status: 'confirmed' }).select('startMin endMin').lean();
  const slots = [];
  for (let start = hours.openMin; start + durationMin <= hours.closeMin; start += SLOT_STEP) {
    const end = start + durationMin;
    const free = !isPast(date, start) && !booked.some((b) => overlaps(start, end, b.startMin, b.endMin));
    slots.push({ startMin: start, start: toHHMM(start), end: toHHMM(end), available: free });
  }
  return slots;
}
