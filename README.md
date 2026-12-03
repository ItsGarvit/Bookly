# 📅 Bookly — Appointment Booking System

A full-stack booking platform. Customers pick a service, a day and a time slot; admins manage services, opening hours and see a live day-calendar with business stats. Double-booking is prevented at the database level with an atomic MongoDB reservation.
 
**Stack:** React 18 · Vite · Node.js · Express 5 · MongoDB (Mongoose) · JWT · Zod

## Features
**Customers**
- Register/login (bcrypt + JWT)
- 4-step booking flow: service → day (14-day strip, closed days disabled) → time slot → confirm
- Real-time slot availability that respects service duration, opening hours and existing bookings
- "My bookings" with upcoming/history and self-service cancellation (blocked within 2 hours of start)

**Admins**
- Day-calendar timeline with each booking positioned by time and duration, cancel from the calendar
- Dashboard stats: upcoming bookings, 30-day revenue, cancellation rate, top services
- Create/edit/hide services (duration, price)
- Edit weekly opening hours (per-day open/close or closed)

**Engineering**
- **Conflict-safe booking:** every booking first reserves its time interval with one atomic update on that day's `DayLock` document; overlapping and identical slots return `409`, back-to-back bookings are allowed
- **Role-based access control:** role is read from the database on every admin request (revoking admin takes effect immediately)
- Rate-limited auth routes, Helmet, CORS allow-list, Zod validation on every input
- Booking price is snapshotted at booking time, so later price edits don't change history
- Integration tests with Node's built-in runner (conflicts, overlaps, permissions, hours, stats)

## Getting started
Requires Node.js 20+ and a MongoDB server (local, `docker compose up -d`, or a MongoDB Atlas connection string).

```bash
npm run install:all
cp server/.env.example server/.env     # set JWT_SECRET, MONGODB_URI and TZ
npm run seed                           # demo users, services and bookings
npm run dev                            # API :4000, web :5173
```

Demo logins after seeding:
| Role | Email | Password |
|---|---|---|
| Admin | admin@bookly.dev | admin1234 |
| Customer | demo@bookly.dev | demo1234 |

```bash
npm test                      # API integration tests
npm run build && npm start    # production: Express serves the built React app
```

> **Timezone:** dates/times are stored as business-local values (`YYYY-MM-DD` + minutes from midnight) and compared with the server's clock, so set `TZ` in `.env` to your business's timezone.

## Project structure
```
bookly/
├── server/src/
│   ├── app.js, index.js, db.js, config.js, seed.js
│   ├── lib/time.js        # date/time helpers
│   ├── lib/slots.js       # slot generation + overlap logic
│   ├── middleware/auth.js # requireAuth / requireAdmin
│   └── routes/            # auth, services, hours, availability, bookings, admin
├── server/test/api.test.js
└── client/src/
    ├── pages/             # Login, Book, MyBookings, Admin
    └── components/admin/  # Schedule (calendar), ServicesAdmin, HoursAdmin
```

## API reference
All routes except `/api/auth/*` need `Authorization: Bearer <token>`. 🔒 = admin only.

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Auth |
| GET | `/api/auth/me` | Current user + role |
| GET | `/api/services` | Active services (`?all=1` includes hidden, for admin UI) |
| POST / PUT | `/api/services`, `/api/services/:id` 🔒 | Create / update service |
| GET | `/api/hours` | Weekly opening hours |
| PUT | `/api/hours` 🔒 | Replace all 7 days |
| GET | `/api/availability?serviceId&date` | Slots with `available` flag |
| POST | `/api/bookings` | Book `{serviceId, date, startMin, note}` |
| GET | `/api/bookings/mine` | My bookings |
| DELETE | `/api/bookings/:id` | Cancel (owner, or admin at any time before start) |
| GET | `/api/bookings/admin?date=` 🔒 | All confirmed bookings for a day, with customer info |
| GET | `/api/admin/stats` 🔒 | Dashboard stats |

## Design decisions (interview talking points)
- **Why an atomic reservation?** Two users can click the same slot simultaneously. Each booking first runs one update on the day's `DayLock` document that adds `[start, end)` only if no stored interval overlaps it. Single-document updates are atomic in MongoDB, and a unique index on `date` turns a conflict into a duplicate-key error that the API returns as `409`. This works on a plain standalone MongoDB (multi-document transactions would need a replica set) and, unlike the SQLite version, the guarantee lives in the database.
- **Trade-off:** the reservation and the booking document are two writes; if the booking insert fails the reservation is released, but a crash in between could leave an orphan interval (a periodic cleanup job would fix it).
- **Interval overlap:** two bookings conflict iff `startA < endB && endA > startB`, which correctly allows back-to-back appointments.
- **Times as minutes-from-midnight** avoid timezone/DST bugs for a single-location business; slot generation is simple integer math.
- **Soft-hiding services** (`active` flag) instead of deleting, so historical bookings keep their references.
- **Consistent error shape** (`HttpError` + Zod handler) so the frontend shows meaningful messages.

## Resume bullets (pick 3–4)
- Built **Bookly**, a full-stack appointment-booking platform (React, Node/Express, MongoDB) with customer booking flow, admin day-calendar, service management and configurable opening hours.
- Engineered conflict-safe scheduling: slot generation from service duration and business hours, interval-overlap detection and an atomic MongoDB reservation (single-document update plus unique index) to eliminate double-bookings under concurrent requests.
- Implemented JWT authentication with database-checked role-based access control, rate limiting, Helmet and Zod validation across 12 REST endpoints.
- Wrote integration tests covering overlap/adjacency edge cases, permission checks, cancellation rules and admin analytics; built an admin dashboard with revenue and cancellation metrics.

## Ideas to extend it
Multiple staff members with per-staff calendars · email/SMS reminders (Nodemailer + cron) · Google Calendar sync · Stripe deposits · rescheduling · waitlist · Docker + deploy (MongoDB Atlas)
