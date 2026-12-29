# Dokumentasi API KasKu

> Day 26 (12 Desember 2026) — dokumentasi endpoint API KasKu,
> mengikuti controller yang sudah dibuat di Day 23–25:
> `backend/controllers/TransaksiController.php` dan
> `backend/controllers/LaporanController.php`.
>
> Day 43 (29 Desember 2026) — diverifikasi ulang terhadap kedua
> controller dan model `Transaksi` saat ini: ditambah perilaku
> filter yang sebelumnya belum tertulis (filter kosong, rentang
> satu sisi, prioritas `dari`/`sampai`), aturan field body
> (field asing diabaikan, batas jumlah, tanggal masa depan),
> contoh pesan error nyata, dan peta fitur UI Day 33–39 yang
> bukan endpoint API. Tidak ada endpoint baru sejak Day 26.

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

Perilaku filter persisnya (dari `parseFilter()` dan
`parsePeriode()` di `TransaksiController`):

- Nilai kosong dianggap tidak ada filter: `?tipe=&kategori_id=`
  sama dengan tanpa filter sama sekali.
- `dari` dan `sampai` boleh diberikan satu sisi saja — mis.
  hanya `dari=2026-12-01` berarti "sejak tanggal itu", hanya
  `sampai=2026-12-31` berarti "sampai tanggal itu". Keduanya
  inklusif.
- Bila `dari`/`sampai` diberikan bersama `tahun`/`bulan`,
  `dari`/`sampai` yang dipakai karena lebih spesifik;
  `tahun`/`bulan` diabaikan.
- `tahun` dan `bulan` harus diberikan bersamaan (salah satu
  saja → `422`), berupa angka, dengan `bulan` 1–12 dan `tahun`
  2000–2100. Untuk bulan berjalan, batas `sampai` hasil
  terjemahannya dibatasi hari ini.
- `kategori_id` harus angka positif (`kategori_id=abc` atau
  `kategori_id=0` → `422`); kategori yang tidak ada di database
  bukan error, hasilnya daftar kosong.
- `tipe` di luar `pemasukan`/`pengeluaran` → `422`.

Contoh respons error filter:

```json
{ "error": "Tanggal 'dari' (2026-12-31) tidak boleh melewati 'sampai' (2026-12-01)." }
```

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
| `kategori_id` | ya | Kategori harus dipilih dan ada; string angka dari form (`"6"`) dinormalisasi menjadi integer |
| `tipe` | ya | `pemasukan` atau `pengeluaran`, sejalan dengan tipe kategorinya |
| `jumlah` | ya | Angka lebih dari 0, maks. Rp999.999.999.999,99, maks. 2 angka di belakang koma (mis. `0.001` ditolak `422`) |
| `deskripsi` | ya | Maks. 255 karakter |
| `tanggal` | tidak | Boleh dikosongkan, berarti hari ini; tanggal di masa depan ditolak `422` |
| `catatan` | tidak | Teks bebas opsional, maks. 1.000 karakter; spasi saja dianggap kosong (`null`) |

Hanya enam field di atas yang dibaca controller
(`fieldTransaksi()`); field asing di body diabaikan dan tidak
ikut tersimpan, jadi mengirim `"id"` atau `"created_at"` sendiri
tidak berpengaruh.

Respons `201`: `{ "data": <transaksi yang baru dibuat> }`
(termasuk `id` dan kategori tersemat). Data tidak valid → `422`
dengan pesan model apa adanya, mis.
`{ "error": "Jumlah harus lebih dari 0." }` atau
`{ "error": "Tanggal tidak boleh di masa depan: '2027-01-01'." }`.
Body kosong, bukan JSON valid, atau JSON bukan objek (mis.
array) → `400`.

### `PUT` / `PATCH /api/transaksi/{id}` — ubah transaksi

Body JSON **parsial**: hanya field yang dikirim yang berubah,
sisanya dipertahankan, lalu seluruh transaksi divalidasi ulang —
termasuk kecocokan `tipe` dengan kategori barunya bila
`kategori_id`/`tipe` ikut berubah. Field yang dikenal sama
dengan `POST` (field asing diabaikan); mengirim
`"catatan": null` mengosongkan catatan. Body tanpa satu pun
field yang dikenal ditolak `422` ("Tidak ada field transaksi
yang diubah; …"), supaya permintaan kosong tidak terlihat
berhasil. `id` nol atau negatif diperlakukan sama dengan `id`
yang tidak ada: `404`.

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

## Fitur UI yang bukan endpoint

Sejak dokumen ini pertama ditulis, halaman utama bertambah
beberapa fitur (Day 33–39). Sebagian punya padanan endpoint di
atas, sebagian murni sisi klien dan **tidak** menambah endpoint
baru:

| Fitur UI | Modul | Padanan API |
| --- | --- | --- |
| Filter per kategori (Day 33) | `assets/js/filter.js` | `GET /api/transaksi?kategori_id=…` |
| Filter rentang tanggal (Day 34) | `assets/js/filter-tanggal.js` | `GET /api/transaksi?dari=…&sampai=…` |
| Ringkasan pemasukan vs pengeluaran per bulan (Day 35) | `assets/js/ringkasan-bulanan.js` | Sebagian: `GET /api/laporan/bulanan` untuk satu bulan; tabel banyak bulan di UI dihitung dari daftar transaksi |
| Ekspor CSV hasil filter (Day 36) | `assets/js/export.js` | Tidak ada; CSV dibuat di browser dari data yang sudah dimuat |
| Pencarian catatan/deskripsi (Day 37) | `assets/js/pencarian.js` | Tidak ada; pencarian kata kunci belum jadi parameter `GET /api/transaksi` |
| Statistik total per kategori (Day 39) | `assets/js/statistik-kategori.js` | Sebagian: field `per_kategori` di `GET /api/laporan/bulanan` untuk satu bulan |

Artinya, begitu router terpasang, UI bisa memindahkan filter
kategori/tanggal dan ringkasan satu bulan ke API tanpa mengubah
kontrak; pencarian kata kunci dan ekspor CSV tetap di klien
sampai ada endpoint/parameter khusus untuk itu.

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
- Paginasi daftar transaksi, autentikasi, pencarian kata kunci
  sebagai parameter query, dan export CSV (export dikerjakan di
  sisi UI, `assets/js/export.js`, tombolnya terpasang Day 36;
  pencarian di `assets/js/pencarian.js`, Day 37).
