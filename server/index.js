import express from 'express';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import {
  COVER_DIR,
  ROOT_DIR,
  createBackup,
  db,
  get,
  initSchema,
  markOverdueBorrowings,
} from './db.js';
import { seedDatabase } from './seed.js';
import authRoutes from './routes/auth.js';
import usersRoutes from './routes/users.js';
import booksRoutes from './routes/books.js';
import borrowingsRoutes from './routes/borrowings.js';
import queuesRoutes from './routes/queues.js';
import reportsRoutes from './routes/reports.js';
import lettersRoutes from './routes/letters.js';
import dashboardRoutes from './routes/dashboard.js';
import settingsRoutes from './routes/settings.js';

initSchema();

if (Number(get('SELECT COUNT(*) AS total FROM users')?.total || 0) === 0) {
  const result = seedDatabase();
  console.log('Database kosong terdeteksi. Data contoh berhasil dimuat.');
  if (result.demoAccounts) {
    for (const account of result.demoAccounts) {
      console.log(`  ${account.role}: ${account.identity} / ${account.password}`);
    }
  }
}

const app = express();
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

app.use(
  '/uploads/covers',
  express.static(COVER_DIR, {
    maxAge: '7d',
    setHeaders(res) {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  }),
);

app.use('/api', (req, res, next) => {
  markOverdueBorrowings();
  next();
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    time: new Date().toISOString(),
    database: {
      users: Number(get('SELECT COUNT(*) AS total FROM users')?.total || 0),
      books: Number(get('SELECT COUNT(*) AS total FROM books')?.total || 0),
      reports: Number(get('SELECT COUNT(*) AS total FROM pkl_reports')?.total || 0),
    },
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/books', booksRoutes);
app.use('/api/borrowings', borrowingsRoutes);
app.use('/api/queues', queuesRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/letters', lettersRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/settings', settingsRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'Endpoint API tidak ditemukan.' });
});

const distDir = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    return res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.type('text/plain').send(
      'API Pustaka SMK Informatika Global Nusantara berjalan.\n' +
        'Jalankan "npm run dev" untuk membuka antarmuka pengembangan, atau "npm run build" lalu "npm start" untuk mode produksi.\n',
    );
  });
}

app.use((req, res) => {
  res.status(404).json({ message: 'Halaman tidak ditemukan.' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error?.name === 'MulterError') {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file terlalu besar. Maksimal 15 MB.'
        : `Gagal mengunggah file: ${error.message}`;
    return res.status(400).json({ message });
  }
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Format permintaan tidak valid.' });
  }
  if (
    error?.message?.includes('PDF') ||
    error?.message?.includes('Sampul') ||
    error?.message?.includes('JPG')
  ) {
    return res.status(400).json({ message: error.message });
  }

  console.error('[server error]', error);
  return res.status(500).json({
    message: 'Terjadi kesalahan pada server. Silakan coba lagi.',
  });
});

const port = Number(process.env.PORT) || 4000;
const server = app.listen(port, () => {
  console.log('');
  console.log('  Pustaka IGN - Sistem Informasi Perpustakaan & Rujukan Laporan PKL');
  console.log(`  API berjalan di http://localhost:${port}`);
  console.log(`  Frontend dev   : http://localhost:5173`);
  console.log('');
});

function scheduleDailyBackup() {
  if (process.env.DISABLE_AUTO_BACKUP === '1') return;
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 2, 0, 0);
  const delay = Math.max(60_000, next.getTime() - now.getTime());
  const timer = setTimeout(() => {
    try {
      const backup = createBackup();
      console.log(`[backup] ${backup.filename} (${(backup.size / 1024).toFixed(1)} KB)`);
    } catch (error) {
      console.error('[backup] gagal:', error.message);
    }
    scheduleDailyBackup();
  }, delay);
  timer.unref?.();
}
scheduleDailyBackup();

function shutdown() {
  server.close(() => {
    try {
      db.close();
    } catch {
      // ignore
    }
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
