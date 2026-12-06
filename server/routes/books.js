import express from 'express';
import { all, get, run } from '../db.js';
import { adminOnly, authRequired } from '../middleware/auth.js';
import { removeFileQuietly, removeUploadByRelativePath, upload } from '../upload.js';
import { queuePosition, promoteNextInQueue } from '../circulation.js';
import { cleanString, toInt, validateUploadedFile } from '../utils.js';

const router = express.Router();
router.use(authRequired);

function parseBook(body) {
  const bookCode = cleanString(body.book_code, 30).toUpperCase();
  const title = cleanString(body.title, 200);
  const author = cleanString(body.author, 120);
  const category = cleanString(body.category, 60);
  const totalStock = toInt(body.total_stock, 0);

  if (bookCode.length < 2) return { error: 'Kode buku minimal 2 karakter.' };
  if (title.length < 2) return { error: 'Judul buku minimal 2 karakter.' };
  if (author.length < 2) return { error: 'Nama penulis minimal 2 karakter.' };
  if (!category) return { error: 'Kategori wajib dipilih.' };
  if (totalStock < 0 || totalStock > 9999) {
    return { error: 'Stok total harus bernilai antara 0 dan 9999.' };
  }

  const publishYear = cleanString(body.publish_year, 4)
    ? toInt(body.publish_year, 0)
    : null;
  if (publishYear && (publishYear < 1900 || publishYear > 2100)) {
    return { error: 'Tahun terbit tidak valid.' };
  }

  return {
    data: {
      bookCode,
      isbn: cleanString(body.isbn, 30),
      title,
      author,
      publisher: cleanString(body.publisher, 120),
      publishYear,
      category,
      shelfLocation: cleanString(body.shelf_location, 40),
      totalStock,
      description: cleanString(body.description, 2000),
    },
  };
}

function cleanupUploadedFile(file) {
  if (file) removeFileQuietly(file.path);
}

router.get('/meta', (req, res) => {
  const categories = all(
    `SELECT category AS name, COUNT(*) AS titles,
            COALESCE(SUM(total_stock), 0) AS total_stock,
            COALESCE(SUM(available_stock), 0) AS available_stock
       FROM books
      GROUP BY category
      ORDER BY category`,
  );
  const stats = get(
    `SELECT COUNT(*) AS titles,
            COALESCE(SUM(total_stock), 0) AS total_stock,
            COALESCE(SUM(available_stock), 0) AS available_stock
       FROM books`,
  );
  res.json({
    categories,
    stats: {
      ...stats,
      borrowed: Number(stats.total_stock) - Number(stats.available_stock),
    },
  });
});

router.get('/', (req, res) => {
  const search = cleanString(req.query.search, 100);
  const category = cleanString(req.query.category, 60);
  const availability = cleanString(req.query.availability, 20);

  const conditions = [];
  const params = [req.user.id];
  if (search) {
    conditions.push(
      '(b.title LIKE ? OR b.author LIKE ? OR b.isbn LIKE ? OR b.book_code LIKE ? OR b.publisher LIKE ?)',
    );
    const term = `%${search}%`;
    params.push(term, term, term, term, term);
  }
  if (category) {
    conditions.push('b.category = ?');
    params.push(category);
  }
  if (availability === 'available') conditions.push('b.available_stock > 0');
  if (availability === 'empty') conditions.push('b.available_stock <= 0');

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const books = all(
    `SELECT b.*,
            (SELECT COUNT(*) FROM queues q
              WHERE q.book_id = b.id AND q.status = 'Menunggu') AS queue_count,
            (SELECT COUNT(*) FROM queues q
              WHERE q.book_id = b.id AND q.status = 'Menunggu' AND q.user_id = ?) AS my_queue
       FROM books b
       ${where}
      ORDER BY b.title COLLATE NOCASE ASC`,
    ...params,
  );

  res.json({
    books: books.map((book) => ({ ...book, is_queued: Boolean(book.my_queue) })),
  });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const book = get(
    `SELECT b.*,
            (SELECT COUNT(*) FROM queues q
              WHERE q.book_id = b.id AND q.status = 'Menunggu') AS queue_count,
            (SELECT COUNT(*) FROM borrowings b2
              WHERE b2.book_id = b.id
                AND b2.status IN ('Menunggu Pengambilan', 'Dipinjam', 'Terlambat')) AS active_loans
       FROM books b WHERE b.id = ?`,
    id,
  );
  if (!book) return res.status(404).json({ message: 'Buku tidak ditemukan.' });

  const myQueue = get(
    "SELECT id FROM queues WHERE book_id = ? AND user_id = ? AND status = 'Menunggu'",
    id,
    req.user.id,
  );

  let queue = [];
  if (req.user.role === 'admin') {
    queue = all(
      `SELECT q.id, q.created_at, u.full_name, u.identity_number, u.class_major
         FROM queues q JOIN users u ON u.id = q.user_id
        WHERE q.book_id = ? AND q.status = 'Menunggu'
        ORDER BY q.created_at ASC, q.id ASC`,
      id,
    );
  }

  return res.json({
    book: {
      ...book,
      is_queued: Boolean(myQueue),
      my_queue_id: myQueue?.id || null,
    },
    my_queue_position: queuePosition(id, req.user.id),
    queue,
  });
});

router.post('/', adminOnly, upload.single('cover'), (req, res) => {
  const payload = parseBook(req.body);
  if (payload.error) {
    cleanupUploadedFile(req.file);
    return res.status(400).json({ message: payload.error });
  }
  const { data } = payload;

  if (get('SELECT id FROM books WHERE book_code = ?', data.bookCode)) {
    cleanupUploadedFile(req.file);
    return res.status(409).json({ message: 'Kode buku sudah digunakan.' });
  }

  let coverPath = null;
  if (req.file) {
    if (req.file.size > 2 * 1024 * 1024) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({ message: 'Ukuran sampul maksimal 2 MB.' });
    }
    const validation = validateUploadedFile(req.file, 'image');
    if (!validation.ok) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({ message: validation.message });
    }
    coverPath = `covers/${req.file.filename}`;
  }

  const result = run(
    `INSERT INTO books
      (book_code, isbn, title, author, publisher, publish_year, category, shelf_location,
       total_stock, available_stock, cover_path, description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    data.bookCode,
    data.isbn,
    data.title,
    data.author,
    data.publisher,
    data.publishYear,
    data.category,
    data.shelfLocation,
    data.totalStock,
    data.totalStock,
    coverPath,
    data.description,
  );

  return res.status(201).json({
    message: 'Buku berhasil ditambahkan.',
    id: Number(result.lastInsertRowid),
  });
});

router.put('/:id', adminOnly, upload.single('cover'), (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM books WHERE id = ?', id);
  if (!existing) {
    cleanupUploadedFile(req.file);
    return res.status(404).json({ message: 'Buku tidak ditemukan.' });
  }

  const payload = parseBook({
    ...req.body,
    total_stock: req.body.total_stock ?? existing.total_stock,
  });
  if (payload.error) {
    cleanupUploadedFile(req.file);
    return res.status(400).json({ message: payload.error });
  }
  const { data } = payload;

  if (get('SELECT id FROM books WHERE book_code = ? AND id <> ?', data.bookCode, id)) {
    cleanupUploadedFile(req.file);
    return res.status(409).json({ message: 'Kode buku sudah digunakan buku lain.' });
  }

  const activeRow = get(
    `SELECT COUNT(*) AS total FROM borrowings
      WHERE book_id = ?
        AND status IN ('Menunggu Pengambilan', 'Dipinjam', 'Terlambat')`,
    id,
  );
  const activeCount = Number(activeRow?.total || 0);
  if (data.totalStock < activeCount) {
    cleanupUploadedFile(req.file);
    return res.status(400).json({
      message: `Stok total tidak boleh lebih kecil dari jumlah salinan aktif (${activeCount}).`,
    });
  }

  let coverPath = existing.cover_path;
  if (req.file) {
    if (req.file.size > 2 * 1024 * 1024) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({ message: 'Ukuran sampul maksimal 2 MB.' });
    }
    const validation = validateUploadedFile(req.file, 'image');
    if (!validation.ok) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({ message: validation.message });
    }
    coverPath = `covers/${req.file.filename}`;
  }

  run(
    `UPDATE books
        SET book_code = ?, isbn = ?, title = ?, author = ?, publisher = ?, publish_year = ?,
            category = ?, shelf_location = ?, total_stock = ?, available_stock = ?,
            cover_path = ?, description = ?
      WHERE id = ?`,
    data.bookCode,
    data.isbn,
    data.title,
    data.author,
    data.publisher,
    data.publishYear,
    data.category,
    data.shelfLocation,
    data.totalStock,
    data.totalStock - activeCount,
    coverPath,
    data.description,
    id,
  );

  if (req.file && existing.cover_path) {
    removeUploadByRelativePath(existing.cover_path);
  }

  // When stock is added while readers are waiting, serve the queue immediately.
  let guard = 0;
  while (guard < 100) {
    const current = get('SELECT available_stock FROM books WHERE id = ?', id);
    if (Number(current?.available_stock || 0) <= 0) break;
    const promotion = promoteNextInQueue(id);
    if (!promotion.promoted) break;
    guard += 1;
  }

  return res.json({ message: 'Data buku berhasil diperbarui.' });
});

router.delete('/:id', adminOnly, (req, res) => {
  const id = Number(req.params.id);
  const book = get('SELECT * FROM books WHERE id = ?', id);
  if (!book) return res.status(404).json({ message: 'Buku tidak ditemukan.' });

  const history = get('SELECT COUNT(*) AS total FROM borrowings WHERE book_id = ?', id);
  if (Number(history?.total || 0) > 0) {
    return res.status(409).json({
      message:
        'Buku tidak dapat dihapus karena memiliki riwayat peminjaman. Gunakan stok 0 atau arsipkan koleksi.',
    });
  }

  run('DELETE FROM books WHERE id = ?', id);
  removeUploadByRelativePath(book.cover_path);
  return res.json({ message: 'Buku berhasil dihapus.' });
});

export default router;
