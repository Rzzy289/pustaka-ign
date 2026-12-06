# Product Requirements Document (PRD)
## Sistem Informasi Perpustakaan dan Rujukan Laporan PKL Berbasis Web

---

## 1. Informasi Umum & Tujuan Produk

| Atribut | Detail Spesifikasi |
|---|---|
| **Nama Produk** | Sistem Informasi Perpustakaan dan Rujukan Laporan PKL Berbasis Web |
| **Instansi Target** | SMK Informatika Global Nusantara |
| **Platform** | Aplikasi Web Responsif (Desktop & Mobile Browser) |
| **Tech Stack** | Frontend: **React** \| Backend: **Node.js** \| Database: **SQLite** |
| **Role Pengguna** | **Admin** (Pustakawan / Staf Perpustakaan) dan **User** (Siswa & Guru) |

### Latar Belakang & Tujuan
Pengelolaan sirkulasi buku fisik di perpustakaan sekolah serta arsip laporan Praktik Kerja Lapangan (PKL) sering kali masih dicatat secara manual di buku induk atau tersebar dalam berkas fisik yang sulit dicari. Sistem ini bertujuan memusatkan pencatatan peminjaman-pengembalian buku secara akurat sekaligus menyediakan repositori digital terkurasi agar siswa kelas XI dan XII memiliki rujukan resmi dalam menyusun laporan PKL sesuai kompetensi keahlian mereka.

---

## 2. Pembagian Role & Hak Akses (RBAC)

| Aspek | Admin (Pustakawan / Koordinator) | User (Siswa & Guru) |
|---|---|---|
| **Identitas Login** | Username / NIP & Password | NIS (Siswa) / NIP (Guru) & Password |
| **Katalog Buku** | Tambah, ubah, hapus data buku, atur stok & lokasi rak | Cari buku, lihat detail, cek ketersediaan stok real-time |
| **Sirkulasi Buku** | Catat peminjaman langsung, konfirmasi booking, proses pengembalian, hitung & lunasi denda | Ajukan peminjaman (booking), pantau riwayat & batas jatuh tempo aktif |
| **Rujukan Laporan PKL** | Unggah PDF laporan PKL, verifikasi metadata (instansi/DU-DI, jurusan, tahun), arsipkan/hapus | Cari & filter laporan PKL berdasarkan jurusan/perusahaan, baca pratinjau di browser |
| **Manajemen Akun & Laporan** | Kelola akun siswa/guru, reset password, unduh rekapitulasi sirkulasi bulanan | Ubah profil dasar & ganti password mandiri |

---

## 3. Spesifikasi Fitur Utama (Core Requirements)

### A. Modul Autentikasi & Manajemen Pengguna
* **Login Terpusat:** Autentikasi menggunakan kombinasi NIS/NIP dan kata sandi dengan pembatasan sesi berbasis token.
* **Impor & Manajemen Data Siswa:** Admin dapat menambah akun secara satuan maupun impor massal dari daftar siswa per kelas/angkatan, serta menonaktifkan akun siswa yang telah lulus.

### B. Modul Katalog & Inventaris Buku
* **Manajemen Koleksi (CRUD):** Pencatatan kode buku/eksemplar, ISBN, judul, penulis, penerbit, tahun terbit, kategori (Buku Pelajaran, Kejuruan IT, Fiksi, Referensi), nomor rak, gambar sampul, dan jumlah stok total vs stok tersedia.
* **Pencarian & Filter Cepat:** Pencarian berdasarkan kata kunci judul, penulis, atau ISBN dengan filter kategori dan status ketersediaan (`Tersedia` / `Habis`).

### C. Modul Sirkulasi Peminjaman & Pengembalian Buku (Fitur Inti)
* **Pencatatan Transaksi:** Mendukung dua skema: siswa melakukan *booking* mandiri lewat web lalu diambil di meja perpustakaan, atau Admin menginput langsung peminjaman di tempat.
* **Aturan Validasi Otomatis:**
  * Sistem menolak peminjaman jika stok buku sama dengan `0`.
  * Pembatasan kuota pinjam aktif per siswa (misalnya maksimal 2 buku dalam waktu bersamaan).
  * Pemblokiran otomatis jika siswa masih memiliki pinjaman yang melewati tanggal jatuh tempo atau denda yang belum lunas.
* **Pelacakan Status & Kalkulasi Denda:** Status transaksi terbagi menjadi `Menunggu Pengambilan`, `Dipinjam`, `Dikembalikan`, dan `Terlambat`. Saat Admin memproses pengembalian, sistem otomatis menghitung selisih hari keterlambatan dikalikan tarif denda harian sekolah.

### D. Modul Rujukan Laporan PKL Digital
* **Katalogisasi Berbasis Konteks SMK:** Setiap arsip laporan PKL menyimpan judul laporan, nama penyusun, tahun angkatan, kompetensi keahlian (misalnya RPL, TKJ, DKV, atau jurusan terkait di SMK Informatika Global Nusantara), nama perusahaan/instansi tempat PKL (DU/DI), nama guru pembimbing, abstrak, dan berkas PDF.
* **Pembaca Dokumen Terintegrasi (In-Browser PDF Viewer):** User dapat membaca dokumen rujukan langsung di peramban tanpa harus mengunduh file mentahnya, guna menjaga hak cipta dan mencegah distribusi bebas ke luar lingkungan sekolah.

### E. Dashboard & Pelaporan
* **Dashboard Admin:** Menampilkan kartu metrik total judul buku, total eksemplar dipinjam, daftar peminjaman yang jatuh tempo hari ini, serta grafik tren peminjaman bulanan.
* **Ekspor Laporan:** Admin dapat mengunduh rekap transaksi peminjaman dan daftar keterlambatan per periode semester dalam format CSV/Excel atau PDF.

---

## 4. Kebutuhan Non-Fungsional & Arsitektur Teknis

* **Performa Responsif:** Waktu muat daftar katalog buku dan pencarian laporan PKL maksimal 1,5 detik pada jaringan lokal sekolah.
* **Optimasi Database SQLite:**
  * Mengaktifkan mode `PRAGMA journal_mode = WAL;` (*Write-Ahead Logging*) pada koneksi Node.js agar proses baca katalog oleh banyak siswa tidak terblokir saat Admin sedang menyimpan transaksi peminjaman.
  * Mengaktifkan `PRAGMA foreign_keys = ON;` untuk menjaga integritas relasi antara tabel pengguna, buku, dan transaksi.
* **Manajemen Penyimpanan File:** Berkas PDF laporan PKL dan gambar sampul buku disimpan di direktori lokal server (`uploads/reports/` dan `uploads/covers/`), sedangkan SQLite hanya menyimpan *path* relatif file tersebut agar ukuran database tetap ringkas dan kueri berjalan cepat.
* **Keamanan:** Kata sandi wajib di-hash sebelum disimpan ke SQLite, validasi MIME-type pada unggahan file (hanya menerima `.pdf` untuk laporan dan `.jpg/.png/.webp` untuk sampul), serta sanitasi seluruh input formulir.

---

## 5. Rancangan Struktur Tabel Inti (SQLite)

| Nama Tabel | Kolom Utama | Keterangan Relasi & Fungsi |
|---|---|---|
| `users` | `id` (PK), `identity_number` (UNIQUE), `full_name`, `role`, `class_major`, `password_hash`, `is_active` | Menyimpan data Admin, Guru, dan Siswa beserta kelas/jurusannya. |
| `books` | `id` (PK), `book_code` (UNIQUE), `isbn`, `title`, `author`, `category`, `shelf_location`, `total_stock`, `available_stock`, `cover_path` | Menyimpan master koleksi buku fisik dan pembaruan stok otomatis. |
| `borrowings` | `id` (PK), `user_id` (FK), `book_id` (FK), `borrow_date`, `due_date`, `return_date`, `status`, `fine_amount` | Mencatat seluruh siklus peminjaman, jatuh tempo, dan denda. |
| `pkl_reports` | `id` (PK), `title`, `author_name`, `graduation_year`, `major`, `company_name`, `supervisor_name`, `abstract`, `file_path` | Menyimpan metadata rujukan laporan PKL dan tautan berkas PDF. |

---

## 6. Saran Pengembangan & Ide Fitur Baru yang Relevan

Agar aplikasi memiliki nilai guna tinggi bagi operasional SMK Informatika Global Nusantara dan menonjol saat dipresentasikan, berikut beberapa fitur tambahan yang direkomendasikan:

### A. Ide Fitur Baru (Value-Added Features)

1. **Rekomendasi Laporan PKL Berdasarkan Instansi (DU/DI) & Jurusan**
   Siswa kelas XI yang akan berangkat PKL sering bingung mencari referensi sesuai tempat magangnya. Tambahkan filter khusus berdasarkan **Nama Perusahaan/Instansi** dan **Bidang Pekerjaan** (misalnya *Web Development*, *Jaringan Komputer*, *Desain Grafis*) sehingga siswa dapat langsung melihat laporan kakak tingkat yang pernah PKL di lokasi yang sama.

2. **Generator Surat Keterangan Bebas Perpustakaan Otomatis**
   Siswa kelas XII wajib mengurus surat bebas pustaka sebelum ujian akhir atau pengambilan ijazah. Buat fitur satu klik bagi siswa atau Admin untuk mencetak surat bebas pustaka dalam format PDF lengkap dengan kode verifikasi unik, yang hanya aktif apabila siswa tidak memiliki status buku `Dipinjam` maupun tunggakan denda.

3. **Pemindai Barcode / QR Code via Kamera Web**
   Manfaatkan kamera laptop Admin atau ponsel siswa menggunakan pustaka ringan di React untuk memindai QR Code pada kartu pelajar (NIS) dan label kode buku. Pencatatan peminjaman di meja sirkulasi akan selesai dalam hitungan detik tanpa salah ketik.

4. **Proteksi Anti-Plagiarisme pada Pratinjau Laporan PKL**
   Pada tampilan pembaca PDF di sisi User, terapkan *watermark* dinamis yang menampilkan NIS dan nama siswa yang sedang masuk di atas halaman dokumen, serta nonaktifkan fungsi seleksi teks dan klik kanan. Siswa tetap bisa mempelajari struktur penulisan laporan tanpa mudah menyalin isi mentah-mentah.

5. **Sistem Antrean Reservasi (Booking Slot) Buku Populer**
   Jika stok buku mata pelajaran kejuruan tertentu sedang habis dipinjam, siswa dapat menekan tombol **Antre Pinjam**. Ketika buku tersebut dikembalikan oleh peminjam sebelumnya, sistem otomatis memprioritaskan siswa urutan pertama di daftar antrean.

### B. Saran Teknis untuk Pengembangan (React + Node.js + SQLite)

* **Gunakan SQLite FTS5 (*Full-Text Search*):** Aktifkan tabel virtual FTS5 di SQLite untuk kolom judul buku, abstrak, dan nama perusahaan pada laporan PKL. Pencarian kata kunci di dalam ribuan arsip akan terasa instan seperti mesin pencari modern tanpa perlu menambah layanan database eksternal.
* **Skrip Backup Otomatis Terjadwal:** Karena SQLite tersimpan dalam satu berkas tunggal (misalnya `perpustakaan.db`), pasang penjadwal tugas sederhana di Node.js untuk menyalin berkas database secara otomatis setiap malam ke folder cadangan harian agar data peminjaman aman dari kerusakan mendadak.
* **Siapkan Data Contoh (*Seed Data*) yang Kontekstual:** Isi database pengujian dengan daftar buku kejuruan IT (pemrograman web, administrasi jaringan, basis data) dan sampel laporan PKL per jurusan di SMK Informatika Global Nusantara agar seluruh alur filter, validasi batas pinjam, dan perhitungan denda dapat diuji secara menyeluruh.