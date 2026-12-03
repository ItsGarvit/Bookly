import { Router } from 'express';
import { z } from 'zod';
import Booking from '../models/Booking.js';
import Service from '../models/Service.js';
import User from '../models/User.js';
import { CANCEL_LEAD_MIN, MAX_ADVANCE_DAYS } from '../config.js';
import { HttpError } from '../lib/errors.js';
import { placeBooking } from '../lib/bookings.js';
import { releaseInterval } from '../lib/locks.js';
import { OBJECT_ID_RE, isObjectId } from '../lib/ids.js';
import { computeSlots } from '../lib/slots.js';
import { addDays, isPast, isValidDate, localDateString, minutesUntil, toHHMM } from '../lib/time.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

const createSchema = z.object({
  serviceId: z.string().regex(OBJECT_ID_RE, 'Invalid service id'),
  date: z.string().refine(isValidDate, 'Date must be YYYY-MM-DD'),
  startMin: z.number().int().min(0).max(1439),
  note: z.string().trim().max(300).optional().default(''),
});

export const toDto = (r, { admin = false } = {}) => ({
  id: String(r._id),
  date: r.date,
  startMin: r.startMin,
  start: toHHMM(r.startMin),
  end: toHHMM(r.endMin),
  status: r.status,
  note: r.note,
  price: r.priceCents / 100,
  service: { id: String(r.service._id), name: r.service.name },
  ...(admin ? { customer: { id: String(r.user._id), name: r.user.name, email: r.user.email } } : {}),
});

async function createBooking(userId, input) {
  const service = await Service.findOne({ _id: input.serviceId, active: true }).lean();
  if (!service) throw new HttpError(404, 'Service not found');

  const today = localDateString();
  if (input.date < today || isPast(input.date, input.startMin)) throw new HttpError(400, 'Cannot book a time in the past');
  if (input.date > addDays(today, MAX_ADVANCE_DAYS)) {
    throw new HttpError(400, `Bookings can be made up to ${MAX_ADVANCE_DAYS} days ahead`);
  }

  // Quick, friendly validation against the current slot list ...
  const slot = (await computeSlots(input.date, service.durationMin)).find((s) => s.startMin === input.startMin);
  if (!slot) throw new HttpError(400, 'That time is outside opening hours');
  if (!slot.available) throw new HttpError(409, 'That time slot is no longer available');

  // ... and the real guarantee: one atomic reservation (see lib/locks.js). If two requests pass the
  // check above at the same moment, only one reservation succeeds and the other gets a 409.
  const created = await placeBooking({ userId, service, date: input.date, startMin: input.startMin, note: input.note });
  return Booking.findById(created._id).populate('service', 'name').lean();
}

router.post('/', async (req, res) => {
  const input = createSchema.parse(req.body);
  res.status(201).json(toDto(await createBooking(req.user.id, input)));
});

router.get('/mine', async (req, res) => {
  const rows = await Booking.find({ user: req.user.id })
    .sort({ date: -1, startMin: -1 }).populate('service', 'name').lean();
  res.json(rows.map((r) => toDto(r)));
});

router.get('/admin', requireAdmin, async (req, res) => {
  const date = z.string().refine(isValidDate, 'Date must be YYYY-MM-DD').parse(req.query.date);
  const rows = await Booking.find({ date, status: 'confirmed' })
    .sort({ startMin: 1 }).populate('service', 'name').populate('user', 'name email').lean();
  res.json(rows.map((r) => toDto(r, { admin: true })));
});

router.delete('/:id', async (req, res) => {
  const booking = isObjectId(req.params.id) ? await Booking.findById(req.params.id).lean() : null;
  const isAdmin = (await User.findById(req.user.id).select('role').lean())?.role === 'admin';
  // NOTE: someone else's booking gets 403 while a missing one gets 404 (same behaviour as the SQLite version)
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (String(booking.user) !== req.user.id && !isAdmin) {
    return res.status(403).json({ error: 'You can only cancel your own bookings' });
  }
  if (booking.status === 'cancelled') return res.status(409).json({ error: 'Booking is already cancelled' });
  const mins = minutesUntil(booking.date, booking.startMin);
  if (mins <= 0) return res.status(400).json({ error: 'Past bookings cannot be cancelled' });
  if (!isAdmin && mins < CANCEL_LEAD_MIN) {
    return res.status(400).json({ error: `Bookings can only be cancelled at least ${CANCEL_LEAD_MIN / 60} hours in advance` });
  }
  // Only flip confirmed -> cancelled once, then free the reserved time
  const result = await Booking.updateOne({ _id: booking._id, status: 'confirmed' }, { status: 'cancelled' });
  if (!result.modifiedCount) return res.status(409).json({ error: 'Booking is already cancelled' });
  await releaseInterval(booking.date, booking._id);
  res.json({ ok: true });
});

export default router;
