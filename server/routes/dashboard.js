import express from 'express';
import { all, get } from '../db.js';
import { authRequired } from '../middleware/auth.js';
import { queuePosition } from '../circulation.js';
import { diffDays, getEligibility, majorFromClass, todayStr } from '../utils.js';

const router = express.Router();
router.use(authRequired);

const monthNames = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function buildTrend() {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      label: `${monthNames[date.getMonth()]} ${String(date.getFullYear()).slice(2)}`,
      total: 0,
    });
  }

  const rows = all(
    `SELECT strftime('%Y-%m', COALESCE(borrow_date, requested_at, created_at)) AS month,
            COUNT(*) AS total
       FROM borrowings
      WHERE status <> 'Dibatalkan'
        AND date(COALESCE(borrow_date, requested_at, created_at)) >=
            date('now', 'localtime', 'start of month', '-5 months')
      GROUP BY month`,
  );
  const map = new Map(rows.map((row) => [row.month, Number(row.total)]));
  return months.map((month) => ({ ...month, total: map.get(month.key) || 0 }));
}

function adminDashboard() {
  const today = todayStr();
  const metrics = get(
    `SELECT
       (SELECT COUNT(*) FROM books) AS titles,
       (SELECT COALESCE(SUM(total_stock), 0) FROM books) AS copies,
       (SELECT COALESCE(SUM(available_stock), 0) FROM books) AS available,
       (SELECT COUNT(*) FROM borrowings WHERE status IN ('Dipinjam', 'Terlambat')) AS borrowed,
       (SELECT COUNT(*) FROM borrowings WHERE status = 'Menunggu Pengambilan') AS waiting,
       (SELECT COUNT(*) FROM borrowings WHERE status = 'Terlambat') AS overdue,
       (SELECT COUNT(*) FROM borrowings WHERE due_date = ? AND status IN ('Dipinjam', 'Terlambat')) AS due_today,
       (SELECT COUNT(*) FROM borrowings
         WHERE status = 'Dikembalikan'
           AND strftime('%Y-%m', return_date) = strftime('%Y-%m', 'now', 'localtime')) AS returned_month,
       (SELECT COALESCE(SUM(fine_amount), 0) FROM borrowings
         WHERE status = 'Dikembalikan' AND fine_paid = 0) AS unpaid_fine,
       (SELECT COUNT(*) FROM users WHERE is_active = 1) AS active_users,
       (SELECT COUNT(*) FROM users WHERE role = 'siswa' AND is_active = 1) AS students,
       (SELECT COUNT(*) FROM pkl_reports) AS reports,
       (SELECT COALESCE(SUM(views), 0) FROM pkl_reports) AS report_views,
       (SELECT COUNT(*) FROM queues WHERE status = 'Menunggu') AS queues`,
    today,
  );

  const categories = all(
    `SELECT category AS name, COUNT(*) AS titles,
            COALESCE(SUM(total_stock), 0) AS copies
       FROM books
      GROUP BY category
      ORDER BY copies DESC`,
  );

  const dueToday = all(
    `SELECT br.id, br.due_date, br.status, u.full_name, u.identity_number, u.class_major,
            b.title, b.book_code
       FROM borrowings br
       JOIN users u ON u.id = br.user_id
       JOIN books b ON b.id = br.book_id
      WHERE br.due_date = ?
        AND br.status IN ('Dipinjam', 'Terlambat')
      ORDER BY u.full_name`,
    today,
  );

  const recent = all(
    `SELECT br.id, br.status, br.requested_at, br.borrow_date, br.due_date, br.return_date,
            br.fine_amount, u.full_name, u.identity_number, b.title, b.book_code
       FROM borrowings br
       JOIN users u ON u.id = br.user_id
       JOIN books b ON b.id = br.book_id
      ORDER BY br.created_at DESC, br.id DESC
      LIMIT 8`,
  );

  const topBooks = all(
    `SELECT b.title, b.author, b.book_code, b.cover_path, COUNT(br.id) AS total
       FROM borrowings br
       JOIN books b ON b.id = br.book_id
      WHERE br.status <> 'Dibatalkan'
      GROUP BY b.id
      ORDER BY total DESC, b.title
      LIMIT 5`,
  );

  const waitingList = all(
    `SELECT br.id, br.requested_at, u.full_name, u.identity_number, b.title, b.book_code
       FROM borrowings br
       JOIN users u ON u.id = br.user_id
       JOIN books b ON b.id = br.book_id
      WHERE br.status = 'Menunggu Pengambilan'
      ORDER BY br.requested_at ASC
      LIMIT 5`,
  );

  const queueList = all(
    `SELECT q.id, q.created_at, u.full_name, u.identity_number, b.title, b.book_code
       FROM queues q
       JOIN users u ON u.id = q.user_id
       JOIN books b ON b.id = q.book_id
      WHERE q.status = 'Menunggu'
      ORDER BY q.created_at ASC
      LIMIT 5`,
  );

  const popularReports = all(
    `SELECT id, title, author_name, major, company_name, views
       FROM pkl_reports
      ORDER BY views DESC
      LIMIT 4`,
  );

  return {
    metrics: {
      titles: Number(metrics.titles || 0),
      copies: Number(metrics.copies || 0),
      available: Number(metrics.available || 0),
      borrowed: Number(metrics.borrowed || 0),
      waiting: Number(metrics.waiting || 0),
      overdue: Number(metrics.overdue || 0),
      dueToday: Number(metrics.due_today || 0),
      returnedMonth: Number(metrics.returned_month || 0),
      unpaidFine: Number(metrics.unpaid_fine || 0),
      activeUsers: Number(metrics.active_users || 0),
      students: Number(metrics.students || 0),
      reports: Number(metrics.reports || 0),
      reportViews: Number(metrics.report_views || 0),
      queues: Number(metrics.queues || 0),
    },
    trend: buildTrend(),
    categories,
    dueToday,
    recent,
    topBooks,
    waitingList,
    queueList,
    popularReports,
    today,
  };
}

function userDashboard(user) {
  const eligibility = getEligibility(user.id);
  const today = todayStr();
  const major = majorFromClass(user.class_major);

  const activeLoans = all(
    `SELECT br.id, br.status, br.requested_at, br.borrow_date, br.due_date, br.loan_days, br.fine_amount,
            b.id AS book_id, b.title, b.author, b.book_code, b.cover_path
       FROM borrowings br
       JOIN books b ON b.id = br.book_id
      WHERE br.user_id = ?
        AND br.status IN ('Menunggu Pengambilan', 'Dipinjam', 'Terlambat')
      ORDER BY br.due_date IS NULL DESC, br.due_date ASC`,
    user.id,
  ).map((row) => ({
    ...row,
    days_left: row.due_date ? diffDays(today, row.due_date) : null,
    is_overdue: row.status === 'Terlambat',
  }));

  const history = all(
    `SELECT br.id, br.status, br.borrow_date, br.due_date, br.return_date,
            br.fine_amount, br.fine_paid, b.title, b.author, b.book_code
       FROM borrowings br
       JOIN books b ON b.id = br.book_id
      WHERE br.user_id = ? AND br.status IN ('Dikembalikan', 'Dibatalkan')
      ORDER BY COALESCE(br.return_date, br.requested_at, br.created_at) DESC
      LIMIT 6`,
    user.id,
  );

  const queues = all(
    `SELECT q.id, q.loan_days, q.created_at, b.id AS book_id, b.title, b.author, b.book_code, b.cover_path,
            b.available_stock
       FROM queues q
       JOIN books b ON b.id = q.book_id
      WHERE q.user_id = ? AND q.status = 'Menunggu'
      ORDER BY q.created_at ASC`,
    user.id,
  ).map((row) => ({ ...row, position: queuePosition(row.book_id, user.id) }));

  let recommendedReports = [];
  if (major) {
    recommendedReports = all(
      `SELECT id, title, author_name, graduation_year, major, company_name, company_field, views
         FROM pkl_reports
        WHERE major = ?
        ORDER BY graduation_year DESC, views DESC
        LIMIT 3`,
      major,
    );
  }
  if (recommendedReports.length < 3) {
    const filler = all(
      `SELECT id, title, author_name, graduation_year, major, company_name, company_field, views
         FROM pkl_reports
        WHERE id NOT IN (${recommendedReports.map(() => '?').join(',') || '0'})
        ORDER BY views DESC
        LIMIT ?`,
      ...recommendedReports.map((r) => r.id),
      3 - recommendedReports.length,
    );
    recommendedReports = [...recommendedReports, ...filler];
  }

  const newestBooks = all(
    `SELECT id, title, author, category, cover_path, available_stock, total_stock
       FROM books
      ORDER BY created_at DESC, id DESC
      LIMIT 4`,
  );

  const historyCount = get(
    'SELECT COUNT(*) AS total FROM borrowings WHERE user_id = ? AND status = ?',
    user.id,
    'Dikembalikan',
  );

  return {
    eligibility,
    major,
    activeLoans,
    history,
    queues,
    recommendedReports,
    newestBooks,
    today,
    metrics: {
      active: activeLoans.length,
      waiting: activeLoans.filter((loan) => loan.status === 'Menunggu Pengambilan').length,
      history: Number(historyCount?.total || 0),
      queues: queues.length,
      unpaidFine: eligibility.unpaidFine,
      canRequestLetter:
        eligibility.activeLoans === 0 &&
        eligibility.unpaidFine === 0 &&
        eligibility.overdue === 0,
    },
  };
}

router.get('/', (req, res) => {
  if (req.user.role === 'admin') {
    return res.json({ role: 'admin', ...adminDashboard() });
  }
  return res.json({ role: req.user.role, ...userDashboard(req.user) });
});

export default router;
