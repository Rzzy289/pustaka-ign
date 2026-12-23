import express from 'express';
import { all, get, run } from '../db.js';
import { adminOnly, authRequired } from '../middleware/auth.js';
import { hasActiveLoanForBook, queuePosition } from '../circulation.js';
import { parseRequestedLoanDays } from '../utils.js';

const router = express.Router();
router.use(authRequired);

const queueSelect = `
  SELECT q.id, q.book_id, q.user_id, q.loan_days, q.created_at, q.status,
         b.title, b.book_code, b.author, b.cover_path, b.available_stock,
         u.full_name, u.identity_number, u.class_major,
         (SELECT COUNT(*) FROM queues q2
           WHERE q2.book_id = q.book_id AND q2.status = 'Menunggu'
             AND (q2.created_at < q.created_at OR (q2.created_at = q.created_at AND q2.id <= q.id))
         ) AS position
    FROM queues q
    JOIN books b ON b.id = q.book_id
    JOIN users u ON u.id = q.user_id`;

router.get('/mine', (req, res) => {
  const queues = all(
    `${queueSelect}
      WHERE q.user_id = ? AND q.status = 'Menunggu'
      ORDER BY q.created_at ASC`,
    req.user.id,
  );
  res.json({ queues });
});

router.get('/', adminOnly, (req, res) => {
  const search = String(req.query.search || '').trim();
  const params = [];
  let where = "WHERE q.status = 'Menunggu'";
  if (search) {
    where += ' AND (u.full_name LIKE ? OR u.identity_number LIKE ? OR b.title LIKE ?)';
    const term = `%${search}%`;
    params.push(term, term, term);
  }
  const queues = all(
    `${queueSelect}
      ${where}
      ORDER BY q.created_at ASC, q.id ASC`,
    ...params,
  );
  res.json({ queues });
});

router.post('/', (req, res) => {
  if (req.user.role === 'admin') {
    return res.status(400).json({ message: 'Admin tidak dapat masuk daftar antrean.' });
  }
  const bookId = Number(req.body.book_id);
  const book = get('SELECT * FROM books WHERE id = ?', bookId);
  if (!book) return res.status(404).json({ message: 'Buku tidak ditemukan.' });
  if (Number(book.available_stock) > 0) {
    return res.status(400).json({
      message: 'Stok buku masih tersedia. Silakan ajukan peminjaman langsung.',
    });
  }
  if (hasActiveLoanForBook(req.user.id, bookId)) {
    return res.status(409).json({ message: 'Anda sudah memiliki peminjaman aktif untuk buku ini.' });
  }
  const duplicate = get(
    "SELECT id FROM queues WHERE book_id = ? AND user_id = ? AND status = 'Menunggu'",
    bookId,
    req.user.id,
  );
  if (duplicate) {
    return res.status(409).json({ message: 'Anda sudah berada di daftar antrean buku ini.' });
  }

  const duration = parseRequestedLoanDays(req.body.loan_days);
  if (duration.error) {
    return res.status(400).json({ message: duration.error });
  }

  run(
    'INSERT INTO queues (book_id, user_id, loan_days) VALUES (?, ?, ?)',
    bookId,
    req.user.id,
    duration.days,
  );
  return res.status(201).json({
    message: 'Berhasil masuk daftar antrean. Sistem akan memprioritaskan Anda saat buku tersedia.',
    position: queuePosition(bookId, req.user.id),
    loan_days: duration.days,
  });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const queue = get('SELECT * FROM queues WHERE id = ?', id);
  if (!queue) return res.status(404).json({ message: 'Antrean tidak ditemukan.' });
  if (req.user.role !== 'admin' && queue.user_id !== req.user.id) {
    return res.status(403).json({ message: 'Anda tidak dapat menghapus antrean ini.' });
  }
  run('DELETE FROM queues WHERE id = ?', id);
  return res.json({ message: 'Antrean berhasil dibatalkan.' });
});

export default router;
