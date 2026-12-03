import 'dotenv/config';

export const PORT = process.env.PORT || 4000;
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret';
export const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/bookly';

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

export const SLOT_STEP = 30;          // minutes between selectable start times
export const MAX_ADVANCE_DAYS = 60;   // how far ahead customers may book
export const CANCEL_LEAD_MIN = 120;   // customers can't cancel within 2h of start
