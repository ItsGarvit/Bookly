import { Router } from 'express';
import { z } from 'zod';
import Service from '../models/Service.js';
import { computeSlots } from '../lib/slots.js';
import { HttpError } from '../lib/errors.js';
import { OBJECT_ID_RE } from '../lib/ids.js';
import { isValidDate } from '../lib/time.js';

const router = Router();

const query = z.object({
  serviceId: z.string().regex(OBJECT_ID_RE, 'Invalid service id'),
  date: z.string().refine(isValidDate, 'Date must be YYYY-MM-DD'),
});

router.get('/', async (req, res) => {
  const { serviceId, date } = query.parse(req.query);
  const service = await Service.findOne({ _id: serviceId, active: true }).lean();
  if (!service) throw new HttpError(404, 'Service not found');
  res.json({ date, slots: await computeSlots(date, service.durationMin) });
});

export default router;
