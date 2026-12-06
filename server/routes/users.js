import express from 'express';
import bcrypt from 'bcryptjs';
import { all, get, run } from '../db.js';
import { adminOnly, authRequired } from '../middleware/auth.js';
import { cleanString } from '../utils.js';

const router = express.Router();
router.use(authRequired, adminOnly);

const roles = new Set(['admin', 'guru', 'siswa']);

function listUsers(filters = {}) {
  const conditions = [];
  const params = [];
  if (filters.search) {
    conditions.push('(u.identity_number LIKE ? OR u.full_name LIKE ? OR u.class_major LIKE ?)');
    const term = `%${filters.search}%`;
    params.push(term, term, term);
  }
  if (filters.role && roles.has(filters.role)) {
    conditions.push('u.role = ?');
    params.push(filters.role);
  }
  if (filters.status === 'active') conditions.push('u.is_active = 1');
  if (filters.status === 'inactive') conditions.push('u.is_active = 0');

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return all(
    `SELECT u.id, u.identity_number, u.full_name, u.role, u.class_major, u.is_active, u.created_at,
            (SELECT COUNT(*) FROM borrowings b
              WHERE b.user_id = u.id
                AND b.status IN ('Menunggu Pengambilan', 'Dipinjam', 'Terlambat')) AS active_loans,
            (SELECT COALESCE(SUM(b.fine_amount), 0) FROM borrowings b
              WHERE b.user_id = u.id AND b.status = 'Dikembalikan' AND b.fine_paid = 0) AS unpaid_fine
       FROM users u
       ${where}
      ORDER BY CASE u.role WHEN 'admin' THEN 0 WHEN 'guru' THEN 1 ELSE 2 END, u.full_name
      LIMIT 1000`,
    ...params,
  ).map((user) => ({
    ...user,
    is_active: Boolean(user.is_active),
    active_loans: Number(user.active_loans),
    unpaid_fine: Number(user.unpaid_fine),
  }));
}

router.get('/', (req, res) => {
  const users = listUsers({
    search: cleanString(req.query.search, 80),
    role: cleanString(req.query.role, 20),
    status: cleanString(req.query.status, 20),
  });
  const stats = get(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS admins,
            SUM(CASE WHEN role = 'guru' THEN 1 ELSE 0 END) AS teachers,
            SUM(CASE WHEN role = 'siswa' THEN 1 ELSE 0 END) AS students,
            SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active
       FROM users`,
  );
  res.json({ users, stats });
});

function validateUserPayload(body, { partial = false } = {}) {
  const identity = cleanString(body.identity_number, 30);
  const fullName = cleanString(body.full_name, 80);
  const role = cleanString(body.role, 20) || 'siswa';
  const classMajor = cleanString(body.class_major, 60);

  if (!partial || body.identity_number !== undefined) {
    if (identity.length < 3) return { error: 'NIS/NIP minimal 3 karakter.' };
  }
  if (!partial || body.full_name !== undefined) {
    if (fullName.length < 2) return { error: 'Nama lengkap minimal 2 karakter.' };
  }
  if (!roles.has(role)) return { error: 'Role tidak valid.' };

  return { identity, fullName, role, classMajor };
}

router.post('/', (req, res) => {
  const payload = validateUserPayload(req.body);
  if (payload.error) return res.status(400).json({ message: payload.error });

  const password = String(req.body.password || '');
  if (password.length < 6) {
    return res.status(400).json({ message: 'Kata sandi minimal 6 karakter.' });
  }
  if (get('SELECT id FROM users WHERE identity_number = ?', payload.identity)) {
    return res.status(409).json({ message: 'NIS/NIP sudah terdaftar.' });
  }

  const result = run(
    `INSERT INTO users (identity_number, full_name, role, class_major, password_hash, is_active)
     VALUES (?, ?, ?, ?, ?, 1)`,
    payload.identity,
    payload.fullName,
    payload.role,
    payload.classMajor || null,
    bcrypt.hashSync(password, 10),
  );

  const user = get('SELECT * FROM users WHERE id = ?', Number(result.lastInsertRowid));
  return res.status(201).json({
    message: 'Akun berhasil ditambahkan.',
    user: { ...user, password_hash: undefined, is_active: Boolean(user.is_active) },
  });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const target = get('SELECT * FROM users WHERE id = ?', id);
  if (!target) return res.status(404).json({ message: 'Akun tidak ditemukan.' });

  const payload = validateUserPayload(
    {
      identity_number: req.body.identity_number ?? target.identity_number,
      full_name: req.body.full_name ?? target.full_name,
      role: req.body.role ?? target.role,
      class_major: req.body.class_major ?? target.class_major,
    },
    { partial: true },
  );
  if (payload.error) return res.status(400).json({ message: payload.error });

  const isActive =
    req.body.is_active === undefined ? Boolean(target.is_active) : Boolean(req.body.is_active);

  if (id === req.user.id && (payload.role !== 'admin' || !isActive)) {
    return res.status(400).json({ message: 'Anda tidak dapat menonaktifkan atau menurunkan role akun sendiri.' });
  }

  if (target.role === 'admin' && (payload.role !== 'admin' || !isActive)) {
    const otherAdmins = get(
      "SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND is_active = 1 AND id <> ?",
      id,
    );
    if (Number(otherAdmins?.total || 0) === 0) {
      return res.status(400).json({ message: 'Minimal harus ada satu admin aktif.' });
    }
  }

  const duplicate = get(
    'SELECT id FROM users WHERE identity_number = ? AND id <> ?',
    payload.identity,
    id,
  );
  if (duplicate) return res.status(409).json({ message: 'NIS/NIP sudah digunakan akun lain.' });

  run(
    `UPDATE users
        SET identity_number = ?, full_name = ?, role = ?, class_major = ?, is_active = ?
      WHERE id = ?`,
    payload.identity,
    payload.fullName,
    payload.role,
    payload.classMajor || null,
    isActive ? 1 : 0,
    id,
  );

  return res.json({ message: 'Data akun berhasil diperbarui.' });
});

router.patch('/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const target = get('SELECT * FROM users WHERE id = ?', id);
  if (!target) return res.status(404).json({ message: 'Akun tidak ditemukan.' });
  if (id === req.user.id) {
    return res.status(400).json({ message: 'Anda tidak dapat menonaktifkan akun sendiri.' });
  }

  const nextActive = req.body.is_active === undefined ? !target.is_active : Boolean(req.body.is_active);
  if (target.role === 'admin' && !nextActive) {
    const otherAdmins = get(
      "SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND is_active = 1 AND id <> ?",
      id,
    );
    if (Number(otherAdmins?.total || 0) === 0) {
      return res.status(400).json({ message: 'Minimal harus ada satu admin aktif.' });
    }
  }

  run('UPDATE users SET is_active = ? WHERE id = ?', nextActive ? 1 : 0, id);
  return res.json({
    message: nextActive ? 'Akun berhasil diaktifkan.' : 'Akun berhasil dinonaktifkan.',
  });
});

router.post('/:id/reset-password', (req, res) => {
  const id = Number(req.params.id);
  const target = get('SELECT id FROM users WHERE id = ?', id);
  if (!target) return res.status(404).json({ message: 'Akun tidak ditemukan.' });

  const newPassword = String(req.body.new_password || '');
  if (newPassword.length < 6) {
    return res.status(400).json({ message: 'Kata sandi baru minimal 6 karakter.' });
  }
  run('UPDATE users SET password_hash = ? WHERE id = ?', bcrypt.hashSync(newPassword, 10), id);
  return res.json({ message: 'Kata sandi akun berhasil direset.' });
});

router.post('/import', (req, res) => {
  const csv = String(req.body.csv || '').trim();
  const defaultPassword = String(req.body.default_password || 'smkign2026');
  if (!csv) return res.status(400).json({ message: 'Data CSV masih kosong.' });
  if (defaultPassword.length < 6) {
    return res.status(400).json({ message: 'Kata sandi bawaan minimal 6 karakter.' });
  }

  const lines = csv.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const created = [];
  const skipped = [];
  const hash = bcrypt.hashSync(defaultPassword, 10);
  let headerSkipped = false;

  for (const [index, line] of lines.entries()) {
    const cells = line.split(/[,;\t]/).map((cell) => cell.trim());
    if (
      index === 0 &&
      /nis|nip|identity|nama|name|kelas|class|role/i.test(line) &&
      !/^\d+$/.test(cells[0])
    ) {
      headerSkipped = true;
      continue;
    }

    let identity = cells[0];
    let fullName = cells[1];
    let role = 'siswa';
    let classMajor = '';

    if (cells.length >= 4) {
      role = cells[2].toLowerCase();
      classMajor = cells[3];
    } else if (cells.length === 3) {
      const possibleRole = cells[2].toLowerCase();
      if (roles.has(possibleRole)) role = possibleRole;
      else classMajor = cells[2];
    }

    identity = cleanString(identity, 30).replace(/\s+/g, '');
    fullName = cleanString(fullName, 80);
    classMajor = cleanString(classMajor, 60);

    if (!identity || !fullName || identity.length < 3 || fullName.length < 2) {
      skipped.push({ line: index + 1, reason: 'NIS/NIP atau nama tidak valid.', data: line });
      continue;
    }
    if (!roles.has(role)) {
      skipped.push({ line: index + 1, reason: `Role "${role}" tidak valid.`, data: line });
      continue;
    }
    if (get('SELECT id FROM users WHERE identity_number = ?', identity)) {
      skipped.push({ line: index + 1, reason: `NIS/NIP ${identity} sudah terdaftar.`, data: line });
      continue;
    }

    run(
      `INSERT INTO users (identity_number, full_name, role, class_major, password_hash, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      identity,
      fullName,
      role,
      classMajor || null,
      hash,
    );
    created.push({ identity_number: identity, full_name: fullName, role, class_major: classMajor });
  }

  return res.json({
    message: `${created.length} akun berhasil diimpor.`,
    created: created.length,
    skipped: skipped.length,
    skipped_rows: skipped,
    header_skipped: headerSkipped,
    default_password: defaultPassword,
    users: created,
  });
});

export default router;
