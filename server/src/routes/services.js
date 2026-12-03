import { Router } from 'express';
import { z } from 'zod';
import Service from '../models/Service.js';
import { requireAdmin } from '../middleware/auth.js';
import { isObjectId } from '../lib/ids.js';

const router = Router();

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).default(''),
  durationMin: z.number().int().min(15).max(480).refine((n) => n % 15 === 0, 'Duration must be a multiple of 15'),
  price: z.number().min(0).max(1_000_000),
  active: z.boolean().default(true),
});

const toDto = (r) => ({
  id: String(r._id), name: r.name, description: r.description,
  durationMin: r.durationMin, price: r.priceCents / 100, active: Boolean(r.active),
});

router.get('/', async (req, res) => {
  // Customers only see active services; admins can request everything with ?all=1
  const rows = req.query.all === '1'
    ? await Service.find().sort({ active: -1, name: 1 }).lean()
    : await Service.find({ active: true }).sort({ name: 1 }).lean();
  res.json(rows.map(toDto));
});

router.post('/', requireAdmin, async (req, res) => {
  const s = schema.parse(req.body);
  const created = await Service.create({
    name: s.name, description: s.description, durationMin: s.durationMin,
    priceCents: Math.round(s.price * 100), active: s.active,
  });
  res.status(201).json(toDto(created.toObject()));
});

router.put('/:id', requireAdmin, async (req, res) => {
  const s = schema.parse(req.body);
  if (!isObjectId(req.params.id)) return res.status(404).json({ error: 'Service not found' });
  const updated = await Service.findByIdAndUpdate(
    req.params.id,
    { name: s.name, description: s.description, durationMin: s.durationMin, priceCents: Math.round(s.price * 100), active: s.active },
    { new: true },
  ).lean();
  if (!updated) return res.status(404).json({ error: 'Service not found' });
  res.json(toDto(updated));
});

export default router;
