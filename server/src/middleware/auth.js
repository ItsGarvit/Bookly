import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config.js';
import User from '../models/User.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    const { id, email } = jwt.verify(token, JWT_SECRET);
    req.user = { id, email };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Role is read from the database on every call, so demoting an admin takes effect immediately.
export async function requireAdmin(req, res, next) {
  const row = await User.findById(req.user.id).select('role').lean();
  if (row?.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  next();
}
