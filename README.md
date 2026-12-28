# KasKu — Aplikasi Catatan Keuangan Pribadi

KasKu adalah aplikasi web full-stack sederhana untuk mencatat pemasukan dan
pengeluaran harian, melihat saldo, dan membaca ringkasan keuangan per bulan.

Project ini dibangun **bertahap selama 30 hari** (17 November–16 Desember 2026)
— satu langkah kecil setiap hari, satu commit setiap hari. Progres hariannya
bisa diikuti di [ROADMAP-30-HARI.md](ROADMAP-30-HARI.md), dan catatan
penutupnya ada di [docs/day-29-retrospektif.md](docs/day-29-retrospektif.md).

Setelah rangkaian awal selesai, pengembangan **dilanjutkan sampai akhir
Desember 2026 (Day 31–45, 17–31 Desember 2026)** dengan fokus penyempurnaan:
validasi input, filter & pencarian transaksi, statistik, unit test,
aksesibilitas, dan dokumentasi. Daftar fitur di bawah adalah kondisi project
saat ini; rencana lanjutan ada di bagian
[Roadmap Lanjutan (Day 31–45)](#roadmap-lanjutan-day-3145).

## Fitur

- ✅ Catat transaksi: pemasukan & pengeluaran, lengkap dengan kategori,
  tanggal, deskripsi, dan catatan — tambah, tampil, edit, dan hapus
  (`assets/js/transaksi.js`, `assets/js/form.js`)
- ✅ Dashboard saldo: total pemasukan, total pengeluaran, dan saldo akhir
  (`assets/js/saldo.js`)
- ✅ Filter transaksi per kategori dan per bulan/tahun (`assets/js/filter.js`)
- ✅ Ringkasan bulanan (`backend/controllers/LaporanController.php`) +
  grafik batang pengeluaran per kategori (`assets/js/chart.js`)
- ✅ Export data transaksi ke CSV (`assets/js/export.js`)
- ✅ Format Rupiah & tanggal Indonesia (`assets/js/format.js`)
- ✅ Tampilan responsive untuk layar HP + dark mode dengan toggle tema
  (`assets/css/style.css`, `assets/js/tema.js`)
- ✅ Backend PHP dengan model, controller, dan koneksi PDO; kontrak API-nya
  terdokumentasi di [docs/api.md](docs/api.md)

## Tech Stack

- **Frontend:** HTML, CSS, JavaScript (modular, tanpa framework)
- **Backend:** PHP (struktur MVC sederhana, gaya Laravel)
- **Database:** MySQL/MariaDB (skema di `database/schema.sql`)
- **Tools:** Git & GitHub, VS Code

## Struktur Project

```
kasku/
├── index.html                  # halaman utama / dashboard
├── README.md                   # dokumen ini
├── ROADMAP-30-HARI.md          # roadmap pembangunan 30 hari
├── assets/
│   ├── css/
│   │   └── style.css           # layout, kartu ringkasan, tabel, responsive, dark mode
│   └── js/
│       ├── app.js                  # pemasangan UI halaman utama (filter, pencarian, ekspor)
│       ├── format.js               # format Rupiah & tanggal Indonesia
│       ├── data.js                 # data contoh (seed) untuk pengembangan
│       ├── transaksi.js            # tambah / tampil / edit / hapus transaksi
│       ├── filter.js               # filter per kategori & per bulan/tahun
│       ├── filter-tanggal.js       # filter rentang tanggal
│       ├── pencarian.js            # pencarian catatan/deskripsi
│       ├── saldo.js                # total pemasukan, pengeluaran, saldo
│       ├── ringkasan-bulanan.js    # ringkasan pemasukan vs pengeluaran per bulan
│       ├── statistik-kategori.js   # statistik total per kategori
│       ├── form.js                 # form tambah transaksi + validasi UI
│       ├── chart.js                # grafik pengeluaran per kategori
│       ├── export.js               # export transaksi ke CSV
│       └── tema.js                 # toggle dark mode
├── backend/
│   ├── config/
│   │   └── database.php        # koneksi database (PDO, dari environment variable)
│   ├── controllers/
│   │   ├── TransaksiController.php  # endpoint daftar, tambah, ubah, hapus
│   │   └── LaporanController.php    # ringkasan bulanan
│   └── models/
│       ├── Kategori.php        # model kategori + daftar kategori bawaan
│       └── Transaksi.php       # model transaksi + validasi
├── database/
│   └── schema.sql              # skema tabel transaksi & kategori
├── tests/                      # unit test node:test, tanpa dependensi
│   ├── saldo.test.mjs          # perhitungan saldo & ringkasan
│   └── validasi-format.test.mjs # validasi transaksi & formatter mata uang
└── docs/
    ├── day-02-struktur-data.md # rancangan struktur data
    ├── api.md                  # dokumentasi endpoint API
    ├── testing.md              # checklist pengujian manual + hasil uji
    └── day-29-retrospektif.md  # retrospektif 30 hari
```

## Cara Menjalankan

**Prasyarat:**

- Browser modern (untuk frontend saja, ini sudah cukup)
- PHP 8.x (untuk server lokal dan backend)
- MySQL/MariaDB (hanya jika ingin memakai database; frontend bisa dicoba
  tanpa database karena memakai data contoh di `assets/js/data.js`)

Clone repo ini, lalu masuk ke foldernya:

```bash
git clone https://github.com/Ramxna21/kasku.git
cd kasku
```

### 1. Frontend (paling cepat)

Cukup buka `index.html` di browser, atau jalankan server statis sederhana
dari folder project:

```bash
php -S localhost:8000
# lalu buka http://localhost:8000
```

### 2. Database

Buat database dan tabelnya dari skema yang sudah disiapkan
(MySQL/MariaDB harus berjalan):

```bash
mysql -u root -p < database/schema.sql
```

Skema ini membuat database `kasku` beserta tabel `kategori` dan `transaksi`
dan mengisi kategori bawaan.

### 3. Backend PHP

Koneksi database dibaca dari environment variable di
`backend/config/database.php`, jadi kredensial tidak ikut ter-commit.
Nilai bawaannya cocok untuk pengembangan lokal
(`127.0.0.1:3306`, database `kasku`, user `root`, password kosong).
Untuk konfigurasi lain, set sebelum menjalankan server:

```bash
DB_HOST=127.0.0.1 DB_PORT=3306 DB_NAME=kasku DB_USER=root DB_PASS= \
    php -S localhost:8000
```

Environment variable yang dikenal: `DB_HOST`, `DB_PORT`, `DB_NAME`,
`DB_USER`, `DB_PASS`, `DB_CHARSET` (bawaan `utf8mb4`), dan `DB_TIMEZONE`
(bawaan `+07:00`, WIB).

> **Catatan status:** logika tiap endpoint sudah selesai di level controller
> (setiap method menerima array dan mengembalikan `[status HTTP, body]`),
> tetapi router/front controller yang menerjemahkan permintaan HTTP menjadi
> panggilan controller belum dipasang. Kontrak endpoint yang akan dipakai
> router dan UI sudah resmi di [docs/api.md](docs/api.md) — contoh `curl`
> di sana berlaku begitu router terpasang.

## Dokumentasi

- [ROADMAP-30-HARI.md](ROADMAP-30-HARI.md) — rencana dan progres 30 hari
- [docs/day-02-struktur-data.md](docs/day-02-struktur-data.md) — rancangan
  struktur data transaksi & kategori
- [docs/api.md](docs/api.md) — dokumentasi endpoint API KasKu
- [docs/testing.md](docs/testing.md) — checklist pengujian manual + hasil uji
- [docs/day-29-retrospektif.md](docs/day-29-retrospektif.md) — yang berhasil,
  kendala, dan pelajaran selama 30 hari

## Roadmap Lanjutan (Day 31–45)

Penyempurnaan harian sampai 31 Desember 2026. Beberapa hal di daftar ini
sudah ada fondasinya dari rangkaian 30 hari pertama (mis. filter kategori,
export CSV, ringkasan bulanan, dokumentasi API) — pada fase ini fokusnya
memperkuat dan melengkapinya, bukan membangun ulang dari nol.

| Day | Tanggal | Fokus |
| --- | --- | --- |
| 31 | 17 Des 2026 | Rapikan README: fitur terbaru & cara menjalankan project |
| 32 | 18 Des 2026 | Tambah/perbaiki validasi input transaksi |
| 33 | 19 Des 2026 | Filter transaksi berdasarkan kategori |
| 34 | 20 Des 2026 | Filter transaksi berdasarkan rentang tanggal |
| 35 | 21 Des 2026 | Ringkasan pemasukan vs pengeluaran per bulan |
| 36 | 22 Des 2026 | Ekspor data transaksi ke CSV |
| 37 | 23 Des 2026 | Pencarian transaksi berdasarkan catatan/deskripsi |
| 38 | 24 Des 2026 | Perbaiki tampilan responsif halaman utama |
| 39 | 25 Des 2026 | Halaman/komponen statistik sederhana (total per kategori) |
| 40 | 26 Des 2026 | Unit test fungsi perhitungan saldo/ringkasan |
| 41 | 27 Des 2026 | Unit test validasi/formatter mata uang |
| 42 | 28 Des 2026 | Rapikan struktur folder, hapus kode mati |
| 43 | 29 Des 2026 | Dokumentasi API/endpoints yang sudah ada |
| 44 | 30 Des 2026 | Aksesibilitas dasar (label form, alt text, fokus keyboard) |
| 45 | 31 Des 2026 | Finalisasi akhir tahun: README/CHANGELOG + verifikasi project |

## Status Pengembangan

Day 30 (16 Desember 2026) menutup rangkaian awal KasKu: fondasi data,
logika inti, tampilan, sampai backend dan dokumentasi API sudah dibangun
satu langkah nyata per hari, tanpa commit kosong. Mulai Day 31
(17 Desember 2026) project dilanjutkan dengan penyempurnaan kecil setiap
hari sampai akhir Desember 2026 sesuai roadmap lanjutan di atas.

## Pengembang

**Ramdani Nastian** — Mahasiswa Teknik Informatika, Universitas Bina Insani Bekasi
GitHub: [@Ramxna21](https://github.com/Ramxna21)
