# Changelog — KasKu

Semua perubahan penting project KasKu dicatat di file ini.
Project dibangun satu commit nyata per hari selama 45 hari
(17 November–31 Desember 2026), mengikuti
[ROADMAP-30-HARI.md](ROADMAP-30-HARI.md) lalu roadmap lanjutan
Day 31–45 di [README.md](README.md#roadmap-lanjutan-day-3145).

## [1.0.0] — 31 Desember 2026 (Day 45)

Rilis penutup rangkaian 45 hari. Tidak ada fitur baru di hari terakhir ini —
fokusnya finalisasi: README diperbarui ke kondisi akhir project, changelog
ini ditulis, dan project diverifikasi dari clone bersih.

### Verifikasi akhir tahun (31 Desember 2026)

- **64 unit test lulus, 0 gagal** (17 suite) dengan
  `node --test "tests/*.test.mjs"` — tanpa dependensi, tanpa `npm install`.
- Semua modul di `assets/js/` lolos `node --check`.
- `index.html` terlayani HTTP 200 dari server statis lokal dan memakai data
  contoh, jadi frontend bisa dicoba tanpa database.
- Catatan kecil: pola glob `"tests/*.test.mjs"` adalah cara yang benar
  menjalankan seluruh test di Node versi sekarang.

### Keterbatasan yang masih terbuka

- Router/front controller PHP belum dipasang: logika endpoint selesai di
  level controller (menerima array, mengembalikan `[status HTTP, body]`),
  dan kontraknya resmi di [docs/api.md](docs/api.md), tetapi penerjemah
  permintaan HTTP → panggilan controller belum ada. Ini langkah lanjutan
  pertama bila project diteruskan.

## Day 31–45 — Penyempurnaan (17–31 Desember 2026)

- **Day 31** — README dirapikan: fitur terbaru, prasyarat, cara menjalankan,
  dan roadmap lanjutan Day 31–45.
- **Day 32** — Validasi input transaksi diperketat: jumlah maks 2 desimal,
  catatan maks 1000 karakter, tipe field ketat.
- **Day 33** — Filter transaksi per kategori dipasang di halaman utama
  (dropdown + daftar tersaring via `app.js`).
- **Day 34** — Filter rentang tanggal (`filter-tanggal.js` + input tanggal
  mulai/selesai).
- **Day 35** — Ringkasan pemasukan vs pengeluaran per bulan di halaman
  utama (`ringkasan-bulanan.js` + tabel per bulan).
- **Day 36** — Tombol ekspor CSV di halaman utama, mengunduh hasil filter
  kategori/rentang tanggal (`export.js`).
- **Day 37** — Pencarian transaksi berdasarkan catatan/deskripsi
  (`pencarian.js`).
- **Day 38** — Tampilan responsif halaman utama diperbaiki untuk layar
  kecil (kontrol filter/pencarian/ekspor dan tabel ringkasan bulanan).
- **Day 39** — Statistik total per kategori (`statistik-kategori.js` +
  tabel pemasukan/pengeluaran per kategori).
- **Day 40** — Unit test perhitungan saldo/ringkasan
  (`tests/saldo.test.mjs`, 23 test `node:test`).
- **Day 41** — Unit test validasi/formatter mata uang
  (`tests/validasi-format.test.mjs`, 41 test).
- **Day 42** — Struktur folder dirapikan dan kode mati dibersihkan.
- **Day 43** — Dokumentasi API dilengkapi: perilaku filter, aturan field
  body, contoh error, peta fitur UI Day 33–39 vs endpoint.
- **Day 44** — Aksesibilitas dasar: skip link, label section, petunjuk
  kontrol filter/pencarian, fokus keyboard konsisten, gerakan minimal &
  kontras paksa (`aksesibilitas.css`).
- **Day 45** — Finalisasi akhir tahun: README + changelog ini, verifikasi
  project dari clone bersih, rangkuman capaian 45 hari.

## Day 1–30 — Fondasi (17 November–16 Desember 2026)

- **Day 1–5** — Inisiasi project (README, roadmap, halaman awal), rancangan
  struktur data, skema database `kategori` & `transaksi`, helper format
  Rupiah/tanggal Indonesia, data contoh (seed).
- **Day 6–14** — Model kategori dan transaksi (dengan validasi), tambah /
  tampil / edit / hapus transaksi, filter per kategori dan per bulan/tahun,
  perhitungan total pemasukan, pengeluaran, dan saldo.
- **Day 15–21** — Layout dashboard, kartu ringkasan saldo, tabel transaksi,
  form tambah transaksi + validasi UI, grafik batang pengeluaran per
  kategori, tampilan responsif layar HP, dark mode dengan toggle tema.
- **Day 22–26** — Backend PHP: koneksi database PDO dari environment
  variable, controller transaksi (daftar, tambah, ubah, hapus), controller
  laporan ringkasan bulanan, dokumentasi endpoint API (`docs/api.md`).
- **Day 27–30** — Ekspor transaksi ke CSV, checklist pengujian manual +
  hasil uji (`docs/testing.md`), retrospektif 30 hari
  (`docs/day-29-retrospektif.md`), penyempurnaan README final.

## Capaian 45 hari

- Aplikasi catatan keuangan pribadi full-stack sederhana: catat transaksi
  (tambah/tampil/edit/hapus), dashboard saldo, filter kategori/bulan/rentang
  tanggal, pencarian catatan, ringkasan per bulan, statistik per kategori,
  grafik pengeluaran, ekspor CSV, format Rupiah & tanggal Indonesia,
  tampilan responsif + dark mode, dan aksesibilitas dasar.
- Backend PHP (MVC sederhana, PDO) dengan model, controller, skema MySQL,
  dan kontrak API terdokumentasi.
- 64 unit test tanpa dependensi yang menjaga perhitungan saldo, ringkasan,
  validasi, dan formatter mata uang.
- Satu commit nyata setiap hari selama 45 hari — tanpa commit kosong.
