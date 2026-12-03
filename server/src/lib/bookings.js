import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import { HttpError } from './errors.js';
import { releaseInterval, reserveInterval } from './locks.js';

/**
 * Reserve the time atomically, then write the booking. If the booking insert fails, the
 * reservation is released so the slot does not stay blocked.
 */
export async function placeBooking({ userId, service, date, startMin, note = '' }) {
  const bookingId = new mongoose.Types.ObjectId();
  const endMin = startMin + service.durationMin;
  const reserved = await reserveInterval(date, bookingId, startMin, endMin);
  if (!reserved) throw new HttpError(409, 'That time slot is no longer available');
  try {
    return await Booking.create({
      _id: bookingId, user: userId, service: service._id, date, startMin, endMin,
      priceCents: service.priceCents, note,
    });
  } catch (err) {
    await releaseInterval(date, bookingId);
    throw err;
  }
}
