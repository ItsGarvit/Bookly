import bcrypt from 'bcryptjs';
import './config.js';
import { connectDb, disconnectDb } from './db.js';
import User from './models/User.js';
import Service from './models/Service.js';
import { placeBooking } from './lib/bookings.js';
import { addDays, localDateString, weekdayOf } from './lib/time.js';

async function main() {
  await connectDb();
  if (await User.exists({ email: 'admin@bookly.dev' })) {
    console.log('Already seeded.');
    return;
  }

  await User.create({ name: 'Admin', email: 'admin@bookly.dev', passwordHash: bcrypt.hashSync('admin1234', 10), role: 'admin' });
  const demo = await User.create({ name: 'Demo Customer', email: 'demo@bookly.dev', passwordHash: bcrypt.hashSync('demo1234', 10), role: 'customer' });

  const [haircut] = await Service.create([
    { name: 'Haircut', description: 'Wash, cut and style', durationMin: 45, priceCents: 45000 },
    { name: 'Beard Trim', description: 'Shape up and hot towel finish', durationMin: 30, priceCents: 25000 },
    { name: 'Full Grooming Package', description: 'Haircut, beard trim and facial', durationMin: 90, priceCents: 90000 },
    { name: 'Consultation', description: 'Quick chat about a new look', durationMin: 15, priceCents: 0 },
  ]);

  // A few demo bookings on the next open days (reserved through the same atomic path as real bookings)
  let d = addDays(localDateString(), 1), placed = 0;
  while (placed < 3) {
    const wd = weekdayOf(d);
    if (wd >= 1 && wd <= 5) {
      await placeBooking({ userId: demo._id, service: haircut.toObject(), date: d, startMin: 600 + placed * 60 });
      placed++;
    }
    d = addDays(d, 1);
  }
  console.log('Seeded. Admin: admin@bookly.dev / admin1234  |  Customer: demo@bookly.dev / demo1234');
}

try {
  await main();
} finally {
  await disconnectDb();
}
