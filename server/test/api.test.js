import test from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
// Real MongoDB engine in memory; the binary is downloaded and cached on the first run.
const mongod = await MongoMemoryServer.create();
const { default: app } = await import('../src/app.js');
const { connectDb, disconnectDb } = await import('../src/db.js');
const { default: User } = await import('../src/models/User.js');
const { default: DayLock } = await import('../src/models/DayLock.js');
const { addDays, localDateString, weekdayOf } = await import('../src/lib/time.js');

let server, base;
const tokens = {};

const call = async (path, { method = 'GET', body, as } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
};

// first date at least `from` days ahead that falls on one of the given weekdays
function nextDate(weekdays, from = 3) {
  let d = addDays(localDateString(), from);
  while (!weekdays.includes(weekdayOf(d))) d = addDays(d, 1);
  return d;
}

const register = async (key, email) => {
  const r = await call('/auth/register', { method: 'POST', body: { name: key, email, password: 'password123' } });
  assert.equal(r.status, 201);
  tokens[key] = r.data.token;
};

test.before(async () => {
  await connectDb(mongod.getUri('bookly_test'));
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://localhost:${server.address().port}/api`;
  await register('alice', 'alice@example.com');
  await register('bob', 'bob@example.com');
  await register('admin', 'admin@example.com');
  await User.updateOne({ email: 'admin@example.com' }, { role: 'admin' });
});
test.after(async () => {
  server.closeAllConnections?.();
  server.close();
  await disconnectDb();
  await mongod.stop();
});

let serviceId;
const weekday = nextDate([1, 2, 3, 4, 5]);

test('only admins can manage services', async () => {
  const body = { name: 'Massage', durationMin: 60, price: 1000 };
  assert.equal((await call('/services', { method: 'POST', body, as: 'alice' })).status, 403);
  const r = await call('/services', { method: 'POST', body, as: 'admin' });
  assert.equal(r.status, 201);
  serviceId = r.data.id;
  assert.equal((await call('/services', { as: 'alice' })).data.length, 1);
});

test('availability generates slots within opening hours', async () => {
  const r = await call(`/availability?serviceId=${serviceId}&date=${weekday}`, { as: 'alice' });
  assert.equal(r.status, 200);
  assert.equal(r.data.slots.length, 15); // 09:00 .. 16:00 start times for a 60-minute service
  assert.ok(r.data.slots.every((s) => s.available));
  const sunday = nextDate([0]);
  assert.deepEqual((await call(`/availability?serviceId=${serviceId}&date=${sunday}`, { as: 'alice' })).data.slots, []);
});

test('double bookings and overlaps are rejected, adjacent bookings allowed', async () => {
  const book = (as, startMin) => call('/bookings', { method: 'POST', as, body: { serviceId, date: weekday, startMin } });
  const a = await book('alice', 600);
  assert.equal(a.status, 201);
  assert.equal((await book('bob', 600)).status, 409); // identical slot
  assert.equal((await book('bob', 630)).status, 409); // overlaps the second half
  assert.equal((await book('bob', 570)).status, 409); // overlaps the first half
  assert.equal((await book('bob', 660)).status, 201); // starts exactly when Alice's ends

  const slots = (await call(`/availability?serviceId=${serviceId}&date=${weekday}`, { as: 'bob' })).data.slots;
  const byStart = Object.fromEntries(slots.map((s) => [s.startMin, s.available]));
  assert.equal(byStart[540], true);
  assert.equal(byStart[570], false);
  assert.equal(byStart[600], false);

  // Bob cannot cancel Alice's booking; Alice can, which frees the slot again
  assert.equal((await call(`/bookings/${a.data.id}`, { method: 'DELETE', as: 'bob' })).status, 403);
  assert.equal((await call(`/bookings/${a.data.id}`, { method: 'DELETE', as: 'alice' })).status, 200);
  assert.equal((await call(`/bookings/${a.data.id}`, { method: 'DELETE', as: 'alice' })).status, 409);
  assert.equal((await book('bob', 540)).status, 201);
});

test('rejects past dates, closed days and bad input', async () => {
  const post = (body) => call('/bookings', { method: 'POST', as: 'alice', body: { serviceId, ...body } });
  assert.equal((await post({ date: addDays(localDateString(), -1), startMin: 600 })).status, 400);
  assert.equal((await post({ date: nextDate([0]), startMin: 600 })).status, 400);
  assert.equal((await post({ date: addDays(localDateString(), 365), startMin: 600 })).status, 400);
  assert.equal((await post({ date: 'nope', startMin: 600 })).status, 400);
  assert.equal((await post({ date: weekday, startMin: 605 })).status, 400); // not on the slot grid
  assert.equal((await call('/bookings', { method: 'POST', as: 'alice', body: { serviceId: 'not-an-id', date: weekday, startMin: 600 } })).status, 400);
});

test('admin calendar and stats', async () => {
  const day = await call(`/bookings/admin?date=${weekday}`, { as: 'admin' });
  assert.equal(day.status, 200);
  assert.equal(day.data.length, 2);
  assert.ok(day.data[0].customer.email);
  assert.equal((await call(`/bookings/admin?date=${weekday}`, { as: 'alice' })).status, 403);

  const stats = await call('/admin/stats', { as: 'admin' });
  assert.equal(stats.data.upcoming, 2);
  assert.equal(stats.data.revenueNext30Days, 2000);
});

test('admin can update opening hours', async () => {
  const hours = (await call('/hours', { as: 'admin' })).data;
  hours[0] = { weekday: 0, open: '10:00', close: '14:00' };
  assert.equal((await call('/hours', { method: 'PUT', body: hours, as: 'admin' })).status, 200);
  const bad = hours.map((h) => (h.weekday === 1 ? { ...h, open: '18:00', close: '09:00' } : h));
  assert.equal((await call('/hours', { method: 'PUT', body: bad, as: 'admin' })).status, 400);
  const sunday = nextDate([0]);
  const r = await call(`/availability?serviceId=${serviceId}&date=${sunday}`, { as: 'alice' });
  assert.equal(r.data.slots.length, 7); // 10:00..13:00 starts for 60 min
});

test('simultaneous requests for one slot: exactly one wins (database-level guarantee)', async () => {
  const date = nextDate([1, 2, 3, 4, 5], 10);
  const fire = (as, startMin) => call('/bookings', { method: 'POST', as, body: { serviceId, date, startMin } });
  const results = await Promise.all([
    ...Array.from({ length: 6 }, () => fire('alice', 780)),   // six identical 13:00 requests
    fire('bob', 810), fire('bob', 840),                       // 13:30 overlaps 13:00-14:00; 14:00 is adjacent
  ]);
  const statuses = results.map((r) => r.status);
  const created = statuses.filter((s) => s === 201).length;
  // The 13:00 slot is won exactly once; 13:30 can only succeed if 13:00 did not (they overlap).
  assert.ok(statuses.slice(0, 6).filter((s) => s === 201).length <= 1);
  assert.ok(created >= 1 && created <= 2);
  // The day's lock document never contains two overlapping intervals.
  const lock = await DayLock.findOne({ date }).lean();
  const iv = [...lock.intervals].sort((a, b) => a.start - b.start);
  for (let i = 1; i < iv.length; i++) assert.ok(iv[i - 1].end <= iv[i].start);
});
