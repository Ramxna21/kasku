# KasKu — Aplikasi Catatan Keuangan Pribadi

KasKu adalah aplikasi web full-stack sederhana untuk mencatat pemasukan dan
pengeluaran harian, melihat saldo, dan membaca ringkasan keuangan per bulan.

Project ini dibangun **bertahap selama 30 hari** (17 November–16 Desember 2026)
— satu langkah kecil setiap hari, satu commit setiap hari. Progres hariannya
bisa diikuti di [ROADMAP-30-HARI.md](ROADMAP-30-HARI.md), dan catatan
penutupnya ada di [docs/day-29-retrospektif.md](docs/day-29-retrospektif.md).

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
│       ├── format.js           # format Rupiah & tanggal Indonesia
│       ├── data.js             # data contoh (seed) untuk pengembangan
│       ├── transaksi.js        # tambah / tampil / edit / hapus transaksi
│       ├── filter.js           # filter per kategori & per bulan/tahun
│       ├── saldo.js            # total pemasukan, pengeluaran, saldo
│       ├── form.js             # form tambah transaksi + validasi UI
│       ├── chart.js            # grafik pengeluaran per kategori
│       ├── export.js           # export transaksi ke CSV
│       └── tema.js             # toggle dark mode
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
└── docs/
    ├── day-02-struktur-data.md # rancangan struktur data
    ├── api.md                  # dokumentasi endpoint API
    ├── testing.md              # checklist pengujian manual + hasil uji
    └── day-29-retrospektif.md  # retrospektif 30 hari
```

## Cara Menjalankan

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

## Penutup 30 Hari

Day 30 (16 Desember 2026) menutup rangkaian awal KasKu: fondasi data,
logika inti, tampilan, sampai backend dan dokumentasi API sudah dibangun
satu langkah nyata per hari, tanpa commit kosong. Project ini dilanjutkan
dengan penyempurnaan kecil sampai akhir Desember 2026.

## Pengembang

**Ramdani Nastian** — Mahasiswa Teknik Informatika, Universitas Bina Insani Bekasi
GitHub: [@Ramxna21](https://github.com/Ramxna21)
