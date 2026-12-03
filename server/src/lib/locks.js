import DayLock from '../models/DayLock.js';

/**
 * Atomically reserve [start, end) on `date`. Returns true if reserved, false if it overlaps
 * an existing reservation.
 *
 * The filter only matches the day's document when NO stored interval overlaps the new one
 * (two intervals overlap iff startA < endB && endA > startB). With upsert:
 *   - day document exists and nothing overlaps  -> $push adds the interval (atomic)
 *   - day document exists and something overlaps -> filter does not match, so MongoDB tries to
 *     insert a new document for that date, which the unique index on `date` rejects (E11000)
 *   - no document yet for that date               -> it is created with the interval
 * An E11000 can also happen when two requests race to create the first document of the day, so
 * we retry once: on the second try the document exists, and a repeat E11000 is a real conflict.
 */
export async function reserveInterval(date, bookingId, start, end) {
  const filter = { date, intervals: { $not: { $elemMatch: { start: { $lt: end }, end: { $gt: start } } } } };
  const update = { $push: { intervals: { booking: bookingId, start, end } } };
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await DayLock.collection.updateOne(filter, update, { upsert: true });
      return true;
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }
  return false;
}

export async function releaseInterval(date, bookingId) {
  await DayLock.collection.updateOne({ date }, { $pull: { intervals: { booking: bookingId } } });
}
