import { Router } from 'express';
import Booking from '../models/Booking.js';
import { addDays, localDateString } from '../lib/time.js';

const router = Router();

router.get('/stats', async (_req, res) => {
  const today = localDateString();
  const next30 = addDays(today, 30);

  const upcoming = await Booking.countDocuments({ status: 'confirmed', date: { $gte: today } });
  const [rev] = await Booking.aggregate([
    { $match: { status: 'confirmed', date: { $gte: today, $lte: next30 } } },
    { $group: { _id: null, total: { $sum: '$priceCents' } } },
  ]);
  const total = await Booking.countDocuments();
  const cancelled = await Booking.countDocuments({ status: 'cancelled' });
  const byService = await Booking.aggregate([
    { $match: { status: 'confirmed' } },
    { $group: { _id: '$service', bookings: { $sum: 1 } } },
    { $sort: { bookings: -1 } },
    { $limit: 6 },
    { $lookup: { from: 'services', localField: '_id', foreignField: '_id', as: 'svc' } },
    { $project: { _id: 0, bookings: 1, name: { $arrayElemAt: ['$svc.name', 0] } } },
  ]);

  res.json({
    upcoming,
    revenueNext30Days: (rev?.total ?? 0) / 100,
    cancellationRate: total ? Math.round((cancelled / total) * 100) : 0,
    byService,
  });
});

export default router;
