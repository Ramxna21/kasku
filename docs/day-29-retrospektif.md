# Retrospektif KasKu — Day 29

> Day 29 (15 Desember 2026) — menengok 28 hari pertama sebelum
> penutup roadmap 30 hari di Day 30. Dokumen ini mencatat yang
> berhasil, kendala yang masih terbuka, dan pelajaran yang dibawa
> ke pengembangan berikutnya.

KasKu dibangun dengan aturan sederhana: satu langkah kecil nyata
setiap hari, satu commit setiap hari, tanpa commit kosong. Dari
17 November sampai 14 Desember 2026 aturan itu menghasilkan
28 commit berurutan (Day 1–28), masing-masing menambah atau
memperbaiki sesuatu yang bisa ditunjuk di repo.

## Yang berhasil

### Fondasi dulu, fitur kemudian (Day 1–7)

- Roadmap ditulis sebelum kode, jadi setiap hari tidak perlu
  memutuskan ulang mau mengerjakan apa.
- Struktur data (Day 2) dan skema SQL (Day 3) mendahului model
  PHP (Day 6–7), sehingga nama field konsisten dari database
  sampai UI: `tanggal`, `deskripsi`, `kategori`, `tipe`,
  `jumlah`, `catatan`.
- Helper format Rupiah dan tanggal Indonesia (Day 4) dibuat
  sekali di awal dan dipakai di tabel, kartu ringkasan, grafik,
  sampai export CSV — tidak ada format angka yang ditulis ulang
  di tempat lain.

### Logika inti sebagai fungsi murni (Day 8–14)

- Tambah, tampil, ubah, hapus transaksi (Day 8–11), filter
  kategori dan periode (Day 12–13), serta hitung saldo (Day 14)
  dipisah per modul di `assets/js/`.
- Karena fungsi perhitungan tidak menyentuh DOM, semuanya bisa
  diuji langsung dengan Node memakai data contoh Day 5 —
  terbukti di uji asap Day 28: 11 pemeriksaan, 11 lolos.

### Tampilan menyusul setelah logika stabil (Day 15–21)

- Layout, kartu ringkasan, dan tabel (Day 15–17) hanya
  menampilkan hasil fungsi yang sudah ada, jadi tidak ada
  perhitungan yang bersembunyi di kode tampilan.
- Form dengan validasi UI (Day 18), grafik batang pengeluaran
  per kategori (Day 19), responsive layar HP (Day 20), dan
  dark mode (Day 21) masing-masing satu hari, satu fokus.

### Backend dan dokumentasi menutup rangkaian (Day 22–28)

- Konfigurasi PDO (Day 22), controller transaksi index/store
  dan update/destroy (Day 23–24), serta laporan bulanan
  (Day 25) mengikuti kontrak yang sama dengan frontend.
- Dokumentasi API (Day 26), export CSV (Day 27), dan checklist
  pengujian (Day 28) membuat project bisa dipahami dan
  diverifikasi orang lain, bukan hanya penulisnya.

## Kendala yang masih terbuka

- **Router HTTP belum ada.** Controller Day 23–25 menerima array
  dan mengembalikan `[status HTTP, body array]`, tetapi belum
  ada lapisan yang memetakan URL seperti `GET /api/transaksi`
  ke controller. Contoh `curl` di `docs/api.md` karena itu
  belum bisa dijalankan apa adanya.
- **Frontend dan backend belum tersambung.** Dashboard masih
  bekerja dengan data contoh/keadaan lokal; belum ada pemanggilan
  API dari `assets/js/` ke backend PHP, dan belum ada
  penyimpanan permanen di sisi pengguna.
- **Belum ada test runner otomatis.** Pengujian masih berupa
  uji asap manual (skrip `.mjs` sementara) plus checklist UI di
  `docs/testing.md`. Pemeriksaan yang sama harus ditulis ulang
  setiap kali mau dijalankan.
- **Belum ada autentikasi.** Skema saat ini mengasumsikan satu
  pengguna; tabel pengguna dan kepemilikan transaksi per akun
  belum dirancang.
- **README belum final.** Bagian cara menjalankan masih versi
  awal; penyempurnaan lengkapnya memang dijadwalkan di Day 30.

## Pelajaran

1. **Langkah kecil harian mengalahkan sesi maraton.** Satu modul
   per hari membuat progres terlihat di riwayat commit dan tidak
   ada hari yang habis hanya untuk memutuskan mulai dari mana.
2. **Roadmap adalah alat anti-macet.** Ketika lelah, pekerjaan
   hari itu sudah diputuskan kemarin; yang tersisa hanya
   mengerjakannya.
3. **Fungsi murni mudah diuji, kode DOM tidak.** Memisahkan
   perhitungan dari render sejak awal membuat uji asap Day 28
   bisa jalan tanpa browser dan tanpa database.
4. **Dokumentasi adalah bagian dari fitur.** `docs/api.md` dan
   `docs/testing.md` memaksa kontrak endpoint dan perilaku UI
   dipikirkan eksplisit, bukan sekadar "sepertinya jalan".
5. **Jujur soal yang belum selesai.** Mencatat router, integrasi
   frontend–backend, dan test otomatis sebagai kendala terbuka
   lebih berguna daripada mengklaim project sudah lengkap.

## Langkah berikutnya

- **Day 30 (16 Desember 2026):** penyempurnaan README final —
  cara menjalankan lengkap dan struktur project terkini —
  sebagai penutup roadmap 30 hari.
- **Setelah Day 30:** pengembangan dilanjutkan sampai akhir
  Desember 2026 dengan fokus kecil harian (validasi, filter,
  ringkasan, export, pencarian, statistik, unit test,
  dokumentasi, aksesibilitas), termasuk menutup kendala di atas
  satu per satu, dimulai dari yang paling terasa manfaatnya:
  unit test untuk fungsi perhitungan dan validasi.
