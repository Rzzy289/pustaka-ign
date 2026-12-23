import { all, get, run } from './db.js';
import { getEligibility, todayStr } from './utils.js';

export const ACTIVE_STATUSES = "('Menunggu Pengambilan', 'Dipinjam', 'Terlambat')";

export function hasActiveLoanForBook(userId, bookId) {
  return get(
    `SELECT id FROM borrowings
      WHERE user_id = ? AND book_id = ? AND status IN ${ACTIVE_STATUSES}
      LIMIT 1`,
    userId,
    bookId,
  );
}

export function promoteNextInQueue(bookId) {
  const book = get('SELECT * FROM books WHERE id = ?', bookId);
  if (!book || Number(book.available_stock) <= 0) {
    return { promoted: false, reason: 'Stok belum tersedia.' };
  }

  const waiting = all(
    `SELECT q.id, q.user_id, q.loan_days, q.created_at, u.is_active, u.full_name
       FROM queues q
       JOIN users u ON u.id = q.user_id
      WHERE q.book_id = ? AND q.status = 'Menunggu'
      ORDER BY q.created_at ASC, q.id ASC`,
    bookId,
  );

  for (const entry of waiting) {
    if (!entry.is_active) continue;

    const eligibility = getEligibility(entry.user_id);
    if (!eligibility.canBorrow) continue;

    if (hasActiveLoanForBook(entry.user_id, bookId)) {
      run('DELETE FROM queues WHERE id = ?', entry.id);
      continue;
    }

    const decrement = run(
      'UPDATE books SET available_stock = available_stock - 1 WHERE id = ? AND available_stock > 0',
      bookId,
    );

    if (Number(decrement.changes) === 0) {
      return { promoted: false, reason: 'Stok habis.' };
    }

    const loanDays = entry.loan_days ? Number(entry.loan_days) : null;
    run(
      `INSERT INTO borrowings (user_id, book_id, requested_at, loan_days, status, fine_paid)
       VALUES (?, ?, ?, ?, 'Menunggu Pengambilan', 1)`,
      entry.user_id,
      bookId,
      `${todayStr()} ${new Date().toTimeString().slice(0, 8)}`,
      loanDays,
    );
    run('DELETE FROM queues WHERE id = ?', entry.id);

    return {
      promoted: true,
      userId: entry.user_id,
      fullName: entry.full_name,
    };
  }

  return { promoted: false, reason: 'Tidak ada anggota antrean yang memenuhi syarat.' };
}

export function queuePosition(bookId, userId) {
  const row = get(
    `SELECT id, created_at FROM queues
      WHERE book_id = ? AND user_id = ? AND status = 'Menunggu'`,
    bookId,
    userId,
  );
  if (!row) return null;
  const count = get(
    `SELECT COUNT(*) AS total FROM queues
      WHERE book_id = ? AND status = 'Menunggu'
        AND (created_at < ? OR (created_at = ? AND id <= ?))`,
    bookId,
    row.created_at,
    row.created_at,
    row.id,
  );
  return Number(count?.total || 0);
}
