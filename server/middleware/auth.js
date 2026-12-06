import jwt from 'jsonwebtoken';
import { get, publicUser } from '../db.js';

export const JWT_SECRET =
  process.env.JWT_SECRET || 'pustaka-smkign-dev-secret-change-me-in-production';

export function signToken(user) {
  return jwt.sign(
    { sub: String(user.id), role: user.role, identity: user.identity_number },
    JWT_SECRET,
    { expiresIn: '12h' },
  );
}

export function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ message: 'Sesi tidak ditemukan. Silakan masuk kembali.' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = get('SELECT * FROM users WHERE id = ?', Number(payload.sub));
    if (!user) {
      return res.status(401).json({ message: 'Akun tidak ditemukan.' });
    }
    if (!user.is_active) {
      return res.status(403).json({ message: 'Akun Anda telah dinonaktifkan. Hubungi admin.' });
    }
    req.user = publicUser(user);
    return next();
  } catch {
    return res.status(401).json({ message: 'Sesi kedaluwarsa. Silakan masuk kembali.' });
  }
}

export function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Halaman ini hanya dapat diakses admin.' });
  }
  return next();
}

export function staffOnly(req, res, next) {
  if (req.user?.role !== 'admin' && req.user?.role !== 'guru') {
    return res.status(403).json({ message: 'Akses ditolak.' });
  }
  return next();
}
