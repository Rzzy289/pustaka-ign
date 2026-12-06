import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  BACKUP_DIR,
  DB_PATH,
  all,
  createBackup,
  get,
  getSettings,
  setSettings,
} from '../db.js';
import { adminOnly, authRequired } from '../middleware/auth.js';
import { cleanString, toPositiveInt } from '../utils.js';

const router = express.Router();

router.get('/public', (req, res) => {
  const settings = getSettings();
  res.json({
    config: {
      school_name: settings.school_name,
      school_address: settings.school_address,
      school_phone: settings.school_phone,
      school_city: settings.school_city,
      fine_per_day: Number(settings.fine_per_day || 1000),
      loan_days: Number(settings.loan_days || 7),
      max_loans: Number(settings.max_loans || 2),
    },
  });
});

router.use(authRequired, adminOnly);

function backupList() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs
    .readdirSync(BACKUP_DIR)
    .filter((file) => file.endsWith('.db'))
    .map((file) => {
      const stat = fs.statSync(path.join(BACKUP_DIR, file));
      return { filename: file, size: stat.size, created_at: stat.mtime.toISOString() };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 8);
}

router.get('/', (req, res) => {
  const settings = getSettings();
  const stats = get(
    `SELECT
       (SELECT COUNT(*) FROM users) AS users,
       (SELECT COUNT(*) FROM books) AS books,
       (SELECT COUNT(*) FROM borrowings) AS borrowings,
       (SELECT COUNT(*) FROM pkl_reports) AS reports`,
  );
  const dbSize = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0;

  res.json({
    settings: {
      fine_per_day: Number(settings.fine_per_day || 1000),
      loan_days: Number(settings.loan_days || 7),
      max_loans: Number(settings.max_loans || 2),
      school_name: settings.school_name || '',
      school_address: settings.school_address || '',
      school_phone: settings.school_phone || '',
      school_city: settings.school_city || '',
      librarian_name: settings.librarian_name || '',
      librarian_nip: settings.librarian_nip || '',
      headmaster_name: settings.headmaster_name || '',
      headmaster_nip: settings.headmaster_nip || '',
    },
    info: {
      db_path: DB_PATH,
      db_size: dbSize,
      counts: stats,
      backups: backupList(),
    },
  });
});

router.put('/', (req, res) => {
  const current = getSettings();
  const body = req.body || {};

  const finePerDay = toPositiveInt(body.fine_per_day ?? current.fine_per_day, 1000);
  const loanDays = toPositiveInt(body.loan_days ?? current.loan_days, 7);
  const maxLoans = toPositiveInt(body.max_loans ?? current.max_loans, 2);

  if (finePerDay < 100 || finePerDay > 100000) {
    return res.status(400).json({ message: 'Tarif denda harus antara Rp100 dan Rp100.000.' });
  }
  if (loanDays < 1 || loanDays > 90) {
    return res.status(400).json({ message: 'Lama pinjam harus antara 1 dan 90 hari.' });
  }
  if (maxLoans < 1 || maxLoans > 10) {
    return res.status(400).json({ message: 'Kuota pinjam harus antara 1 dan 10 buku.' });
  }

  setSettings({
    fine_per_day: finePerDay,
    loan_days: loanDays,
    max_loans: maxLoans,
    school_name: cleanString(body.school_name ?? current.school_name, 160),
    school_address: cleanString(body.school_address ?? current.school_address, 240),
    school_phone: cleanString(body.school_phone ?? current.school_phone, 60),
    school_city: cleanString(body.school_city ?? current.school_city, 80),
    librarian_name: cleanString(body.librarian_name ?? current.librarian_name, 120),
    librarian_nip: cleanString(body.librarian_nip ?? current.librarian_nip, 40),
    headmaster_name: cleanString(body.headmaster_name ?? current.headmaster_name, 120),
    headmaster_nip: cleanString(body.headmaster_nip ?? current.headmaster_nip, 40),
  });

  return res.json({ message: 'Pengaturan berhasil disimpan.' });
});

router.post('/backup', (req, res) => {
  const backup = createBackup();
  return res.status(201).json({
    message: `Backup database berhasil dibuat: ${backup.filename}`,
    backup,
  });
});

export default router;
