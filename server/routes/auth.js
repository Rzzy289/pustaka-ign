import express from 'express';
import bcrypt from 'bcryptjs';
import { get, publicUser, run } from '../db.js';
import { authRequired, signToken } from '../middleware/auth.js';
import { cleanString } from '../utils.js';

const router = express.Router();

router.post('/login', (req, res) => {
  const identity = cleanString(req.body.identity_number, 30);
  const password = String(req.body.password || '');

  if (!identity || !password) {
    return res.status(400).json({ message: 'NIS/NIP dan kata sandi wajib diisi.' });
  }

  const user = get('SELECT * FROM users WHERE identity_number = ?', identity);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ message: 'NIS/NIP atau kata sandi salah.' });
  }
  if (!user.is_active) {
    return res.status(403).json({
      message: 'Akun ini telah dinonaktifkan. Silakan hubungi admin perpustakaan.',
    });
  }

  return res.json({
    token: signToken(user),
    user: publicUser(user),
  });
});

router.get('/me', authRequired, (req, res) => {
  res.json({ user: req.user });
});

router.put('/profile', authRequired, (req, res) => {
  const fullName = cleanString(req.body.full_name, 80);
  if (fullName.length < 2) {
    return res.status(400).json({ message: 'Nama lengkap minimal 2 karakter.' });
  }
  run('UPDATE users SET full_name = ? WHERE id = ?', fullName, req.user.id);
  const updated = get('SELECT * FROM users WHERE id = ?', req.user.id);
  return res.json({ message: 'Profil berhasil diperbarui.', user: publicUser(updated) });
});

router.post('/change-password', authRequired, (req, res) => {
  const currentPassword = String(req.body.current_password || '');
  const newPassword = String(req.body.new_password || '');

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: 'Kata sandi lama dan baru wajib diisi.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ message: 'Kata sandi baru minimal 6 karakter.' });
  }

  const user = get('SELECT * FROM users WHERE id = ?', req.user.id);
  if (!bcrypt.compareSync(currentPassword, user.password_hash)) {
    return res.status(400).json({ message: 'Kata sandi lama tidak sesuai.' });
  }

  run('UPDATE users SET password_hash = ? WHERE id = ?', bcrypt.hashSync(newPassword, 10), user.id);
  return res.json({ message: 'Kata sandi berhasil diganti.' });
});

export default router;
