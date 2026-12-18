# Dokumen Pengujian Blackbox
## Sistem Informasi Perpustakaan dan Rujukan Laporan PKL - Pustaka IGN

---

## 1. Pendahuluan

### 1.1 Latar Belakang
Dokumen ini berisi rencana dan skenario pengujian Blackbox untuk aplikasi **Pustaka IGN** (Sistem Informasi Perpustakaan dan Rujukan Laporan PKL). Pengujian Blackbox dilakukan tanpa melihat kode sumber internal, fokus pada fungsionalitas berdasarkan spesifikasi kebutuhan.

### 1.2 Ruang Lingkup Pengujian
- **Objek Uji**: Aplikasi Web Pustaka IGN
- **Teknologi**: React (Frontend), Node.js/Express (Backend), SQLite (Database)
- **Platform**: Web Browser (Responsif Desktop & Mobile)
- **Role Pengguna**: Admin (Pustakawan), Guru, Siswa

### 1.3 Akun Pengujian

| Role | NIS/NIP | Password | Keterangan |
|------|---------|----------|------------|
| Admin | 198501012010011001 | admin123 | Pustakawan utama |
| Guru | 198203152008012004 | guru123 | Guru pembimbing |
| Siswa | 2024001 | siswa123 | Siswa aktif |
| Siswa Nonaktif | 2024002 | siswa123 | Akun dinonaktifkan |

---

## 2. Fitur-Fitur yang Diuji

### 2.1 Modul Autentikasi
- Login dengan NIS/NIP
- Proteksi halaman terproteksi
- Pembatasan akses berdasarkan role
- Demo account autofill

### 2.2 Modul Dashboard
- Dashboard Admin: Statistik, grafik tren, metric strip
- Dashboard User: Riwayat peminjaman, status eligibility

### 2.3 Modul Katalog Buku
- Tambah/Edit/Hapus buku (Admin)
- Pencarian buku (judul, penulis, ISBN, kode)
- Filter kategori & ketersediaan
- Detail buku dengan cover

### 2.4 Modul Sirkulasi Peminjaman
- Pengajuan peminjaman/booking (User)
- Konfirmasi pengambilan (Admin)
- Proses pengembalian dengan hitung denda
- Antrean buku populer
- Export rekap CSV

### 2.5 Modul Laporan PKL
- Katalog laporan PKL
- Preview PDF di browser
- Filter (jurusan, perusahaan, tahun)
- CRUD laporan (Admin)

### 2.6 Modul Surat Bebas Pustaka
- Pengajuan surat bebas pustaka
- Eligibility check (pinjaman aktif, denda)
- Verifikasi surat publik

### 2.7 Modul Manajemen Pengguna
- Tambah/Edit/Hapus user (Admin)
- Reset password
- Aktivasi/nonaktifkan akun

### 2.8 Modul Pengaturan
- Konfigurasi sekolah
- Aturan sirkulasi (denda, hari pinjam, max pinjaman)
- Backup & restore database

---

## 3. Skenario Pengujian (Test Cases)

### 3.1 Pengujian Autentikasi & Login

| ID TC | Skenario | Langkah Pengujian | Hasil yang Diharapkan |
|-------|----------|-------------------|----------------------|
| TC-AUTH-001 | Login sebagai Admin | Input NIS: 198501012010011001, Password: admin123, Klik "Masuk" | Berhasil login,redirect ke dashboard Admin |
| TC-AUTH-002 | Login sebagai Guru | Input NIS: 198203152008012004, Password: guru123, Klik "Masuk" | Berhasil login,redirect ke dashboard User |
| TC-AUTH-003 | Login sebagai Siswa | Input NIS: 2024001, Password: siswa123, Klik "Masuk" | Berhasil login,redirect ke dashboard User |
| TC-AUTH-004 | Login dengan NIS salah | Input NIS: 9999999, Password: admin123 | Error: "NIS/NIP atau kata sandi salah" |
| TC-AUTH-005 | Login dengan password salah | Input NIS: 2024001, Password: salah123 | Error: "NIS/NIP atau kata sandi salah" |
| TC-AUTH-006 | Login dengan akun nonaktif | Input NIS: 2024002, Password: siswa123 | Error: "Akun ini telah dinonaktifkan" |
| TC-AUTH-007 | Akses halaman terproteksi tanpa login | Buka langsung URL /katalog | Redirect ke /login |
| TC-AUTH-008 | Akses halaman Admin sebagai User | Login sebagai siswa, akses /pengguna | Redirect ke dashboard |
| TC-AUTH-009 | Klik demo account autofill | Klik tombol "Admin" di box demo | Field terisi otomatis |
| TC-AUTH-010 | Logout | Klik tombol logout | Kembali ke halaman login |

### 3.2 Pengujian Dashboard

| ID TC | Skenario | Langkah Pengujian | Hasil yang Diharapkan |
|-------|----------|-------------------|----------------------|
| TC-DASH-001 | Tampilkan Dashboard Admin | Login sebagai Admin | Muncul statistik: total judul, dipinjam, jatuh tempo, denda |
| TC-DASH-002 | Tampilkan Dashboard User | Login sebagai Siswa | Muncul: pinjaman aktif, antrean, status eligibility |
| TC-DASH-003 | Metric strip berfungsi | Klik metric strip "Menunggu pengambilan" | Redirect ke halaman sirkulasi tab waiting |
| TC-DASH-004 | Grafik tren peminjaman | Lihat grafik di Dashboard Admin | Grafik 6 bulan terakhir tampil |
| TC-DASH-005 | Quick action "Catat Peminjaman" | Klik tombol "Catat Peminjaman" | Redirect ke halaman sirkulasi dengan modal terbuka |

### 3.3 Pengujian Katalog Buku

| ID TC | Skenario | Langkah Pengujian | Hasil yang Diharapkan |
|-------|----------|-------------------|----------------------|
| TC-CAT-001 | Tambah buku baru (Admin) | Buka /katalog, klik "Tambah Buku", isi form lengkap, klik "Simpan" | Buku muncul di list katalog |
| TC-CAT-002 | Tambah buku tanpa wajib diisi | Kosongkan field wajib (judul), klik "Simpan" | Error validasi sesuai field |
| TC-CAT-003 | Tambah buku dengan cover | Upload gambar sampul buku | Cover tampil di list dan detail |
| TC-CAT-004 | Edit buku (Admin) | Klik edit pada buku, ubah judul, klik "Simpan" | Data buku terupdate |
| TC-CAT-005 | Hapus buku (Admin) | Klik hapus pada buku, konfirmasi | Buku dihapus dari list |
| TC-CAT-006 | Pencarian buku by judul | Ketik "Pemrograman" di search | Menampilkan buku dengan judul terkait |
| TC-CAT-007 | Pencarian buku by penulis | Ketik nama penulis di search | Menampilkan buku oleh penulis tersebut |
| TC-CAT-008 | Pencarian buku by ISBN | Ketik ISBN di search | Menampilkan buku dengan ISBN tersebut |
| TC-CAT-009 | Filter by kategori | Pilih "Kejuruan IT" | Menampilkan buku dalam kategori tersebut |
| TC-CAT-010 | Filter by ketersediaan "Tersedia" | Pilih filter "Tersedia" | Menampilkan buku dengan stok > 0 |
| TC-CAT-011 | Filter by ketersediaan "Habis" | Pilih filter "Stok habis" | Menampilkan buku dengan stok = 0 |
| TC-CAT-012 | Lihat detail buku | Klik pada card buku | Modal detail dengan info lengkap |
| TC-CAT-013 | Request booking buku (User) | Login siswa, klik "Pinjam" pada buku | Peminjaman dibuat, status "Menunggu Pengambilan" |
| TC-CAT-014 | Request booking buku stok habis | Pinjam buku dengan available_stock = 0 | Error: "Stok buku sedang habis" |

### 3.4 Pengujian Sirkulasi Peminjaman

| ID TC | Skenario | Langkah Pengujian | Hasil yang Diharapkan |
|-------|----------|-------------------|----------------------|
| TC-CIRC-001 | Ajukan peminjaman (User) | Login siswa, pinjam buku tersedia | Status: "Menunggu Pengambilan" |
| TC-CIRC-002 | Maksimum pinjaman tercapai | Pinjam buku ke-3 (max 2) | Error: "Kuota pinjam tercapai" |
| TC-CICT-003 | Pinjam dengan denda belum lunas | punya denda, pinjam buku | Error: "Masih ada denda belum lunas" |
| TC-CIRC-004 | Konfirmasi pengambilan (Admin) | Admin klik "Konfirmasi" pada booking | Status: "Dipinjam", stok berkurang |
| TC-CIRC-005 | Proses pengembalian tepat waktu | Admin klik "Kembalikan" pada pinjaman hari ini | Status: "Dikembalikan", denda = 0 |
| TC-CIRC-006 | Proses pengembalian terlambat | Kembalikan buku setelah jatuh tempo | Status: "Dikembalikan", denda terhitung |
| TC-CIRC-007 | Lihat tab Menunggu Pengambilan | Buka sirkulasi tab "Menunggu Pengambilan" | List booking menunggu ditampilkan |
| TC-CIRC-008 | Lihat tab Sedang Dipinjam | Buka sirkulasi tab "Sedang Dipinjam" | List pinjaman aktif ditampilkan |
| TC-CIRC-009 | Lihat tab Terlambat | Buka sirkulasi tab "Terlambat" | List keterlambatan ditampilkan |
| TC-CIRC-010 | Lihat tab Riwayat | Buka sirkulasi tab "Riwayat" | Semua transaksi ditampilkan |
| TC-CIRC-011 | Lihat tab Antrean | Buka sirkulasi tab "Antrean" | List antrean buku ditampilkan |
| TC-CIRC-012 | Peminjaman langsung (Admin) | Admin klik "Pinjam Langsung", isi form | Peminjaman dibuat langsung |
| TC-CIRC-013 | Export CSV rekap sirkulasi | Admin klik Export, pilih tanggal, klik "Unduh" | File CSV terdownload |
| TC-CIRC-014 | Masuk antrean buku habis | User klik "Masuk Antrean" pada buku stok 0 | Masuk antrean, posisi ditampilkan |
| TC-CIRC-015 | Keluar antrean | User klik "Batal" pada antrean | Dihapus dari antrean |

### 3.5 Pengujian Laporan PKL

| ID TC | Skenario | Langkah Pengujian | Hasil yang Diharapkan |
|-------|----------|-------------------|----------------------|
| TC-REPORT-001 | Tambah laporan PKL (Admin) | Buka /laporan-pkl, klik "Tambah", isi form, upload PDF | Laporan muncul di list |
| TC-REPORT-002 | Preview PDF di browser | Klik "Lihat" pada laporan | PDF ditampilkan di browser |
| TC-REPORT-003 | Pencarian laporan | Ketik kata kunci di search | Menampilkan laporan terkait |
| TC-REPORT-004 | Filter by kompetensi keahlian | Pilih "RPL" | Menampilkan laporan kompetensi RPL |
| TC-REPORT-005 | Filter by perusahaan | Pilih nama perusahaan | Menampilkan laporan dari perusahaan tersebut |
| TC-REPORT-006 | Filter by tahun angkatan | Pilih tahun | Menampilkan laporan tahun tersebut |
| TC-REPORT-007 | Edit laporan (Admin) | Klik edit, ubah data, simpan | Data terupdate |
| TC-REPORT-008 | Hapus laporan (Admin) | Klik hapus, konfirmasi | Laporan dihapus |
| TC-REPORT-009 | View counter bertambah | Buka preview PDF | Counter views +1 |

### 3.6 Pengujian Surat Bebas Pustaka

| ID TC | Skenario | Langkah Pengujian | Hasil yang Diharapkan |
|-------|----------|-------------------|----------------------|
| TC-LETTER-001 | Ajukan surat eligible | Login siswa tanpa pinjaman/denda, klik "Ajukan" | Surat diterbitkan dengan nomor & kode |
| TC-LETTER-002 | Ajukan surat tidak eligible (pinjaman aktif) | Siswa punya pinjaman aktif, ajukan surat | Error: "Masih memiliki pinjaman aktif" |
| TC-LETTER-003 | Ajukan surat tidak eligible (denda) | Siswa punya denda, ajukan surat | Error: "Masih memiliki denda belum lunas" |
| TC-LETTER-004 | Lihat riwayat surat | Buka /surat-bebas | List surat yang pernah diterbitkan |
| TC-LETTER-005 | Cetak surat | Klik "Cetak" pada surat | Halaman print/preview surat |
| TC-LETTER-006 | Verifikasi surat valid | Buka /verifikasi, masukkan kode valid | Detail surat ditampilkan, status "SAH" |
| TC-LETTER-007 | Verifikasi surat tidak valid | Buka /verifikasi, masukkan kode acak | Error: "Kode verifikasi tidak ditemukan" |
| TC-LETTER-008 | Lihat eligibility sendiri | Buka /surat-bebas sebagai user | Muncul status: pinjaman aktif, keterlambatan, denda |

### 3.7 Pengujian Manajemen Pengguna

| ID TC | Skenario | Langkah Pengujian | Hasil yang Diharapkan |
|-------|----------|-------------------|----------------------|
| TC-USER-001 | Tambah user baru (Admin) | Buka /pengguna, klik "Tambah", isi form | User baru muncul di list |
| TC-USER-002 | Edit user (Admin) | Klik edit, ubah nama, simpan | Data user terupdate |
| TC-USER-003 | Reset password user (Admin) | Klik reset password, tentukan password baru | Password user di-reset |
| TC-USER-004 | Nonaktifkan user (Admin) | Klik nonaktifkan pada user | User tidak bisa login |
| TC-USER-005 | Aktifkan user (Admin) | Klik aktifkan pada user nonaktif | User bisa login lagi |
| TC-USER-006 | Filter user by role | Pilih filter "Siswa" | Hanya menampilkan user siswa |
| TC-USER-007 | Filter user by status | Pilih filter "Aktif" | Hanya menampilkan user aktif |
| TC-USER-008 | Pencarian user | Ketik nama di search | Menampilkan user terkait |

### 3.8 Pengujian Profil & Pengaturan

| ID TC | Skenario | Langkah Pengujian | Hasil yang Diharapkan |
|-------|----------|-------------------|----------------------|
| TC-PROF-001 | Edit nama lengkap | Buka /profil, ubah nama, klik "Simpan" | Nama terupdate |
| TC-PROF-002 | Ganti password | Input password lama benar + baru min 6 karakter | Password berhasil diganti |
| TC-PROF-003 | Ganti password salah | Input password lama salah | Error: "Kata sandi lama tidak sesuai" |
| TC-SET-001 | Update konfigurasi sekolah (Admin) | Buka /pengaturan, ubah nama sekolah, simpan | Konfigurasi tersimpan |
| TC-SET-002 | Update aturan sirkulasi (Admin) | Ubah denda/hari pinjam/max pinjaman | Aturan berubah, berlaku untuk transaksi baru |
| TC-SET-003 | Create manual backup (Admin) | Klik "Buat Cadangan" | File backup dibuat |
| TC-SET-004 | Lihat list backup (Admin) | Buka tab backup | List backup ditampilkan |

### 3.9 Pengujian Fitur Tambahan

| ID TC | Skenario | Langkah Pengujian | Hasil yang Diharapkan |
|-------|----------|-------------------|----------------------|
| TC-EXTRA-001 | Responsive tampilan mobile | Buka di ukuran layar HP | Tampilan menyesuaikan |
| TC-EXTRA-002 | Toast notification muncul | Lakukan aksi (simpan/hapus) | Toast dengan pesan sukses/error |
| TC-EXTRA-003 | Loading state muncul | Loading data | Spinner/loading indicator tampil |
| TC-EXTRA-004 | Empty state muncul | Data tidak ada | Pesan "Data tidak ada" |
| TC-EXTRA-005 | Navigasi sidebar | Klik menu di sidebar | Halaman berganti |

---

## 4. Data Uji (Test Data)

### 4.1 Data Buku

| Kode Buku | Judul | Kategori | Stok Total | Stok Tersedia |
|-----------|-------|----------|------------|---------------|
| BK-001 | Pemrograman Web Modern | Kejuruan IT | 10 | 5 |
| BK-002 | Administrasi Jaringan | Kejuruan IT | 5 | 0 |
| BK-003 | Matematika Kelas X | Buku Pelajaran | 20 | 15 |
| BK-004 | Laskar Pelangi | Fiksi | 8 | 8 |
| BK-005 | Kamus Teknologi Informasi | Referensi | 3 | 3 |

### 4.2 Data User

| NIS/NIP | Nama | Role | Kelas/Jurusan | Status |
|---------|------|------|---------------|--------|
| 198501012010011001 | Admin Utama | admin | - | Aktif |
| 198203152008012004 | Guru Pembimbing | guru | - | Aktif |
| 2024001 | Siswa A | siswa | XII RPL 1 | Aktif |
| 2024002 | Siswa B | siswa | XI TKJ 1 | Nonaktif |
| 2024003 | Siswa C | siswa | X DKV 1 | Aktif |

### 4.3 Data Peminjaman

| User | Buku | Tanggal Pinjam | Jatuh Tempo | Status | Denda |
|------|------|----------------|-------------|--------|-------|
| Siswa A | BK-001 | 2024-01-01 | 2024-01-08 | Dikembalikan | 0 |
| Siswa C | BK-003 | 2024-01-10 | 2024-01-17 | Dipinjam | 0 |
| Siswa A | BK-004 | 2024-01-05 | 2024-01-12 | Terlambat | 5000 |

### 4.4 Data Laporan PKL

| Judul | Penyusun | Tahun | Kompetensi | Perusahaan |
|-------|----------|-------|------------|------------|
| Sistem Inventaris Toko | Ahmad RPL | 2023 | RPL | PT Maju Jaya |
| Monitoring Jaringan | Budi TKJ | 2023 | TKJ | SMK IGN |
| Desain Logo Perusahaan | Siti DKV | 2023 | DKV | CV Kreatif |

---

## 5. Aturan Validasi Input

### 5.1 Validasi Buku
- Kode buku: minimal 2 karakter, wajib unik
- Judul: minimal 2 karakter
- Penulis: minimal 2 karakter
- Kategori: wajib dipilih
- Total stok: 0-9999

### 5.2 Validasi User
- NIS/NIP: minimal 3 karakter, wajib unik
- Nama lengkap: minimal 2 karakter
- Role: admin/guru/siswa
- Password baru: minimal 6 karakter

### 5.3 Validasi Laporan PKL
- Judul: minimal 5 karakter
- Nama penyusun: minimal 2 karakter
- Tahun angkatan: 2000-2100
- Kompetensi keahlian: wajib diisi
- Nama perusahaan: minimal 2 karakter
- Abstrak: minimal 20 karakter
- File: format PDF maks 15MB

### 5.4 Validasi Peminjaman
- Stok tersedia: > 0
- Kuota pinjam: sesuai settings (default 2)
- Status eligible: tidak ada keterlambatan, tidak ada denda

---

## 6. Catatan Pengujian

### 6.1 Hal yang Perlu Diperhatikan
1. **Token JWT**: Berlaku 12 jam, setelah itu perlu login ulang
2. **Database**: Pengujian tidak boleh mengganggu data production
3. **File Upload**: Pastikan format dan ukuran file sesuai
4. **Concurrent Access**: Perhatikan behavior saat banyak user akses bersamaan

### 6.2 Prioritas Pengujian
1. **High Priority**: Login, peminjaman, pengembalian, eligibility
2. **Medium Priority**: CRUD data, filter, search
3. **Low Priority**: UI/UX, responsive, edge cases

### 6.3 Lingkungan Pengujian
- Local: `npm run dev` (localhost:5173)
- API: localhost:4000
- Database: SQLite lokal di server/data/perpustakaan.db

---

## 7. Lampiran

### 7.1 API Endpoints Reference

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| POST | /api/auth/login | Login |
| GET | /api/books | Daftar buku |
| POST | /api/books | Tambah buku |
| GET | /api/borrowings | Daftar peminjaman |
| POST | /api/borrowings/request | Ajukan peminjaman |
| POST | /api/borrowings/:id/return | Pengembalian |
| GET | /api/reports | Daftar laporan PKL |
| GET | /api/letters/verify/:code | Verifikasi surat |
| POST | /api/letters | Ajukan surat |

### 7.2 Route Halaman Frontend

| Route | Halaman | Akses |
|-------|---------|-------|
| /login | Login | Publik |
| / | Dashboard | Admin/User |
| /katalog | Katalog Buku | Admin/User |
| /sirkulasi | Sirkulasi | Admin/User |
| /laporan-pkl | Laporan PKL | Admin/User |
| /surat-bebas | Surat Bebas | Admin/User |
| /verifikasi | Verifikasi | Publik |
| /pengguna | Users | Admin |
| /pengaturan | Settings | Admin |
| /profil | Profile | Admin/User |

---

**Dokumen dibuat untuk keperluan pengujian aplikasi Pustaka IGN**
**Versi Aplikasi: 1.0.0**
**Tanggal: Desember 2024**