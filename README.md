# Pustaka IGN

Sistem Informasi Perpustakaan dan Rujukan Laporan PKL untuk **SMK Informatika Global Nusantara**.

Aplikasi web full-stack untuk mengelola sirkulasi buku sekolah sekaligus menjadi repositori digital laporan PKL siswa. Antarmuka responsif untuk desktop dan ponsel, dengan hak akses terpisah untuk admin/pustakawan dan anggota (siswa/guru).

## Fitur

### Untuk semua anggota
- Login berbasis **NIS/NIP** dengan token JWT.
- Dashboard ringkasan pinjaman, antrean, denda, dan rekomendasi laporan PKL sesuai jurusan.
- Katalog buku dengan pencarian, filter kategori/ketersediaan, dan detail koleksi.
- Pengajuan peminjaman mandiri, antrean otomatis saat stok habis, dan pembatalan booking.
- Riwayat peminjaman, tenggat pengembalian, serta status denda.
- Pencarian dan filter laporan PKL (jurusan, tahun, perusahaan, bidang).
- Pembaca PDF di dalam browser dengan watermark dinamis dan proteksi salin.
- Halaman profil dan penggantian kata sandi.
- Surat bebas pustaka: cek kelayakan, terbitkan surat, cetak/simpan PDF, dan verifikasi publik memakai kode unik.

### Untuk admin/pustakawan
- Dashboard statistik: stok, peminjaman aktif, keterlambatan, denda, tren peminjaman, komposisi koleksi.
- CRUD buku, unggah sampul, serta pengelolaan stok.
- Peminjaman langsung di meja sirkulasi dan konfirmasi booking.
- Proses pengambilan, pengembalian, perhitungan denda otomatis, dan pelunasan denda.
- Ekspor rekap sirkulasi ke CSV.
- Pengelolaan antrean buku.
- CRUD laporan PKL beserta unggah PDF dan metadata.
- Manajemen pengguna (tambah, edit, impor CSV, reset kata sandi, aktif/nonaktif).
- Arsip surat bebas pustaka dan pencetakan ulang.
- Pengaturan kebijakan sirkulasi, identitas sekolah, penandatangan surat, dan cadangan basis data.

## Aturan sirkulasi

- Maksimal **2 buku aktif** per anggota (booking + pinjaman).
- Anggota diblokir dari peminjaman baru jika masih memiliki buku terlambat atau denda belum lunas.
- Stok habis → anggota dapat masuk **antrean**; sistem memprioritaskan antrean saat buku tersedia.
- Status transaksi: `Menunggu Pengambilan`, `Dipinjam`, `Dikembalikan`, `Terlambat`.
- Denda dihitung otomatis: `hari terlambat × tarif harian`.
- Lama pinjam, kuota, dan tarif denda dapat diubah dari halaman Pengaturan.

## Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Frontend | React 19, React Router 7, Vite 6, lucide-react, pdfjs-dist |
| Backend | Node.js, Express 4, Helmet, Multer, JWT, bcryptjs |
| Basis data | SQLite melalui `node:sqlite` bawaan Node (WAL + foreign keys) |
| Berkas | Sampul di `server/uploads/covers`, PDF di `server/uploads/reports` |

## Kebutuhan sistem

- **Node.js 22.5+** (disarankan Node 24) karena memakai modul bawaan `node:sqlite`.
- npm 10+.

## Menjalankan aplikasi

```bash
npm install
npm run seed      # opsional: reset & isi data demo
npm run dev
```

- Frontend pengembangan: <http://localhost:5173>
- API: <http://localhost:4000>

Vite mem-proxy `/api` dan `/uploads` ke server Express.

### Mode produksi

```bash
npm run build
npm start
```

`npm start` menyajikan hasil build dari folder `dist` pada <http://localhost:4000>.

## Akun demo

| Peran | NIS/NIP | Kata sandi |
| --- | --- | --- |
| Admin / Pustakawan | `198501012010011001` | `admin123` |
| Guru | `198203152008012004` | `guru123` |
| Siswa | `2024001` | `siswa123` |

Data demo juga memuat skenario siap uji: pinjaman terlambat, denda belum lunas, booking menunggu pengambilan, antrean buku, akun nonaktif, dan satu surat bebas pustaka dengan kode verifikasi `BBP-IGN-7K2M9Q`.

## Perintah npm

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Jalankan API + Vite secara bersamaan |
| `npm run dev:server` | Jalankan API dengan `--watch` |
| `npm run dev:client` | Jalankan Vite saja |
| `npm run build` | Build frontend ke `dist/` |
| `npm start` | Jalankan server produksi |
| `npm run seed` | Reset basis data dan muat ulang data demo |
| `npm run backup` | Buat cadangan basis data SQLite |

## Struktur proyek

```
.
├── client/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx              # rute aplikasi
│       ├── api.js               # klien API + token
│       ├── auth.jsx             # konteks autentikasi
│       ├── components/          # UI, layout, modal, PDF viewer
│       ├── pages/               # dashboard, katalog, sirkulasi, laporan, dll.
│       └── styles/              # design system modular
├── server/
│   ├── index.js                 # bootstrap Express
│   ├── db.js                    # koneksi, skema, pengaturan, backup
│   ├── seed.js                  # data demo + berkas contoh
│   ├── circulation.js           # aturan peminjaman & denda
│   ├── upload.js                # validasi unggahan
│   ├── routes/                  # endpoint API
│   ├── uploads/                 # sampul & PDF
│   ├── data/                    # basis data SQLite
│   └── backups/                 # cadangan otomatis
├── dist/                        # hasil build frontend
└── README.md
```

## Konfigurasi lingkungan

Semua opsional; nilai bawaan sudah cocok untuk pengembangan lokal.

| Variabel | Bawaan | Keterangan |
| --- | --- | --- |
| `PORT` | `4000` | Port server API |
| `JWT_SECRET` | secret pengembangan | **Wajib diganti** di produksi |
| `DATABASE_PATH` | `server/data/perpustakaan.db` | Lokasi berkas SQLite |
| `DISABLE_AUTO_BACKUP` | — | Set `1` untuk mematikan backup harian |

Server membuat cadangan otomatis setiap pukul 02.00 ke `server/backups/`. Cadangan juga dapat dibuat kapan saja dengan `npm run backup`.

## Catatan keamanan

- Kata sandi disimpan sebagai hash bcrypt.
- Autentikasi memakai JWT (masa berlaku 12 jam) dan pemeriksaan status akun aktif.
- Unggahan divalidasi berdasarkan MIME, ekstensi, ukuran, dan signature berkas.
- PDF laporan hanya dapat diakses melalui endpoint terautentikasi; akses langsung ke folder laporan tidak dibuka.
- Query SQL memakai prepared statement; SQLite berjalan dengan WAL dan foreign keys aktif.
- Untuk produksi, set `JWT_SECRET`, gunakan HTTPS di belakang reverse proxy, dan rutin salin folder `server/backups/`.

## Alur uji cepat

1. Masuk sebagai **admin** → buka Sirkulasi → proses salah satu booking *Menunggu Pengambilan*.
2. Buka tab *Terlambat* → kembalikan buku → denda terhitung otomatis.
3. Buka *Riwayat* → lunasi denda yang belum dibayar.
4. Buka Laporan PKL → baca PDF (watermark + proteksi salin).
5. Buka Surat Bebas → cetak surat → salin kode → buka `/verifikasi` di tab lain.
6. Masuk sebagai **siswa** → ajukan peminjaman/antrean dari katalog → cek status di Surat Bebas.
