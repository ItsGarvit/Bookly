import mongoose from 'mongoose';
import { MONGODB_URI } from './config.js';
import User from './models/User.js';
import Service from './models/Service.js';
import Booking from './models/Booking.js';
import DayLock from './models/DayLock.js';
import BusinessHours from './models/BusinessHours.js';

const models = [User, Service, Booking, DayLock, BusinessHours];

// Default hours: Mon-Fri 09:00-17:00, weekends closed (admins can change these)
const defaultDays = () =>
  Array.from({ length: 7 }, (_, d) => {
    const open = d >= 1 && d <= 5;
    return { weekday: d, openMin: open ? 540 : null, closeMin: open ? 1020 : null };
  });

export async function connectDb(uri = MONGODB_URI) {
  await mongoose.connect(uri);
  // Build indexes before serving traffic: the unique index on DayLock.date is part of the booking safety net.
  await Promise.all(models.map((m) => m.init()));
  try {
    await BusinessHours.updateOne({ key: 'main' }, { $setOnInsert: { days: defaultDays() } }, { upsert: true });
  } catch (err) {
    if (err?.code !== 11000) throw err; // another process created it first
  }
  return mongoose.connection;
}

export const disconnectDb = () => mongoose.disconnect();
