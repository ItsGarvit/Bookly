import { Router } from 'express';
import { z } from 'zod';
import BusinessHours from '../models/BusinessHours.js';
import { requireAdmin } from '../middleware/auth.js';
import { fromHHMM, toHHMM } from '../lib/time.js';

const router = Router();
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const schema = z.array(z.object({
  weekday: z.number().int().min(0).max(6),
  open: hhmm.nullable(),
  close: hhmm.nullable(),
})).length(7).superRefine((rows, ctx) => {
  rows.forEach((r, i) => {
    if ((r.open === null) !== (r.close === null)) {
      ctx.addIssue({ code: 'custom', path: [i], message: 'Set both open and close, or neither' });
    } else if (r.open && fromHHMM(r.close) <= fromHHMM(r.open)) {
      ctx.addIssue({ code: 'custom', path: [i], message: 'Closing time must be after opening time' });
    }
  });
});

const read = async () => {
  const doc = await BusinessHours.findOne({ key: 'main' }).lean();
  return [...(doc?.days ?? [])]
    .sort((a, b) => a.weekday - b.weekday)
    .map((r) => ({
      weekday: r.weekday,
      open: r.openMin == null ? null : toHHMM(r.openMin),
      close: r.closeMin == null ? null : toHHMM(r.closeMin),
    }));
};

router.get('/', async (_req, res) => res.json(await read()));

router.put('/', requireAdmin, async (req, res) => {
  const rows = schema.parse(req.body);
  const days = rows.map((r) => ({
    weekday: r.weekday,
    openMin: r.open ? fromHHMM(r.open) : null,
    closeMin: r.close ? fromHHMM(r.close) : null,
  }));
  // One document, one write: either all 7 days save or none do.
  await BusinessHours.updateOne({ key: 'main' }, { $set: { days } }, { upsert: true });
  res.json(await read());
});

export default router;
