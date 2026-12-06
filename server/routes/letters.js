import express from 'express';
import crypto from 'node:crypto';
import { all, get, getSettings, run } from '../db.js';
import { adminOnly, authRequired } from '../middleware/auth.js';
import { cleanString, getEligibility } from '../utils.js';

const router = express.Router();

router.get('/verify/:code', (req, res) => {
  const code = cleanString(req.params.code, 40).toUpperCase();
  const letter = get(
    `SELECT fl.*, u.full_name, u.identity_number, u.class_major
       FROM free_letters fl
       JOIN users u ON u.id = fl.user_id
      WHERE UPPER(fl.verification_code) = ?`,
    code,
  );
  if (!letter) {
    return res.status(404).json({
      valid: false,
      message: 'Kode verifikasi tidak ditemukan. Surat mungkin tidak sah.',
    });
  }

  let snapshot = {};
  try {
    snapshot = JSON.parse(letter.snapshot || '{}');
  } catch {
    snapshot = {};
  }

  return res.json({
    valid: true,
    message: 'Surat keterangan bebas pustaka terverifikasi sah.',
    letter: {
      letter_number: letter.letter_number,
      verification_code: letter.verification_code,
      purpose: letter.purpose,
      issued_at: letter.issued_at,
      full_name: snapshot.full_name || letter.full_name,
      identity_number: snapshot.identity_number || letter.identity_number,
      class_major: snapshot.class_major || letter.class_major,
      status: 'SAH',
    },
  });
});

router.use(authRequired);

function letterSettings() {
  const settings = getSettings();
  return {
    school_name: settings.school_name,
    school_address: settings.school_address,
    school_phone: settings.school_phone,
    school_city: settings.school_city,
    librarian_name: settings.librarian_name,
    librarian_nip: settings.librarian_nip,
    headmaster_name: settings.headmaster_name,
    headmaster_nip: settings.headmaster_nip,
  };
}

function letterEligibility(userId) {
  const user = get('SELECT * FROM users WHERE id = ?', userId);
  if (!user) return null;
  const eligibility = getEligibility(userId);
  const reasons = [];
  if (eligibility.activeLoans > 0) {
    reasons.push('Masih memiliki pinjaman atau booking buku yang aktif.');
  }
  if (eligibility.overdue > 0) {
    reasons.push('Masih memiliki buku yang melewati jatuh tempo.');
  }
  if (eligibility.unpaidFine > 0) {
    reasons.push('Masih memiliki denda yang belum dilunasi.');
  }
  return {
    user,
    eligibility,
    canIssue: reasons.length === 0,
    reasons,
  };
}

router.get('/eligibility', (req, res) => {
  let userId = req.user.id;
  if (req.user.role === 'admin' && req.query.user_id) {
    userId = Number(req.query.user_id);
  }
  const result = letterEligibility(userId);
  if (!result) return res.status(404).json({ message: 'Anggota tidak ditemukan.' });
  const letters = all(
    `SELECT id, letter_number, verification_code, purpose, issued_at
       FROM free_letters WHERE user_id = ? ORDER BY issued_at DESC`,
    userId,
  );
  return res.json({
    user: {
      id: result.user.id,
      full_name: result.user.full_name,
      identity_number: result.user.identity_number,
      class_major: result.user.class_major,
      role: result.user.role,
    },
    eligibility: result.eligibility,
    canIssue: result.canIssue,
    reasons: result.reasons,
    letters,
  });
});

router.get('/', (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const params = [];
  let where = '';
  if (!isAdmin) {
    where = 'WHERE fl.user_id = ?';
    params.push(req.user.id);
  }
  const letters = all(
    `SELECT fl.id, fl.letter_number, fl.verification_code, fl.purpose, fl.issued_at,
            fl.snapshot, u.full_name, u.identity_number, u.class_major, issuer.full_name AS issued_by_name
       FROM free_letters fl
       JOIN users u ON u.id = fl.user_id
       LEFT JOIN users issuer ON issuer.id = fl.issued_by
       ${where}
      ORDER BY fl.issued_at DESC
      LIMIT 500`,
    ...params,
  ).map((letter) => {
    let snapshot = {};
    try {
      snapshot = JSON.parse(letter.snapshot || '{}');
    } catch {
      snapshot = {};
    }
    return { ...letter, snapshot };
  });

  res.json({ letters });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const letter = get(
    `SELECT fl.*, u.full_name, u.identity_number, u.class_major
       FROM free_letters fl
       JOIN users u ON u.id = fl.user_id
      WHERE fl.id = ?`,
    id,
  );
  if (!letter) return res.status(404).json({ message: 'Surat tidak ditemukan.' });
  if (req.user.role !== 'admin' && letter.user_id !== req.user.id) {
    return res.status(403).json({ message: 'Anda tidak dapat membuka surat ini.' });
  }

  let snapshot = {};
  try {
    snapshot = JSON.parse(letter.snapshot || '{}');
  } catch {
    snapshot = {};
  }

  return res.json({
    letter: {
      ...letter,
      snapshot,
      full_name: snapshot.full_name || letter.full_name,
      identity_number: snapshot.identity_number || letter.identity_number,
      class_major: snapshot.class_major || letter.class_major,
    },
    settings: letterSettings(),
  });
});

router.post('/', (req, res) => {
  let userId = req.user.id;
  if (req.user.role === 'admin' && req.body.user_id) {
    userId = Number(req.body.user_id);
  }
  const result = letterEligibility(userId);
  if (!result) return res.status(404).json({ message: 'Anggota tidak ditemukan.' });
  if (!result.user.is_active) {
    return res.status(400).json({ message: 'Akun anggota sedang tidak aktif.' });
  }
  if (!result.canIssue) {
    return res.status(400).json({
      message: `Surat tidak dapat diterbitkan. ${result.reasons.join(' ')}`,
      reasons: result.reasons,
    });
  }

  const purpose = cleanString(req.body.purpose, 160) || 'Pengambilan ijazah';
  const now = new Date();
  const romanMonths = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const yearCount = get(
    "SELECT COUNT(*) AS total FROM free_letters WHERE strftime('%Y', issued_at) = ?",
    String(now.getFullYear()),
  );
  const sequence = String(Number(yearCount?.total || 0) + 1).padStart(3, '0');
  const letterNumber = `BBP/${sequence}/${romanMonths[now.getMonth()]}/${now.getFullYear()}`;

  let verificationCode = '';
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = `BBP-IGN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    if (!get('SELECT id FROM free_letters WHERE verification_code = ?', candidate)) {
      verificationCode = candidate;
      break;
    }
  }
  if (!verificationCode) {
    return res.status(500).json({ message: 'Gagal membuat kode verifikasi. Coba lagi.' });
  }

  const snapshot = {
    full_name: result.user.full_name,
    identity_number: result.user.identity_number,
    class_major: result.user.class_major,
    role: result.user.role,
    activeLoans: result.eligibility.activeLoans,
    unpaidFine: result.eligibility.unpaidFine,
    purpose,
  };

  const insert = run(
    `INSERT INTO free_letters (user_id, letter_number, verification_code, purpose, snapshot, issued_by)
     VALUES (?, ?, ?, ?, ?, ?)`,
    userId,
    letterNumber,
    verificationCode,
    purpose,
    JSON.stringify(snapshot),
    req.user.id,
  );

  return res.status(201).json({
    message: 'Surat Keterangan Bebas Perpustakaan berhasil diterbitkan.',
    id: Number(insert.lastInsertRowid),
    letter_number: letterNumber,
    verification_code: verificationCode,
  });
});

export default router;
