# Dokumentasi API KasKu

> Day 26 (12 Desember 2026) — dokumentasi endpoint API KasKu,
> mengikuti controller yang sudah dibuat di Day 23–25:
> `backend/controllers/TransaksiController.php` dan
> `backend/controllers/LaporanController.php`.

API KasKu adalah jembatan antara tampilan (HTML/CSS/JS di
`index.html` dan `assets/`) dan database MySQL lewat model
`backend/models/Transaksi.php` (Day 7) serta koneksi PDO di
`backend/config/database.php` (Day 22).

## Status implementasi

Logika tiap endpoint sudah selesai di level controller: setiap
method menerima array (query string / body yang sudah diparsing)
dan mengembalikan pasangan `[status HTTP, body array]`, tanpa
membaca superglobal (`$_GET`/`$_POST`) dan tanpa mencetak output
sendiri. Pola ini membuat endpoint mudah diuji tanpa server web
(lihat rencana pengujian di `docs/testing.md`, Day 28).

Yang **belum** ada adalah router/front controller yang
menerjemahkan permintaan HTTP menjadi panggilan controller lalu
mencetak hasilnya sebagai JSON (lewat `respondJson()` di
`TransaksiController`). Jadi kontrak di bawah ini adalah kontrak
resmi yang akan dipakai router dan sisi UI; contoh `curl` di
dokumen ini berlaku begitu router terpasang dan server PHP
berjalan, mis. `php -S localhost:8000`.

## Konvensi umum

- **Base URL (lokal):** `http://localhost:8000`
- **Format data:** JSON, baik untuk body permintaan
  (`Content-Type: application/json`) maupun respons.
- **Bentuk respons sukses:** selalu dibungkus kunci `data`.

  ```json
  { "data": { } }
  ```

- **Bentuk respons error:** selalu dibungkus kunci `error`
  berisi pesan berbahasa Indonesia yang aman ditampilkan ke
  pengguna. Detail internal (SQL, stack trace) tidak pernah
  dibocorkan.

  ```json
  { "error": "Jumlah harus lebih dari 0." }
  ```

- **Tanggal** memakai format ISO `YYYY-MM-DD`, **jumlah uang**
  berupa angka Rupiah tanpa pemisah ribuan (mis. `25000`, bukan
  `"Rp25.000"`; pemformatan tampilan urusan
  `assets/js/format.js`, Day 4).
- **Autentikasi:** belum ada — KasKu saat ini aplikasi pribadi
  satu pengguna yang berjalan lokal.

### Kode status HTTP

| Kode | Arti | Kapan muncul |
| --- | --- | --- |
| 200 | Berhasil | Daftar, ubah, hapus, dan laporan |
| 201 | Berhasil dibuat | Tambah transaksi (`POST`) |
| 400 | Permintaan tidak valid | Body `POST`/`PUT`/`PATCH` bukan JSON valid / bukan objek |
| 404 | Tidak ditemukan | `id` transaksi tidak ada (ubah/hapus) |
| 422 | Data tidak valid | Gagal validasi model atau filter (pesan di `error`) |
| 500 | Kegagalan server | Database/server bermasalah; coba lagi nanti |

## Objek transaksi

Bentuk satu transaksi sama di semua endpoint — sama dengan
`Transaksi::toArray()` dan contoh JSON di
`docs/day-02-struktur-data.md`. Kategori disematkan di dalam tiap
transaksi supaya UI tidak perlu permintaan tambahan:

```json
{
  "id": 12,
  "kategori_id": 6,
  "kategori": {
    "id": 6,
    "nama": "Makanan & Minuman",
    "tipe": "pengeluaran",
    "ikon": "🍜",
    "warna": "#f59e0b"
  },
  "tipe": "pengeluaran",
  "jumlah": 25000,
  "tanggal": "2026-12-09",
  "deskripsi": "Makan siang di warteg",
  "catatan": "Nasi + ayam goreng + es teh",
  "created_at": "2026-12-09 12:30:00",
  "updated_at": "2026-12-09 12:30:00"
}
```

| Field | Tipe | Keterangan |
| --- | --- | --- |
| `id` | integer | ID transaksi |
| `kategori_id` | integer | ID kategori (lihat daftar kategori bawaan di `backend/models/Kategori.php`, Day 6) |
| `kategori` | objek | `id`, `nama`, `tipe`, `ikon`, `warna` kategori tersebut |
| `tipe` | string | `pemasukan` atau `pengeluaran` |
| `jumlah` | number | Nominal Rupiah, harus lebih dari 0, maks. 2 angka di belakang koma |
| `tanggal` | string | `YYYY-MM-DD` |
| `deskripsi` | string | Wajib diisi, maks. 255 karakter |
| `catatan` | string \| null | Opsional, maks. 1.000 karakter |
| `created_at` / `updated_at` | string | Diisi otomatis database |

## Endpoint transaksi

### `GET /api/transaksi` — daftar transaksi

Mengembalikan daftar transaksi, **terbaru dulu**. Semua filter
opsional dan boleh digabung; aturan filternya mengikuti filter
di sisi UI (`assets/js/filter.js`, Day 12–13).

| Parameter query | Contoh | Keterangan |
| --- | --- | --- |
| `tipe` | `pengeluaran` | Hanya `pemasukan` atau `pengeluaran` |
| `kategori_id` | `6` | Hanya kategori tersebut |
| `dari` + `sampai` | `2026-12-01` + `2026-12-31` | Rentang tanggal inklusif |
| `tahun` + `bulan` | `2026` + `12` | Alternatif `dari`/`sampai` untuk satu bulan kalender |

```bash
curl "http://localhost:8000/api/transaksi?tahun=2026&bulan=12&tipe=pengeluaran"
```

Respons `200` — `meta.total` adalah jumlah baris yang
dikembalikan:

```json
{
  "data": [ { "id": 12, "deskripsi": "Makan siang di warteg" } ],
  "meta": { "total": 1 }
}
```

Filter yang tidak valid (mis. `bulan=13`, atau `dari` setelah
`sampai`) ditolak `422` dengan pesan penjelasan di `error`.

### `POST /api/transaksi` — tambah transaksi

Body JSON:

```bash
curl -X POST "http://localhost:8000/api/transaksi" \
  -H "Content-Type: application/json" \
  -d '{
    "kategori_id": 6,
    "tipe": "pengeluaran",
    "jumlah": 25000,
    "tanggal": "2026-12-09",
    "deskripsi": "Makan siang di warteg",
    "catatan": "Nasi + ayam goreng + es teh"
  }'
```

| Field body | Wajib | Keterangan |
| --- | --- | --- |
| `kategori_id` | ya | Kategori harus dipilih dan ada |
| `tipe` | ya | `pemasukan` atau `pengeluaran`, sejalan dengan tipe kategorinya |
| `jumlah` | ya | Angka lebih dari 0, maks. 2 angka di belakang koma (mis. `0.001` ditolak `422`) |
| `deskripsi` | ya | Maks. 255 karakter |
| `tanggal` | tidak | Boleh dikosongkan, berarti hari ini |
| `catatan` | tidak | Teks bebas opsional, maks. 1.000 karakter; spasi saja dianggap kosong (`null`) |

Respons `201`: `{ "data": <transaksi yang baru dibuat> }`
(termasuk `id` dan kategori tersemat). Data tidak valid → `422`,
body bukan JSON valid → `400`.

### `PUT` / `PATCH /api/transaksi/{id}` — ubah transaksi

Body JSON **parsial**: hanya field yang dikirim yang berubah,
sisanya dipertahankan. Field yang dikenal sama dengan `POST`;
mengirim `"catatan": null` mengosongkan catatan. Body tanpa satu
pun field yang dikenal ditolak `422`, supaya permintaan kosong
tidak terlihat berhasil.

```bash
curl -X PATCH "http://localhost:8000/api/transaksi/12" \
  -H "Content-Type: application/json" \
  -d '{ "jumlah": 30000 }'
```

Respons `200`: `{ "data": <transaksi setelah diubah> }`.
`id` tidak ditemukan → `404`, data tidak valid → `422`, body
bukan JSON valid → `400`.

### `DELETE /api/transaksi/{id}` — hapus transaksi

Menghapus transaksi tersebut; kategori tidak ikut terhapus.
Konfirmasi sebelum menghapus adalah urusan UI
(`assets/js/transaksi.js`, Day 11) — endpoint ini langsung
menghapus begitu dipanggil.

```bash
curl -X DELETE "http://localhost:8000/api/transaksi/12"
```

Respons `200`: `{ "data": <transaksi yang dihapus> }` — salinan
terakhirnya dikembalikan supaya UI bisa menampilkan ringkasan
atau tombol urungkan (undo) tanpa `GET` tambahan. `id` tidak
ditemukan → `404`.

## Endpoint laporan

### `GET /api/laporan/bulanan` — ringkasan bulanan

Ringkasan satu bulan kalender. `tahun` dan `bulan` boleh
dikosongkan (berarti bulan berjalan); kalau diisi, keduanya
harus diisi bersama.

```bash
curl "http://localhost:8000/api/laporan/bulanan?tahun=2026&bulan=12"
```

Respons `200`:

```json
{
  "data": {
    "periode": {
      "tahun": 2026,
      "bulan": 12,
      "label": "Desember 2026",
      "dari": "2026-12-01",
      "sampai": "2026-12-12"
    },
    "total_pemasukan": 3500000,
    "total_pengeluaran": 80000,
    "saldo": 3420000,
    "jumlah_transaksi": 4,
    "jumlah_pemasukan": 1,
    "jumlah_pengeluaran": 3,
    "per_kategori": [
      {
        "kategori_id": 6,
        "nama": "Makanan & Minuman",
        "tipe": "pengeluaran",
        "ikon": "🍜",
        "warna": "#f59e0b",
        "total": 65000,
        "jumlah_transaksi": 2
      }
    ],
    "pengeluaran_terbesar": {
      "kategori_id": 6,
      "nama": "Makanan & Minuman",
      "tipe": "pengeluaran",
      "ikon": "🍜",
      "warna": "#f59e0b",
      "total": 65000,
      "jumlah_transaksi": 2
    },
    "rata_rata_harian_pengeluaran": 6666.67,
    "bulan_lalu": {
      "periode": { "tahun": 2026, "bulan": 11, "label": "November 2026" },
      "total_pemasukan": 3500000,
      "total_pengeluaran": 350000,
      "saldo": 3150000,
      "selisih_pemasukan": 0,
      "selisih_pengeluaran": -270000,
      "selisih_saldo": 270000
    }
  }
}
```

Catatan perilaku:

- `saldo` = `total_pemasukan` − `total_pengeluaran`, sama
  dengan perhitungan kartu ringkasan di dashboard
  (`assets/js/saldo.js`, Day 14).
- Untuk bulan berjalan, `sampai` dibatasi hari ini, jadi
  ringkasan tidak menghitung hari yang belum terjadi;
  `rata_rata_harian_pengeluaran` dibagi jumlah hari yang sudah
  berjalan.
- `per_kategori` diurutkan dari total terbesar dan mencakup
  pemasukan maupun pengeluaran. `pengeluaran_terbesar` adalah
  entri pengeluaran pertama di daftar itu, atau `null` bila
  bulan itu belum ada pengeluaran.
- `bulan_lalu` membandingkan total bulan ini dengan bulan
  sebelumnya: `selisih_*` = bulan ini − bulan lalu (negatif
  berarti turun).
- Daftar transaksi bulan itu sendiri tetap diambil lewat
  `GET /api/transaksi?tahun=2026&bulan=12` — endpoint laporan
  hanya mengembalikan angka ringkasannya.

Filter tidak valid ditolak `422`: bulan di luar 1–12, tahun di
luar 2000–2100, hanya salah satu dari `tahun`/`bulan` yang
diberikan, atau bulan yang diminta belum dimulai.

## Ringkasan endpoint

| Method | Endpoint | Fungsi | Controller |
| --- | --- | --- | --- |
| `GET` | `/api/transaksi` | Daftar + filter transaksi | `TransaksiController::index` |
| `POST` | `/api/transaksi` | Tambah transaksi | `TransaksiController::store` |
| `PUT`/`PATCH` | `/api/transaksi/{id}` | Ubah transaksi (parsial) | `TransaksiController::update` |
| `DELETE` | `/api/transaksi/{id}` | Hapus transaksi | `TransaksiController::destroy` |
| `GET` | `/api/laporan/bulanan` | Ringkasan bulanan | `LaporanController::bulanan` |

## Belum termasuk (pengembangan berikutnya)

- Router/front controller HTTP yang memanggil controller di
  atas (kontraknya sudah dikunci dokumen ini).
- Endpoint kategori tersendiri (`GET /api/kategori`) — saat ini
  daftar kategori bawaan masih dari
  `backend/models/Kategori.php` dan kategori tersemat di tiap
  transaksi.
- Paginasi daftar transaksi, autentikasi, dan export CSV
  (export dikerjakan di sisi UI, `assets/js/export.js`,
  Day 27).
