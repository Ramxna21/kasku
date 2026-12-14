# Pengujian KasKu

> Day 28 (14 Desember 2026) — checklist pengujian manual dan hasil
> uji terakhir. Dokumen ini pasangan `docs/api.md` (Day 26):
> kontrak endpoint di sana, cara membuktikan perilakunya di sini.

KasKu belum punya test runner otomatis (unit test direncanakan
setelah roadmap 30 hari), jadi pengujian saat ini dua lapis:

1. **Uji asap logika** — fungsi murni di `assets/js/` dijalankan
   langsung (Node) dengan data contoh Day 5. Cepat, tanpa browser
   dan tanpa database.
2. **Checklist manual UI** — halaman dibuka di browser dan tiap
   alur dicoba seperti pengguna. Wajib diulang setiap kali
   `index.html`, `assets/css/style.css`, atau modul UI berubah.

## Cara menjalankan

- UI: buka `index.html` lewat server statis lokal, mis.
  `python3 -m http.server 8000`, lalu kunjungi
  `http://localhost:8000`. (Modul ES tidak jalan dari `file://`
  di sebagian browser.)
- Uji asap logika: impor modul yang mau diuji dari berkas `.mjs`
  sementara lalu jalankan `node berkas-uji.mjs`. Fungsi yang
  aman diuji begini adalah fungsi murni: `format.js`, `data.js`,
  `saldo.js`, `filter.js`, `transaksi.js`, `chart.js`
  (`modelGrafikPengeluaran`), dan `export.js`
  (`buatCsvTransaksi`). Fungsi yang menyentuh DOM
  (`render*`, `pasang*`, `unduhCsvTransaksi`) hanya bisa diuji
  lewat checklist manual.
- Backend PHP: controller (Day 23–25) menerima array dan
  mengembalikan `[status HTTP, body array]`, jadi bisa diuji
  tanpa server web begitu PHP + MySQL tersedia. Router HTTP
  belum ada (lihat `docs/api.md`), jadi contoh `curl` di sana
  belum bisa dijalankan apa adanya.

## Checklist manual UI

Tandai tiap baris saat menguji; satu baris gagal = catat di
bagian "Temuan" hasil uji, jangan langsung ditandai lolos.

### Dashboard & ringkasan (Day 14–17)

- [ ] Kartu ringkasan menampilkan total pemasukan, total
  pengeluaran, dan saldo yang sama dengan hitungan manual dari
  daftar transaksi yang tampil.
- [ ] Saldo negatif (pengeluaran lebih besar) tampil dengan
  tanda/status yang benar, bukan angka positif.
- [ ] Tabel transaksi terurut terbaru dulu, tanggal tampil
  format Indonesia (mis. "14 Desember 2026"), jumlah tampil
  format Rupiah (mis. "Rp25.000").

### Tambah, ubah, hapus transaksi (Day 8–11, 18)

- [ ] Tambah transaksi valid: baris baru muncul, ringkasan dan
  grafik ikut berubah tanpa muat ulang halaman.
- [ ] Form menolak jumlah kosong, nol, atau negatif dengan pesan
  error di field jumlah, bukan diam saja.
- [ ] Form menolak deskripsi kosong dan tanggal tidak valid.
- [ ] Kategori yang ditawarkan sesuai tipe: memilih pemasukan
  hanya menampilkan kategori pemasukan, begitu pula sebaliknya.
- [ ] Ubah transaksi: hanya field yang diubah yang berubah,
  field lain (termasuk catatan) tetap.
- [ ] Hapus transaksi meminta konfirmasi; membatalkan konfirmasi
  tidak menghapus apa pun, menyetujui menghapus baris dan
  memperbarui ringkasan.

### Filter (Day 12–13)

- [ ] Filter kategori hanya menampilkan transaksi kategori itu;
  pilihan "semua kategori" mengembalikan daftar penuh.
- [ ] Filter bulan/tahun hanya menampilkan transaksi periode
  itu, termasuk batas awal dan akhir bulan.
- [ ] Kombinasi filter kategori + periode menghasilkan irisan
  keduanya, dan ringkasan mengikuti hasil filter.
- [ ] Filter yang hasilnya kosong menampilkan keadaan kosong
  yang jelas, bukan tabel rusak atau error.

### Grafik, responsive, dark mode (Day 19–21)

- [ ] Grafik batang pengeluaran per kategori: kategori terbesar
  batangnya paling panjang, label dan nominalnya terbaca.
- [ ] Tanpa pengeluaran pada periode terpilih, grafik
  menampilkan keadaan kosong, bukan batang nol yang membingungkan.
- [ ] Lebar HP (±360px): tidak ada scroll mendatar, kartu
  ringkasan dan tabel tetap terbaca, tombol bisa diketuk.
- [ ] Toggle dark mode mengubah seluruh halaman (termasuk tabel
  dan form), teks tetap kontras, dan pilihan tema bertahan
  setelah halaman dimuat ulang.

### Export CSV (Day 27)

- [ ] Export menghasilkan berkas `kasku-transaksi-YYYY-MM-DD.csv`
  dengan header `tanggal,deskripsi,kategori,tipe,jumlah,jumlah_bertanda,catatan`.
- [ ] Jumlah baris CSV sama dengan jumlah transaksi yang sedang
  tampil (setelah filter), urutannya sama.
- [ ] Deskripsi/catatan yang mengandung koma atau tanda kutip
  tidak menggeser kolom saat dibuka di spreadsheet.
- [ ] Kolom `jumlah_bertanda` negatif untuk pengeluaran, dan
  `SUM` kolom itu sama dengan perubahan saldo periode tersebut.
- [ ] Export saat daftar kosong menghasilkan berkas berisi
  header saja, bukan berkas kosong atau error.

### API / backend (Day 22–26)

- [ ] `GET /api/transaksi` mengembalikan daftar terbaru dulu
  dengan `meta.total` yang benar (setelah router terpasang).
- [ ] Filter tidak valid (mis. `bulan=13`, `dari` setelah
  `sampai`) ditolak `422` dengan pesan di `error`.
- [ ] `POST /api/transaksi` valid membalas `201`; data tidak
  valid `422`; body bukan JSON `400`.
- [ ] `PATCH /api/transaksi/{id}` parsial hanya mengubah field
  yang dikirim; `id` tidak ada membalas `404`.
- [ ] `DELETE /api/transaksi/{id}` membalas salinan transaksi
  yang dihapus; mengulang hapus pada `id` sama membalas `404`.
- [ ] `GET /api/laporan/bulanan` untuk bulan berjalan tidak
  menghitung hari yang belum terjadi, dan `bulan_lalu`
  selisihnya sama dengan bulan ini dikurangi bulan lalu.

## Hasil uji — 14 Desember 2026 (Day 28)

Lingkungan: Node v24, modul `assets/js/` dari commit Day 27,
data contoh `TRANSAKSI_CONTOH` (18 transaksi, 13 kategori
bawaan). Uji asap logika dijalankan sebagai skrip `.mjs`
sementara; 11 pemeriksaan, **11 lolos, 0 gagal**:

| # | Pemeriksaan | Hasil |
| --- | --- | --- |
| 1 | `formatRupiah(25000)` menghasilkan "Rp25.000" | Lolos |
| 2 | `formatTanggal('2026-12-14')` menghasilkan "14 Desember 2026" | Lolos |
| 3 | `isTanggalValid('2026-02-30')` menolak tanggal mustahil | Lolos |
| 4 | Data contoh terisi: 18 transaksi, 13 kategori | Lolos |
| 5 | `hitungRingkasanSaldo` konsisten dengan hitungan manual: pemasukan Rp4.550.000, pengeluaran Rp623.500, saldo Rp3.926.500, status surplus | Lolos |
| 6 | `terapkanFilter` per kategori hanya mengembalikan kategori tersebut (6 baris untuk kategori contoh pertama) | Lolos |
| 7 | Tambah → ubah jumlah → hapus (dengan konfirmasi) berjalan berurutan pada daftar yang sama | Lolos |
| 8 | Tambah transaksi tidak valid (kategori tidak ada, jumlah negatif, tanggal rusak, deskripsi kosong) ditolak error | Lolos |
| 9 | `buatCsvTransaksi` menghasilkan header sesuai Day 27, 19 baris (header + 18 transaksi), dan `escapeSelCsv` mengutip koma/tanda kutip dengan benar | Lolos |
| 10 | Export daftar kosong menghasilkan header saja | Lolos |
| 11 | `modelGrafikPengeluaran` menghasilkan model grafik (total, batang per kategori, skala) dari data contoh | Lolos |

Catatan kejujuran hasil uji:

- Yang **belum** diuji pada putaran ini: checklist manual UI di
  browser (tampilan, responsive, dark mode, unduhan CSV) dan
  backend PHP/MySQL secara langsung — lingkungan uji kali ini
  tidak punya browser interaktif untuk KasKu maupun PHP/MySQL,
  dan router HTTP memang belum ada. Baris-baris itu tetap
  berstatus belum diuji, bukan lolos.
- Dua kegagalan pada percobaan pertama berasal dari skrip uji
  (nama field `totalPemasukan` vs `total_pemasukan`, dan bentuk
  kembalian `tambahTransaksi` yang `{ daftar, transaksi }`),
  bukan dari kode KasKu; setelah skrip disesuaikan dengan API
  sebenarnya, seluruh pemeriksaan lolos. Pelajarannya: baca
  bentuk kembalian fungsi sebelum menulis uji.

## Kriteria lolos & pelaporan temuan

- Sebuah putaran uji dianggap lolos bila seluruh uji asap
  logika lolos dan tidak ada baris checklist manual yang gagal
  pada area yang berubah sejak putaran sebelumnya.
- Temuan dicatat dengan format: area, langkah reproduksi,
  hasil yang diharapkan, hasil sebenarnya, dan berkas terkait.
  Perbaikan temuan menjadi commit tersendiri, lalu baris
  checklist-nya diuji ulang.
- Hasil tiap putaran ditambahkan sebagai sub-bagian baru di
  "Hasil uji" dengan tanggalnya, tanpa menghapus hasil lama,
  supaya regresi terlihat dari riwayat dokumen ini.
