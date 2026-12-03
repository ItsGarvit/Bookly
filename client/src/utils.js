const pad = (n) => String(n).padStart(2, '0');

const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const money = (n) => (n === 0 ? 'Free' : formatter.format(n ?? 0));

export const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parse = (date) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (date, n) => {
  const d = parse(date);
  d.setDate(d.getDate() + n);
  return localDate(d);
};

export const weekdayOf = (date) => parse(date).getDay();
export const fmtDate = (date) => parse(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
export const fmtLong = (date) => parse(date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

export const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

export const isPast = (date, startMin) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, Math.floor(startMin / 60), startMin % 60) <= new Date();
};
