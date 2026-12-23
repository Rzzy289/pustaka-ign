import express from 'express';
import { all, get, run } from '../db.js';
import { adminOnly, authRequired } from '../middleware/auth.js';
import {
  ACTIVE_STATUSES,
  hasActiveLoanForBook,
  promoteNextInQueue,
} from '../circulation.js';
import {
  addDays,
  buildCsv,
  cleanString,
  diffDays,
  fineRate,
  getEligibility,
  loanPeriodDays,
  parseRequestedLoanDays,
  toPositiveInt,
  todayStr,
} from '../utils.js';

const router = express.Router();
router.use(authRequired);

function activeEligibilityMessage(eligibility) {
  return eligibility.reasons.join(' ');
}

function validateBorrowTarget(userId, bookId) {
  const user = get('SELECT * FROM users WHERE id = ?', userId);
  if (!user) return { error: 'Anggota tidak ditemukan.', status: 404 };
  if (!user.is_active) return { error: 'Akun anggota sedang tidak aktif.', status: 400 };

  const book = get('SELECT * FROM books WHERE id = ?', bookId);
  if (!book) return { error: 'Buku tidak ditemukan.', status: 404 };

  if (hasActiveLoanForBook(userId, bookId)) {
    return {
      error: 'Anggota sudah memiliki peminjaman atau booking aktif untuk buku ini.',
      status: 409,
    };
  }

  const eligibility = getEligibility(userId);
  if (!eligibility.canBorrow) {
    return {
      error: `Peminjaman tidak dapat diproses. ${activeEligibilityMessage(eligibility)}`,
      status: 400,
      eligibility,
    };
  }

  if (Number(book.available_stock) <= 0) {
    return {
      error: 'Stok buku sedang habis. Anggota dapat masuk daftar antrean.',
      status: 409,
      book,
    };
  }

  return { user, book, eligibility };
}

function borrowSelect() {
  return `SELECT br.*, u.full_name, u.identity_number, u.class_major, u.role AS user_role,
                 b.title, b.book_code, b.author, b.cover_path, b.category,
                 created.full_name AS created_by_name
            FROM borrowings br
            JOIN users u ON u.id = br.user_id
            JOIN books b ON b.id = br.book_id
            LEFT JOIN users created ON created.id = br.created_by`;
}

router.get('/summary', (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const userFilter = isAdmin ? '' : 'AND user_id = ?';
  const params = isAdmin ? [] : [req.user.id];
  const row = get(
    `SELECT
        SUM(CASE WHEN status = 'Menunggu Pengambilan' THEN 1 ELSE 0 END) AS waiting,
        SUM(CASE WHEN status IN ('Dipinjam', 'Terlambat') THEN 1 ELSE 0 END) AS borrowed,
        SUM(CASE WHEN status = 'Terlambat' THEN 1 ELSE 0 END) AS overdue,
        SUM(CASE WHEN status = 'Dipinjam' AND due_date = date('now', 'localtime') THEN 1 ELSE 0 END) AS due_today,
        SUM(CASE WHEN status = 'Dikembalikan' THEN 1 ELSE 0 END) AS returned,
        SUM(CASE WHEN status = 'Dikembalikan'
                  AND strftime('%Y-%m', return_date) = strftime('%Y-%m', 'now', 'localtime')
                 THEN 1 ELSE 0 END) AS returned_this_month,
        SUM(CASE WHEN status = 'Dikembalikan' AND fine_paid = 0 AND fine_amount > 0
                 THEN 1 ELSE 0 END) AS unpaid_fine_count,
        COALESCE(SUM(CASE WHEN status = 'Dikembalikan' AND fine_paid = 0
                          THEN fine_amount ELSE 0 END), 0) AS unpaid_fine_total
       FROM borrowings
      WHERE 1 = 1 ${userFilter}`,
    ...params,
  );
  const queueCount = isAdmin
    ? get("SELECT COUNT(*) AS total FROM queues WHERE status = 'Menunggu'")
    : get(
        "SELECT COUNT(*) AS total FROM queues WHERE status = 'Menunggu' AND user_id = ?",
        req.user.id,
      );

  res.json({
    summary: {
      waiting: Number(row.waiting || 0),
      borrowed: Number(row.borrowed || 0),
      overdue: Number(row.overdue || 0),
      due_today: Number(row.due_today || 0),
      returned: Number(row.returned || 0),
      returned_this_month: Number(row.returned_this_month || 0),
      unpaid_fine_count: Number(row.unpaid_fine_count || 0),
      unpaid_fine_total: Number(row.unpaid_fine_total || 0),
      queues: Number(queueCount?.total || 0),
    },
  });
});

router.get('/export', adminOnly, (req, res) => {
  const from = cleanString(req.query.from, 10);
  const to = cleanString(req.query.to, 10);
  const status = cleanString(req.query.status, 20);

  const conditions = ['1 = 1'];
  const params = [];
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
    conditions.push("date(COALESCE(br.borrow_date, br.requested_at, br.created_at)) >= date(?)");
    params.push(from);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    conditions.push("date(COALESCE(br.borrow_date, br.requested_at, br.created_at)) <= date(?)");
    params.push(to);
  }
  if (status === 'overdue') conditions.push("br.status = 'Terlambat'");
  else if (status === 'active') conditions.push("br.status IN ('Dipinjam', 'Terlambat')");
  else if (status === 'waiting') conditions.push("br.status = 'Menunggu Pengambilan'");
  else if (status === 'returned') conditions.push("br.status = 'Dikembalikan'");

  const rows = all(
    `SELECT br.*, u.full_name, u.identity_number, u.class_major,
            b.title, b.book_code
       FROM borrowings br
       JOIN users u ON u.id = br.user_id
       JOIN books b ON b.id = br.book_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY br.created_at DESC`,
    ...params,
  );

  const csv = buildCsv(
    [
      'No',
      'NIS/NIP',
      'Nama',
      'Kelas/Jurusan',
      'Kode Buku',
      'Judul Buku',
      'Tanggal Pengajuan',
      'Lama Pinjam (Hari)',
      'Tanggal Pinjam',
      'Jatuh Tempo',
      'Tanggal Kembali',
      'Status',
      'Denda',
      'Status Denda',
    ],
    rows.map((row, index) => [
      index + 1,
      row.identity_number,
      row.full_name,
      row.class_major || '',
      row.book_code,
      row.title,
      row.requested_at || '',
      row.loan_days || '',
      row.borrow_date || '',
      row.due_date || '',
      row.return_date || '',
      row.status,
      Number(row.fine_amount || 0),
      Number(row.fine_amount || 0) === 0 ? '-' : row.fine_paid ? 'Lunas' : 'Belum Lunas',
    ]),
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="rekap-sirkulasi-${todayStr()}.csv"`,
  );
  res.send(csv);
});

router.get('/', (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const conditions = [];
  const params = [];

  if (!isAdmin) {
    conditions.push('br.user_id = ?');
    params.push(req.user.id);
  } else {
    const userId = Number(req.query.user_id);
    if (Number.isFinite(userId) && userId > 0) {
      conditions.push('br.user_id = ?');
      params.push(userId);
    }
  }

  const status = cleanString(req.query.status, 30);
  if (status === 'waiting') conditions.push("br.status = 'Menunggu Pengambilan'");
  else if (status === 'active') conditions.push("br.status IN ('Dipinjam', 'Terlambat')");
  else if (status === 'overdue') conditions.push("br.status = 'Terlambat'");
  else if (status === 'returned') conditions.push("br.status = 'Dikembalikan'");
  else if (status === 'cancelled') conditions.push("br.status = 'Dibatalkan'");

  const search = cleanString(req.query.search, 100);
  if (search) {
    conditions.push(
      '(u.full_name LIKE ? OR u.identity_number LIKE ? OR b.title LIKE ? OR b.book_code LIKE ?)',
    );
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }

  const from = cleanString(req.query.from, 10);
  const to = cleanString(req.query.to, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
    conditions.push("date(COALESCE(br.borrow_date, br.requested_at, br.created_at)) >= date(?)");
    params.push(from);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    conditions.push("date(COALESCE(br.borrow_date, br.requested_at, br.created_at)) <= date(?)");
    params.push(to);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = all(
    `${borrowSelect()}
      ${where}
      ORDER BY CASE br.status
                 WHEN 'Terlambat' THEN 0
                 WHEN 'Menunggu Pengambilan' THEN 1
                 WHEN 'Dipinjam' THEN 2
                 WHEN 'Dikembalikan' THEN 3
                 ELSE 4
               END,
               COALESCE(br.due_date, br.requested_at, br.created_at) ASC
      LIMIT 1000`,
    ...params,
  );

  const today = todayStr();
  const borrowings = rows.map((row) => {
    let daysLate = 0;
    let daysLeft = null;
    if (row.due_date) {
      daysLeft = diffDays(today, row.due_date);
      if (row.status === 'Terlambat' || (row.status === 'Dipinjam' && daysLeft < 0)) {
        daysLate = Math.max(0, diffDays(row.due_date, today));
      }
    }
    return {
      ...row,
      fine_paid: Boolean(row.fine_paid),
      days_late: daysLate,
      days_left: daysLeft,
      is_overdue: row.status === 'Terlambat' || daysLate > 0,
    };
  });

  res.json({ borrowings });
});

router.post('/booking', (req, res) => {
  if (req.user.role === 'admin') {
    return res.status(400).json({ message: 'Admin tidak dapat mengajukan booking pribadi.' });
  }
  const bookId = Number(req.body.book_id);
  const duration = parseRequestedLoanDays(req.body.loan_days);
  if (duration.error) {
    return res.status(400).json({ message: duration.error });
  }

  const check = validateBorrowTarget(req.user.id, bookId);
  if (check.error) return res.status(check.status).json({ message: check.error });

  const decrement = run(
    'UPDATE books SET available_stock = available_stock - 1 WHERE id = ? AND available_stock > 0',
    bookId,
  );
  if (Number(decrement.changes) === 0) {
    return res.status(409).json({ message: 'Stok buku baru saja habis. Silakan masuk antrean.' });
  }

  const timestamp = `${todayStr()} ${new Date().toTimeString().slice(0, 8)}`;
  const result = run(
    `INSERT INTO borrowings (user_id, book_id, requested_at, loan_days, status, fine_paid, created_by)
     VALUES (?, ?, ?, ?, 'Menunggu Pengambilan', 1, ?)`,
    req.user.id,
    bookId,
    timestamp,
    duration.days,
    req.user.id,
  );

  return res.status(201).json({
    message:
      `Booking berhasil untuk ${duration.days} hari. Silakan ambil buku di meja perpustakaan maksimal 2 hari kerja.`,
    id: Number(result.lastInsertRowid),
    loan_days: duration.days,
  });
});

router.post('/', adminOnly, (req, res) => {
  const userId = Number(req.body.user_id);
  const bookId = Number(req.body.book_id);
  if (!userId || !bookId) {
    return res.status(400).json({ message: 'Anggota dan buku wajib dipilih.' });
  }

  const duration = parseRequestedLoanDays(req.body.loan_days);
  if (duration.error) {
    return res.status(400).json({ message: duration.error });
  }

  const check = validateBorrowTarget(userId, bookId);
  if (check.error) return res.status(check.status).json({ message: check.error });

  const loanDays = duration.days;
  const borrowDate = todayStr();
  const dueDate = addDays(borrowDate, loanDays);

  const decrement = run(
    'UPDATE books SET available_stock = available_stock - 1 WHERE id = ? AND available_stock > 0',
    bookId,
  );
  if (Number(decrement.changes) === 0) {
    return res.status(409).json({ message: 'Stok buku baru saja habis.' });
  }

  const timestamp = `${borrowDate} ${new Date().toTimeString().slice(0, 8)}`;
  const result = run(
    `INSERT INTO borrowings
      (user_id, book_id, requested_at, borrow_date, due_date, loan_days, status, fine_paid, created_by)
     VALUES (?, ?, ?, ?, ?, ?, 'Dipinjam', 1, ?)`,
    userId,
    bookId,
    timestamp,
    borrowDate,
    dueDate,
    loanDays,
    req.user.id,
  );

  return res.status(201).json({
    message: `Peminjaman ${loanDays} hari dicatat. Jatuh tempo ${dueDate}.`,
    id: Number(result.lastInsertRowid),
    loan_days: loanDays,
  });
});

router.post('/:id/pickup', adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const borrowing = get('SELECT * FROM borrowings WHERE id = ?', id);
  if (!borrowing) return res.status(404).json({ message: 'Transaksi tidak ditemukan.' });
  if (borrowing.status !== 'Menunggu Pengambilan') {
    return res.status(400).json({ message: 'Transaksi ini bukan booking yang menunggu pengambilan.' });
  }

  const borrowDate = todayStr();
  const loanDays = toPositiveInt(borrowing.loan_days, loanPeriodDays());
  const dueDate = addDays(borrowDate, loanDays);
  run(
    `UPDATE borrowings
        SET status = 'Dipinjam', borrow_date = ?, due_date = ?, loan_days = ?
      WHERE id = ?`,
    borrowDate,
    dueDate,
    loanDays,
    id,
  );

  return res.json({
    message: `Buku diserahkan untuk ${loanDays} hari. Jatuh tempo ${dueDate}.`,
    due_date: dueDate,
    loan_days: loanDays,
  });
});

router.post('/:id/return', adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const borrowing = get('SELECT * FROM borrowings WHERE id = ?', id);
  if (!borrowing) return res.status(404).json({ message: 'Transaksi tidak ditemukan.' });
  if (!['Dipinjam', 'Terlambat'].includes(borrowing.status)) {
    return res.status(400).json({ message: 'Transaksi ini tidak sedang dalam status dipinjam.' });
  }

  const returnDate = todayStr();
  const daysLate = borrowing.due_date
    ? Math.max(0, diffDays(borrowing.due_date, returnDate))
    : 0;
  const fine = daysLate * fineRate();

  run(
    `UPDATE borrowings
        SET status = 'Dikembalikan', return_date = ?, fine_amount = ?, fine_paid = ?
      WHERE id = ?`,
    returnDate,
    fine,
    fine > 0 ? 0 : 1,
    id,
  );
  run('UPDATE books SET available_stock = available_stock + 1 WHERE id = ?', borrowing.book_id);

  const promotion = promoteNextInQueue(borrowing.book_id);

  return res.json({
    message:
      fine > 0
        ? `Buku dikembalikan. Terlambat ${daysLate} hari dengan denda Rp${fine.toLocaleString('id-ID')}.`
        : 'Buku dikembalikan tepat waktu. Tidak ada denda.',
    fine_amount: fine,
    days_late: daysLate,
    promoted: promotion.promoted,
    promoted_to: promotion.fullName || null,
  });
});

router.post('/:id/pay-fine', adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const borrowing = get('SELECT * FROM borrowings WHERE id = ?', id);
  if (!borrowing) return res.status(404).json({ message: 'Transaksi tidak ditemukan.' });
  if (borrowing.status !== 'Dikembalikan' || !borrowing.fine_amount) {
    return res.status(400).json({ message: 'Transaksi ini tidak memiliki denda.' });
  }
  if (borrowing.fine_paid) {
    return res.status(400).json({ message: 'Denda sudah lunas.' });
  }

  run('UPDATE borrowings SET fine_paid = 1 WHERE id = ?', id);
  return res.json({
    message: `Denda Rp${Number(borrowing.fine_amount).toLocaleString('id-ID')} ditandai lunas.`,
  });
});

router.post('/:id/cancel', (req, res) => {
  const id = Number(req.params.id);
  const borrowing = get('SELECT * FROM borrowings WHERE id = ?', id);
  if (!borrowing) return res.status(404).json({ message: 'Transaksi tidak ditemukan.' });
  if (req.user.role !== 'admin' && borrowing.user_id !== req.user.id) {
    return res.status(403).json({ message: 'Anda tidak dapat membatalkan transaksi ini.' });
  }
  if (borrowing.status !== 'Menunggu Pengambilan') {
    return res.status(400).json({ message: 'Hanya booking yang belum diambil yang dapat dibatalkan.' });
  }

  run("UPDATE borrowings SET status = 'Dibatalkan' WHERE id = ?", id);
  run('UPDATE books SET available_stock = available_stock + 1 WHERE id = ?', borrowing.book_id);
  const promotion = promoteNextInQueue(borrowing.book_id);

  return res.json({
    message: 'Booking berhasil dibatalkan.',
    promoted: promotion.promoted,
    promoted_to: promotion.fullName || null,
  });
});

export { ACTIVE_STATUSES };
export default router;
