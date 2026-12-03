// Dates are "YYYY-MM-DD" strings in business-local time; times are minutes since midnight.
const pad = (n) => String(n).padStart(2, '0');

export const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function isValidDate(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  return new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
}

export const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

export const toHHMM = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

export function fromHHMM(s) {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
}

export const localDateString = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function addDays(date, n) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function startDateTime(date, startMin) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, Math.floor(startMin / 60), startMin % 60);
}

export const minutesUntil = (date, startMin, now = new Date()) =>
  (startDateTime(date, startMin) - now) / 60000;

export const isPast = (date, startMin, now = new Date()) => minutesUntil(date, startMin, now) <= 0;
