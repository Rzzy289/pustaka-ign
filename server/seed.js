import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COVER_DIR,
  DB_PATH,
  REPORT_DIR,
  all,
  get,
  initSchema,
  run,
  setSettings,
  transaction,
} from './db.js';
import { buildCoverSvg } from './sampleCover.js';
import { writeSampleReportPdf } from './samplePdf.js';
import { todayStr, addDays, formatDateLocal } from './utils.js';

const passwordHashes = {
  admin: bcrypt.hashSync('admin123', 10),
  guru: bcrypt.hashSync('guru123', 10),
  siswa: bcrypt.hashSync('siswa123', 10),
};

const users = [
  {
    identity_number: '198501012010011001',
    full_name: 'Rina Kusumawati, S.Pd.',
    role: 'admin',
    class_major: 'Kepala Perpustakaan',
    password: 'admin123',
    is_active: 1,
  },
  {
    identity_number: '198203152008012004',
    full_name: 'Budi Santoso, S.Kom.',
    role: 'guru',
    class_major: 'Guru RPL',
    password: 'guru123',
    is_active: 1,
  },
  {
    identity_number: '197912042006042003',
    full_name: 'Siti Rahmawati, S.Pd.',
    role: 'guru',
    class_major: 'Guru TKJ',
    password: 'guru123',
    is_active: 1,
  },
  { identity_number: '2024001', full_name: 'Aditya Pratama', role: 'siswa', class_major: 'XI RPL 1' },
  { identity_number: '2024002', full_name: 'Bunga Lestari', role: 'siswa', class_major: 'XI RPL 1' },
  { identity_number: '2024003', full_name: 'Citra Ayu Ningsih', role: 'siswa', class_major: 'XI RPL 2' },
  { identity_number: '2024004', full_name: 'Dimas Saputra', role: 'siswa', class_major: 'XI TKJ 1' },
  { identity_number: '2024005', full_name: 'Eka Putri Maharani', role: 'siswa', class_major: 'XI TKJ 1' },
  { identity_number: '2024006', full_name: 'Fajar Nugroho', role: 'siswa', class_major: 'XI DKV 1' },
  { identity_number: '2024007', full_name: 'Gita Permata Sari', role: 'siswa', class_major: 'XII RPL 1' },
  { identity_number: '2024008', full_name: 'Hendra Wijaya', role: 'siswa', class_major: 'XII TKJ 1' },
  { identity_number: '2024009', full_name: 'Intan Permatasari', role: 'siswa', class_major: 'XII DKV 1' },
  { identity_number: '2024010', full_name: 'Joko Susilo', role: 'siswa', class_major: 'XI RPL 2' },
  { identity_number: '2024011', full_name: 'Kirana Maharani', role: 'siswa', class_major: 'XI TKJ 2' },
  { identity_number: '2024012', full_name: 'Lukman Hakim', role: 'siswa', class_major: 'XII RPL 2' },
  { identity_number: '2024013', full_name: 'Maya Anggraini', role: 'siswa', class_major: 'XII AKL 1' },
  { identity_number: '2024014', full_name: 'Naufal Rizky', role: 'siswa', class_major: 'XII TKJ 2' },
  {
    identity_number: '2023001',
    full_name: 'Rangga Pratama (Alumni)',
    role: 'siswa',
    class_major: 'XII RPL 1',
    password: 'siswa123',
    is_active: 0,
  },
].map((user) => ({
  ...user,
  password: user.password || 'siswa123',
  is_active: user.is_active ?? 1,
}));

const books = [
  {
    book_code: 'BK-001',
    isbn: '978-602-1234-01-8',
    title: 'Pemrograman Web Modern dengan HTML, CSS & JavaScript',
    author: 'Rizky Pratama',
    publisher: 'Informatika',
    publish_year: 2023,
    category: 'Kejuruan IT',
    shelf_location: 'R-01',
    total_stock: 4,
    description:
      'Panduan praktis membangun antarmuka web responsif, mulai dari dasar HTML, tata letak CSS modern, hingga interaksi JavaScript dan konsumsi API.',
  },
  {
    book_code: 'BK-002',
    isbn: '978-602-9876-12-3',
    title: 'Dasar-Dasar Pemrograman Python untuk SMK',
    author: 'Andi Wijaya',
    publisher: 'Elex Media Komputindo',
    publish_year: 2022,
    category: 'Kejuruan IT',
    shelf_location: 'R-01',
    total_stock: 3,
    description:
      'Materi pemrograman Python untuk pemula dengan studi kasus sederhana, latihan logika, dan proyek akhir yang sesuai kebutuhan SMK.',
  },
  {
    book_code: 'BK-003',
    isbn: '978-602-4444-17-1',
    title: 'Administrasi Jaringan Komputer',
    author: 'Iwan Sofana',
    publisher: 'Informatika',
    publish_year: 2021,
    category: 'Kejuruan IT',
    shelf_location: 'R-02',
    total_stock: 3,
    description:
      'Membahas konfigurasi jaringan lokal, subnetting, routing, layanan server, serta dasar keamanan jaringan untuk laboratorium sekolah.',
  },
  {
    book_code: 'BK-004',
    isbn: '978-602-3333-29-4',
    title: 'Basis Data MySQL & Perancangan ERD',
    author: 'Budi Raharjo',
    publisher: 'Andi Offset',
    publish_year: 2022,
    category: 'Kejuruan IT',
    shelf_location: 'R-02',
    total_stock: 4,
    description:
      'Langkah demi langkah merancang basis data relasional, membuat ERD, menulis kueri SQL, dan mengelola data pada MySQL.',
  },
  {
    book_code: 'BK-005',
    isbn: '978-602-2222-41-7',
    title: 'Desain Grafis dengan Adobe Photoshop',
    author: 'Wahyu Setiawan',
    publisher: 'Media Kreatif',
    publish_year: 2023,
    category: 'Kejuruan IT',
    shelf_location: 'R-03',
    total_stock: 3,
    description:
      'Teknik dasar manipulasi foto, komposisi warna, tipografi, dan pembuatan aset visual untuk kebutuhan media digital.',
  },
  {
    book_code: 'BK-006',
    isbn: '978-602-1111-53-0',
    title: 'Matematika untuk SMK Kelas XI',
    author: 'Tim MGMP Matematika',
    publisher: 'Erlangga',
    publish_year: 2022,
    category: 'Buku Pelajaran',
    shelf_location: 'R-04',
    total_stock: 6,
    description:
      'Buku pelajaran matematika kelas XI dengan contoh soal, pembahasan, dan latihan mandiri yang disusun sesuai kurikulum SMK.',
  },
  {
    book_code: 'BK-007',
    isbn: '978-602-6666-64-2',
    title: 'Bahasa Indonesia Tingkat Lanjut',
    author: 'Yulianti, S.Pd.',
    publisher: 'Yrama Widya',
    publish_year: 2021,
    category: 'Buku Pelajaran',
    shelf_location: 'R-04',
    total_stock: 5,
    description:
      'Materi menulis karya ilmiah, teks argumentasi, presentasi, dan keterampilan berbahasa untuk siswa sekolah menengah.',
  },
  {
    book_code: 'BK-008',
    isbn: '978-602-5555-76-5',
    title: 'Buku Ajar Jaringan Dasar',
    author: 'M. Fauzan',
    publisher: 'Erlangga',
    publish_year: 2020,
    category: 'Buku Pelajaran',
    shelf_location: 'R-05',
    total_stock: 4,
    description:
      'Pengantar jaringan komputer, media transmisi, pengalamatan IP, dan praktik konfigurasi perangkat jaringan dasar.',
  },
  {
    book_code: 'BK-009',
    isbn: '978-979-3062-79-2',
    title: 'Laskar Pelangi',
    author: 'Andrea Hirata',
    publisher: 'Bentang Pustaka',
    publish_year: 2005,
    category: 'Fiksi',
    shelf_location: 'F-01',
    total_stock: 2,
    description:
      'Kisah persahabatan dan perjuangan anak-anak Belitung dalam menempuh pendidikan, penuh nilai ketekunan dan harapan.',
  },
  {
    book_code: 'BK-010',
    isbn: '978-979-97312-3-5',
    title: 'Bumi Manusia',
    author: 'Pramoedya Ananta Toer',
    publisher: 'Hasta Mitra',
    publish_year: 1980,
    category: 'Fiksi',
    shelf_location: 'F-01',
    total_stock: 2,
    description:
      'Novel sejarah yang mengangkat pergulatan identitas, pendidikan, dan keadilan pada masa kolonial melalui kisah Minke.',
  },
  {
    book_code: 'BK-011',
    isbn: '978-602-0633-45-1',
    title: 'Atomic Habits',
    author: 'James Clear',
    publisher: 'Gramedia Pustaka Utama',
    publish_year: 2019,
    category: 'Referensi',
    shelf_location: 'F-02',
    total_stock: 2,
    description:
      'Panduan membangun kebiasaan kecil yang berdampak besar melalui sistem, lingkungan, dan perbaikan berkelanjutan.',
  },
  {
    book_code: 'BK-012',
    isbn: '978-979-4076-96-8',
    title: 'Kamus Besar Bahasa Indonesia',
    author: 'Badan Pengembangan Bahasa',
    publisher: 'Balai Pustaka',
    publish_year: 2016,
    category: 'Referensi',
    shelf_location: 'R-06',
    total_stock: 2,
    description:
      'Kamus resmi bahasa Indonesia untuk rujukan penulisan, ejaan, makna kata, dan istilah dalam karya ilmiah.',
  },
  {
    book_code: 'BK-013',
    isbn: '978-602-8888-90-4',
    title: 'Kecerdasan Buatan untuk Pemula',
    author: 'Joko Hartono',
    publisher: 'Informatika',
    publish_year: 2024,
    category: 'Kejuruan IT',
    shelf_location: 'R-03',
    total_stock: 2,
    description:
      'Pengantar konsep kecerdasan buatan, machine learning, dan penerapan sederhana menggunakan tools yang ramah pemula.',
  },
  {
    book_code: 'BK-014',
    isbn: '978-602-7777-18-3',
    title: 'Teknik Dasar Fotografi & Videografi',
    author: 'Rina Artika',
    publisher: 'Media Nusantara',
    publish_year: 2023,
    category: 'Kejuruan IT',
    shelf_location: 'R-03',
    total_stock: 2,
    description:
      'Mengenal kamera, pencahayaan, komposisi, perekaman video, dan alur produksi konten visual dari praproduksi hingga pascaproduksi.',
  },
  {
    book_code: 'BK-015',
    isbn: '978-602-3344-21-9',
    title: 'Buku Saku Keselamatan Kerja (K3)',
    author: 'Dinas Ketenagakerjaan',
    publisher: 'Kementerian Ketenagakerjaan',
    publish_year: 2021,
    category: 'Referensi',
    shelf_location: 'R-06',
    total_stock: 2,
    description:
      'Ringkasan prinsip keselamatan dan kesehatan kerja, prosedur darurat, serta budaya aman di lingkungan kerja.',
  },
  {
    book_code: 'BK-016',
    isbn: '978-602-4455-32-0',
    title: 'Proyek Kreatif Aplikasi Mobile',
    author: 'Dewi Anggraeni',
    publisher: 'Informatika',
    publish_year: 2024,
    category: 'Kejuruan IT',
    shelf_location: 'R-01',
    total_stock: 3,
    description:
      'Panduan membuat aplikasi mobile sederhana dari perancangan antarmuka, pengelolaan data, hingga publikasi aplikasi.',
  },
  {
    book_code: 'BK-017',
    isbn: '978-602-9911-45-7',
    title: 'Ekonomi Bisnis untuk SMK',
    author: 'Tim Cerdas Ekonomi',
    publisher: 'Quadra',
    publish_year: 2022,
    category: 'Buku Pelajaran',
    shelf_location: 'R-05',
    total_stock: 3,
    description:
      'Materi ekonomi bisnis, kewirausahaan, dan pengelolaan usaha kecil yang dilengkapi studi kasus dari lingkungan sekitar.',
  },
].map((book) => ({ ...book, available_stock: book.total_stock }));

const reports = [
  {
    title: 'Rancang Bangun Sistem Informasi Perpustakaan Berbasis Web pada PT Nusantara Digital',
    author_name: 'Fikri Ramadhan',
    graduation_year: 2025,
    major: 'RPL',
    company_name: 'PT Nusantara Digital',
    company_field: 'Web Development',
    supervisor_name: 'Budi Santoso, S.Kom.',
    abstract:
      'Laporan ini membahas perancangan dan pembangunan sistem informasi perpustakaan berbasis web untuk mempermudah pengelolaan katalog, peminjaman, dan pengembalian buku. Sistem dikembangkan menggunakan React, Node.js, dan MySQL dengan pendekatan prototipe yang melibatkan pengguna akhir pada setiap tahap evaluasi.',
  },
  {
    title: 'Implementasi Keamanan Jaringan Menggunakan Firewall pada PT Telkom Akses',
    author_name: 'Salsabila Putri',
    graduation_year: 2025,
    major: 'TKJ',
    company_name: 'PT Telkom Akses',
    company_field: 'Jaringan Komputer',
    supervisor_name: 'Siti Rahmawati, S.Pd.',
    abstract:
      'Kegiatan PKL berfokus pada konfigurasi firewall, pemantauan lalu lintas jaringan, serta dokumentasi prosedur keamanan pada perangkat jaringan kantor. Hasil kegiatan menunjukkan pentingnya pembatasan akses dan pencatatan log untuk menjaga ketersediaan layanan.',
  },
  {
    title: 'Perancangan Identitas Visual dan Konten Media Sosial UMKM Kopi Senja',
    author_name: 'Nadia Aurora',
    graduation_year: 2025,
    major: 'DKV',
    company_name: 'Kopi Senja Creative',
    company_field: 'Desain Grafis & Media Sosial',
    supervisor_name: 'Budi Santoso, S.Kom.',
    abstract:
      'Laporan ini mendokumentasikan proses perancangan identitas visual, pemilihan tipografi dan warna, serta produksi konten media sosial untuk UMKM Kopi Senja. Evaluasi dilakukan melalui masukan pemilik usaha dan pengukuran keterlibatan audiens selama masa PKL.',
  },
  {
    title: 'Pengembangan Dashboard Monitoring Data Pelanggan pada CV Solusi Data',
    author_name: 'Arif Setiawan',
    graduation_year: 2024,
    major: 'RPL',
    company_name: 'CV Solusi Data',
    company_field: 'Data Analytics',
    supervisor_name: 'Budi Santoso, S.Kom.',
    abstract:
      'PKL dilaksanakan dengan membangun dashboard visualisasi data pelanggan menggunakan komponen web interaktif. Laporan mencakup analisis kebutuhan, perancangan basis data, implementasi grafik, serta pengujian kegunaan bersama tim operasional.',
  },
  {
    title: 'Analisis Kinerja Jaringan Lokal di SMK Informatika Global Nusantara',
    author_name: 'Rendy Maulana',
    graduation_year: 2024,
    major: 'TKJ',
    company_name: 'SMK Informatika Global Nusantara',
    company_field: 'Administrasi Jaringan',
    supervisor_name: 'Siti Rahmawati, S.Pd.',
    abstract:
      'Penelitian PKL ini mengukur kualitas jaringan lokal sekolah melalui pengujian bandwidth, latensi, dan kestabilan koneksi pada jam pembelajaran. Rekomendasi perbaikan disusun berdasarkan hasil pengukuran dan kebutuhan laboratorium komputer.',
  },
  {
    title: 'Aplikasi Kasir Berbasis Web untuk Toko Roti Harum',
    author_name: 'Muhammad Iqbal',
    graduation_year: 2024,
    major: 'RPL',
    company_name: 'Toko Roti Harum',
    company_field: 'Web Development',
    supervisor_name: 'Budi Santoso, S.Kom.',
    abstract:
      'Laporan membahas pembuatan aplikasi kasir sederhana untuk mencatat transaksi, mengelola stok bahan, dan membuat laporan penjualan harian. Aplikasi diuji langsung oleh karyawan toko dan disempurnakan berdasarkan masukan pengguna.',
  },
  {
    title: 'Produksi Konten Video Promosi untuk Studio Visual Nusantara',
    author_name: 'Dinda Ayu Lestari',
    graduation_year: 2025,
    major: 'DKV',
    company_name: 'Studio Visual Nusantara',
    company_field: 'Produksi Video & Animasi',
    supervisor_name: 'Budi Santoso, S.Kom.',
    abstract:
      'Kegiatan PKL mencakup penyusunan storyboard, pengambilan gambar, penyuntingan, hingga publikasi video promosi untuk klien studio. Laporan menjelaskan pembagian peran tim produksi dan evaluasi hasil berdasarkan umpan balik klien.',
  },
  {
    title: 'Sistem Monitoring Suhu Server Berbasis IoT di PT Cloud Center Indonesia',
    author_name: 'Yoga Pratama',
    graduation_year: 2025,
    major: 'TKJ',
    company_name: 'PT Cloud Center Indonesia',
    company_field: 'Internet of Things',
    supervisor_name: 'Siti Rahmawati, S.Pd.',
    abstract:
      'Laporan ini mendeskripsikan perakitan sensor suhu, pemrograman mikrokontroler, dan pengiriman data ke dashboard monitoring. Sistem diuji pada ruang server mini dan mampu memberikan peringatan dini ketika suhu melewati ambang batas.',
  },
  {
    title: 'Digitalisasi Laporan Keuangan UMKM Koperasi Sekolah',
    author_name: 'Sari Wulandari',
    graduation_year: 2024,
    major: 'AKL',
    company_name: 'Koperasi Sekolah IGN',
    company_field: 'Akuntansi & Keuangan',
    supervisor_name: 'Rina Kusumawati, S.Pd.',
    abstract:
      'PKL berfokus pada penyusunan format laporan keuangan digital, pencatatan transaksi, dan rekonsiliasi kas koperasi sekolah. Hasil kegiatan mempercepat penyusunan laporan bulanan dan mengurangi kesalahan pencatatan manual.',
  },
];

function cleanupDirectory(dir) {
  if (!fs.existsSync(dir)) return;
  for (const file of fs.readdirSync(dir)) {
    const target = path.join(dir, file);
    if (fs.statSync(target).isFile()) fs.unlinkSync(target);
  }
}

function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

function dateOffset(days) {
  const [y, m, d] = todayStr().split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return formatDateLocal(date);
}

function insertUser(user) {
  const hash = user.password === 'admin123'
    ? passwordHashes.admin
    : user.password === 'guru123'
      ? passwordHashes.guru
      : passwordHashes.siswa;
  const result = run(
    `INSERT INTO users (identity_number, full_name, role, class_major, password_hash, is_active)
     VALUES (?, ?, ?, ?, ?, ?)`,
    user.identity_number,
    user.full_name,
    user.role,
    user.class_major || null,
    hash,
    user.is_active,
  );
  return Number(result.lastInsertRowid);
}

function insertBorrowing({
  userId,
  bookId,
  status,
  requestedAt = null,
  borrowDate = null,
  dueDate = null,
  returnDate = null,
  loanDays = null,
  fineAmount = 0,
  finePaid = 1,
  createdBy = null,
}) {
  const computedDays =
    loanDays ??
    (borrowDate && dueDate
      ? Math.max(1, Math.round((new Date(`${dueDate}T00:00:00`) - new Date(`${borrowDate}T00:00:00`)) / 86_400_000))
      : 7);
  const result = run(
    `INSERT INTO borrowings
      (user_id, book_id, requested_at, borrow_date, due_date, return_date, loan_days, status, fine_amount, fine_paid, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    userId,
    bookId,
    requestedAt,
    borrowDate,
    dueDate,
    returnDate,
    computedDays,
    status,
    fineAmount,
    finePaid,
    createdBy,
  );
  return Number(result.lastInsertRowid);
}

export function seedDatabase({ reset = false } = {}) {
  initSchema();

  const existing = get('SELECT COUNT(*) AS total FROM users');
  if (!reset && Number(existing?.total || 0) > 0) {
    return { seeded: false, message: 'Database sudah berisi data.' };
  }

  if (reset) {
    transaction(() => {
      run('DELETE FROM free_letters');
      run('DELETE FROM queues');
      run('DELETE FROM borrowings');
      run('DELETE FROM pkl_reports');
      run('DELETE FROM books');
      run('DELETE FROM users');
      run('DELETE FROM settings');
      run("DELETE FROM sqlite_sequence WHERE name IN ('free_letters','queues','borrowings','pkl_reports','books','users')");
    });
    cleanupDirectory(COVER_DIR);
    cleanupDirectory(REPORT_DIR);
  }

  const userIds = {};
  const bookIds = {};
  const reportIds = [];

  transaction(() => {
    setSettings({
      fine_per_day: 1000,
      loan_days: 7,
      max_loans: 2,
      school_name: 'SMK Informatika Global Nusantara',
      school_address: 'Jl. Raya Pendidikan No. 17, Bandung, Jawa Barat 40286',
      school_phone: '(022) 8765-4321',
      school_city: 'Bandung',
      librarian_name: 'Rina Kusumawati, S.Pd.',
      librarian_nip: '198501012010011001',
      headmaster_name: 'Dr. H. Ahmad Fauzi, M.Pd.',
      headmaster_nip: '197001012000031001',
    });

    for (const user of users) {
      userIds[user.identity_number] = insertUser(user);
    }

    for (const book of books) {
      const coverName = `seed-${slugify(book.book_code)}.svg`;
      const coverPath = path.join(COVER_DIR, coverName);
      fs.writeFileSync(coverPath, buildCoverSvg(book), 'utf8');
      const result = run(
        `INSERT INTO books
          (book_code, isbn, title, author, publisher, publish_year, category, shelf_location,
           total_stock, available_stock, cover_path, description)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        book.book_code,
        book.isbn,
        book.title,
        book.author,
        book.publisher,
        book.publish_year,
        book.category,
        book.shelf_location,
        book.total_stock,
        book.total_stock,
        `covers/${coverName}`,
        book.description,
      );
      bookIds[book.book_code] = Number(result.lastInsertRowid);
    }

    for (const report of reports) {
      const filename = `laporan-${report.major.toLowerCase()}-${slugify(report.author_name)}.pdf`;
      const relativePath = `reports/${filename}`;
      const absolutePath = path.join(REPORT_DIR, filename);
      writeSampleReportPdf(absolutePath, report);
      const result = run(
        `INSERT INTO pkl_reports
          (title, author_name, graduation_year, major, company_name, company_field,
           supervisor_name, abstract, file_path, views, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        report.title,
        report.author_name,
        report.graduation_year,
        report.major,
        report.company_name,
        report.company_field,
        report.supervisor_name,
        report.abstract,
        relativePath,
        Math.floor(Math.random() * 80) + 8,
        userIds['198501012010011001'],
      );
      reportIds.push(Number(result.lastInsertRowid));
    }

    const adminId = userIds['198501012010011001'];
    const u = (identity) => userIds[identity];
    const b = (code) => bookIds[code];

    // Active and pending transactions.
    insertBorrowing({
      userId: u('2024003'),
      bookId: b('BK-002'),
      status: 'Dipinjam',
      borrowDate: dateOffset(-3),
      dueDate: dateOffset(4),
      createdBy: adminId,
    });
    insertBorrowing({
      userId: u('2024004'),
      bookId: b('BK-003'),
      status: 'Terlambat',
      borrowDate: dateOffset(-12),
      dueDate: dateOffset(-5),
      createdBy: adminId,
    });
    insertBorrowing({
      userId: u('2024010'),
      bookId: b('BK-012'),
      status: 'Dipinjam',
      borrowDate: dateOffset(-1),
      dueDate: dateOffset(6),
      createdBy: adminId,
    });
    insertBorrowing({
      userId: u('2024011'),
      bookId: b('BK-012'),
      status: 'Dipinjam',
      borrowDate: dateOffset(-4),
      dueDate: dateOffset(3),
      createdBy: adminId,
    });
    insertBorrowing({
      userId: u('2024001'),
      bookId: b('BK-009'),
      status: 'Menunggu Pengambilan',
      requestedAt: dateOffset(-1),
      createdBy: u('2024001'),
    });
    insertBorrowing({
      userId: u('2024002'),
      bookId: b('BK-009'),
      status: 'Dipinjam',
      borrowDate: dateOffset(-2),
      dueDate: dateOffset(5),
      createdBy: adminId,
    });
    insertBorrowing({
      userId: u('2024012'),
      bookId: b('BK-013'),
      status: 'Menunggu Pengambilan',
      requestedAt: dateOffset(-2),
      createdBy: u('2024012'),
    });

    // Returned transactions, including fines.
    insertBorrowing({
      userId: u('2024007'),
      bookId: b('BK-004'),
      status: 'Dikembalikan',
      borrowDate: dateOffset(-30),
      dueDate: dateOffset(-23),
      returnDate: dateOffset(-20),
      fineAmount: 3000,
      finePaid: 0,
      createdBy: adminId,
    });
    insertBorrowing({
      userId: u('2024008'),
      bookId: b('BK-007'),
      status: 'Dikembalikan',
      borrowDate: dateOffset(-45),
      dueDate: dateOffset(-38),
      returnDate: dateOffset(-35),
      fineAmount: 3000,
      finePaid: 1,
      createdBy: adminId,
    });
    insertBorrowing({
      userId: u('2024013'),
      bookId: b('BK-006'),
      status: 'Dikembalikan',
      borrowDate: dateOffset(-20),
      dueDate: dateOffset(-13),
      returnDate: dateOffset(-15),
      fineAmount: 2000,
      finePaid: 0,
      createdBy: adminId,
    });
    insertBorrowing({
      userId: u('2024006'),
      bookId: b('BK-001'),
      status: 'Dikembalikan',
      borrowDate: dateOffset(-15),
      dueDate: dateOffset(-8),
      returnDate: dateOffset(-9),
      fineAmount: 0,
      finePaid: 1,
      createdBy: adminId,
    });

    // Historical data for the six-month trend chart.
    const history = [
      [-165, '2024002', 'BK-006'],
      [-151, '2024005', 'BK-008'],
      [-139, '2024006', 'BK-009'],
      [-126, '2024009', 'BK-010'],
      [-113, '2024001', 'BK-011'],
      [-99, '2024003', 'BK-012'],
      [-87, '2024008', 'BK-013'],
      [-74, '2024010', 'BK-014'],
      [-61, '2024011', 'BK-015'],
      [-48, '2024012', 'BK-016'],
      [-36, '2024013', 'BK-017'],
      [-25, '2024014', 'BK-005'],
      [-16, '2024006', 'BK-003'],
      [-10, '2024010', 'BK-001'],
    ];
    for (const [offset, identity, code] of history) {
      insertBorrowing({
        userId: u(identity),
        bookId: b(code),
        status: 'Dikembalikan',
        borrowDate: dateOffset(offset),
        dueDate: dateOffset(offset + 7),
        returnDate: dateOffset(offset + 5),
        fineAmount: 0,
        finePaid: 1,
        createdBy: adminId,
      });
    }

    // Waiting list for the fully borrowed dictionary and a popular novel.
    run(
      'INSERT INTO queues (book_id, user_id, created_at) VALUES (?, ?, ?)',
      b('BK-012'),
      u('2024005'),
      `${dateOffset(-2)} 09:15:00`,
    );
    run(
      'INSERT INTO queues (book_id, user_id, created_at) VALUES (?, ?, ?)',
      b('BK-012'),
      u('2024009'),
      `${dateOffset(-1)} 10:42:00`,
    );
    run(
      'INSERT INTO queues (book_id, user_id, created_at) VALUES (?, ?, ?)',
      b('BK-009'),
      u('2024014'),
      `${dateOffset(-1)} 13:05:00`,
    );

    // Recalculate availability from active transactions.
    const activeRows = all(
      `SELECT book_id, COUNT(*) AS total
         FROM borrowings
        WHERE status IN ('Menunggu Pengambilan', 'Dipinjam', 'Terlambat')
        GROUP BY book_id`,
    );
    for (const row of activeRows) {
      run(
        'UPDATE books SET available_stock = MAX(0, total_stock - ?) WHERE id = ?',
        Number(row.total),
        Number(row.book_id),
      );
    }

    // A sample free-library letter for an eligible student.
    const now = new Date();
    const romanMonths = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    const letterNumber = `BBP/001/${romanMonths[now.getMonth()]}/${now.getFullYear()}`;
    const snapshot = {
      full_name: 'Fajar Nugroho',
      identity_number: '2024006',
      class_major: 'XI DKV 1',
      role: 'siswa',
      activeLoans: 0,
      unpaidFine: 0,
      purpose: 'Persyaratan pengambilan rapor semester',
    };
    run(
      `INSERT INTO free_letters (user_id, letter_number, verification_code, purpose, snapshot, issued_by, issued_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      u('2024006'),
      letterNumber,
      'BBP-IGN-7K2M9Q',
      snapshot.purpose,
      JSON.stringify(snapshot),
      adminId,
      `${dateOffset(-2)} 09:30:00`,
    );
  });

  return {
    seeded: true,
    counts: {
      users: users.length,
      books: books.length,
      reports: reports.length,
      borrowings: Number(get('SELECT COUNT(*) AS total FROM borrowings')?.total || 0),
      queues: Number(get('SELECT COUNT(*) AS total FROM queues')?.total || 0),
    },
    demoAccounts: [
      { role: 'Admin', identity: '198501012010011001', password: 'admin123' },
      { role: 'Guru', identity: '198203152008012004', password: 'guru123' },
      { role: 'Siswa', identity: '2024001', password: 'siswa123' },
    ],
  };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const reset = process.argv.includes('--reset');
  const result = seedDatabase({ reset });
  console.log(JSON.stringify(result, null, 2));
  console.log(`\nDatabase: ${DB_PATH}`);
  console.log('Akun demo:');
  for (const account of result.demoAccounts || []) {
    console.log(`- ${account.role}: ${account.identity} / ${account.password}`);
  }
}
