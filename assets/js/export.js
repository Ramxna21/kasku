/**
 * KasKu — Export Transaksi ke CSV
 * Day 27 (13 Desember 2026)
 *
 * Mengubah daftar transaksi menjadi berkas CSV yang bisa dibuka di
 * Excel, Google Sheets, atau LibreOffice Calc — misalnya untuk
 * laporan bulanan atau cadangan data di luar aplikasi.
 *
 * Bentuk transaksi yang diterima sama dengan yang dipakai di
 * seluruh aplikasi (docs/day-02-struktur-data.md, data contoh
 * Day 5, assets/js/transaksi.js): kategori tersemat di dalam tiap
 * transaksi, `jumlah` selalu positif, arah arus uang ditentukan
 * `tipe` ('pemasukan' | 'pengeluaran'), dan `tanggal` berformat
 * 'YYYY-MM-DD'.
 *
 * Keputusan format CSV:
 * - Kolom: tanggal, deskripsi, kategori, tipe, jumlah,
 *   jumlah_bertanda, catatan. `jumlah` tetap positif seperti di
 *   basis data; `jumlah_bertanda` negatif untuk pengeluaran
 *   supaya kolomnya bisa langsung dijumlahkan (SUM) menjadi saldo
 *   perubahan pada periode yang diexport.
 * - `tanggal` ditulis apa adanya (ISO 'YYYY-MM-DD') agar tetap
 *   bisa diurutkan dan dikenali sebagai tanggal oleh spreadsheet,
 *   bukan teks tampilan seperti "18 November 2026".
 * - Pemisah bawaan koma (standar CSV). Untuk Excel berbahasa
 *   Indonesia yang mengharapkan titik koma, panggil dengan
 *   opsi { pemisah: ';' }.
 * - Nilai yang mengandung pemisah, tanda kutip, atau baris baru
 *   dibungkus tanda kutip ganda dan tanda kutip di dalamnya
 *   digandakan (RFC 4180), jadi deskripsi seperti
 *   'Makan "enak", murah' tidak merusak kolom.
 * - Berkas unduhan diawali BOM UTF-8 supaya Excel Windows
 *   menampilkan karakter Indonesia dan ikon kategori dengan benar.
 *
 * ES module; satu-satunya dependensi adalah data.js untuk mencari
 * nama kategori bila transaksi hanya membawa `kategori_id`:
 *   import { buatCsvTransaksi, unduhCsvTransaksi } from './export.js';
 */

import { getKategoriById } from './data.js';

/** Nama kolom CSV, urutannya sama dengan baris yang dihasilkan. */
export const KOLOM_CSV = [
  'tanggal',
  'deskripsi',
  'kategori',
  'tipe',
  'jumlah',
  'jumlah_bertanda',
  'catatan',
];

const PEMISAH_VALID = [',', ';', '\t'];

/**
 * Escape satu nilai menjadi sel CSV yang aman.
 *
 * @param {unknown} nilai - nilai sel; null/undefined menjadi ''.
 * @param {string} [pemisah=','] - pemisah kolom yang dipakai.
 * @returns {string} sel siap gabung.
 */
export function escapeSelCsv(nilai, pemisah = ',') {
  if (nilai === null || nilai === undefined) {
    return '';
  }
  const teks = String(nilai);
  if (
    teks.includes(pemisah) ||
    teks.includes('"') ||
    teks.includes('\n') ||
    teks.includes('\r')
  ) {
    return '"' + teks.replace(/"/g, '""') + '"';
  }
  return teks;
}

/**
 * Nama kategori sebuah transaksi: dari objek kategori tersemat,
 * atau dicari lewat `kategori_id` ke kategori bawaan (Day 5).
 * Mengembalikan '' bila keduanya tidak ada, supaya export tetap
 * jalan untuk data lama yang kategorinya sudah terhapus.
 *
 * @param {object} transaksi
 * @returns {string}
 */
export function namaKategoriTransaksi(transaksi) {
  if (transaksi?.kategori?.nama) {
    return transaksi.kategori.nama;
  }
  const kategori = getKategoriById(Number(transaksi?.kategori_id));
  return kategori ? kategori.nama : '';
}

/**
 * Jumlah bertanda: positif untuk pemasukan, negatif untuk
 * pengeluaran — pasangan `jumlah` yang selalu positif.
 *
 * @param {object} transaksi
 * @returns {number}
 */
export function jumlahBertanda(transaksi) {
  const jumlah = Number(transaksi?.jumlah);
  if (!Number.isFinite(jumlah)) {
    throw new TypeError('jumlahBertanda: jumlah transaksi harus berupa angka.');
  }
  return transaksi.tipe === 'pengeluaran' ? -jumlah : jumlah;
}

/**
 * Satu transaksi menjadi satu baris CSV (tanpa akhir baris).
 *
 * @param {object} transaksi - bentuk seperti TRANSAKSI_CONTOH (Day 5).
 * @param {string} [pemisah=','] - pemisah kolom yang dipakai.
 * @returns {string} contoh:
 *   '2026-11-18,Makan siang di warteg,Makanan & Minuman,pengeluaran,25000,-25000,Nasi + ayam goreng + es teh'
 */
export function transaksiKeBarisCsv(transaksi, pemisah = ',') {
  const jumlah = Number(transaksi?.jumlah);
  if (!Number.isFinite(jumlah) || jumlah < 0) {
    throw new TypeError(
      'transaksiKeBarisCsv: jumlah transaksi harus berupa angka >= 0.'
    );
  }
  if (transaksi.tipe !== 'pemasukan' && transaksi.tipe !== 'pengeluaran') {
    throw new TypeError(
      "transaksiKeBarisCsv: tipe harus 'pemasukan' atau 'pengeluaran'."
    );
  }

  const sel = [
    transaksi.tanggal ?? '',
    transaksi.deskripsi ?? '',
    namaKategoriTransaksi(transaksi),
    transaksi.tipe,
    // Dua desimal tetap, mengikuti DECIMAL(15,2) di schema.sql.
    jumlah.toFixed(2),
    jumlahBertanda(transaksi).toFixed(2),
    transaksi.catatan ?? '',
  ];
  return sel.map((nilai) => escapeSelCsv(nilai, pemisah)).join(pemisah);
}

/**
 * Susun CSV lengkap dari daftar transaksi.
 *
 * Urutan baris mengikuti urutan daftar yang diberikan — pemanggil
 * yang sudah memfilter (filter.js, Day 12-13) atau mengurutkan
 * daftarnya akan mendapatkan hasil export yang sama persis dengan
 * yang tampil di layar. Daftar kosong menghasilkan CSV berisi
 * baris header saja, bukan berkas kosong.
 *
 * @param {Array<object>} daftarTransaksi
 * @param {object} [opsi]
 * @param {string} [opsi.pemisah=','] - ',', ';', atau '\t'.
 * @param {boolean} [opsi.header=true] - sertakan baris nama kolom.
 * @returns {string} isi CSV dengan akhir baris CRLF (RFC 4180).
 */
export function buatCsvTransaksi(daftarTransaksi, opsi = {}) {
  if (!Array.isArray(daftarTransaksi)) {
    throw new TypeError('buatCsvTransaksi: daftarTransaksi harus berupa array.');
  }
  const pemisah = opsi.pemisah ?? ',';
  if (!PEMISAH_VALID.includes(pemisah)) {
    throw new RangeError(
      "buatCsvTransaksi: pemisah harus ',', ';', atau tab."
    );
  }

  const baris = [];
  if (opsi.header !== false) {
    baris.push(KOLOM_CSV.join(pemisah));
  }
  for (const transaksi of daftarTransaksi) {
    baris.push(transaksiKeBarisCsv(transaksi, pemisah));
  }
  return baris.join('\r\n') + '\r\n';
}

/**
 * Nama berkas export, mis. 'kasku-transaksi-2026-12-13.csv'.
 * Tanggal memakai tanggal lokal pengguna (bukan UTC) supaya nama
 * berkas cocok dengan hari ia menekan tombol export.
 *
 * @param {Date} [sekarang=new Date()]
 * @returns {string}
 */
export function namaFileExport(sekarang = new Date()) {
  const pad = (angka) => String(angka).padStart(2, '0');
  const tanggal =
    `${sekarang.getFullYear()}-${pad(sekarang.getMonth() + 1)}-` +
    pad(sekarang.getDate());
  return `kasku-transaksi-${tanggal}.csv`;
}

/**
 * Unduh daftar transaksi sebagai berkas CSV lewat browser.
 * Hanya untuk lingkungan browser; di luar itu (mis. pengujian
 * Node) gunakan `buatCsvTransaksi()` yang murni.
 *
 * @param {Array<object>} daftarTransaksi
 * @param {object} [opsi] - diteruskan ke buatCsvTransaksi(),
 *   ditambah opsi.namaFile untuk mengganti nama berkas.
 * @returns {string} nama berkas yang diunduh.
 */
export function unduhCsvTransaksi(daftarTransaksi, opsi = {}) {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    throw new Error(
      'unduhCsvTransaksi hanya tersedia di browser; ' +
        'gunakan buatCsvTransaksi() untuk mendapatkan isi CSV-nya.'
    );
  }

  const namaFile = opsi.namaFile ?? namaFileExport();
  // BOM UTF-8 di awal: tanpa ini Excel Windows sering membaca
  // berkas sebagai ANSI dan karakter non-ASCII jadi rusak.
  const blob = new Blob(['\uFEFF' + buatCsvTransaksi(daftarTransaksi, opsi)], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  try {
    const tautan = document.createElement('a');
    tautan.href = url;
    tautan.download = namaFile;
    document.body.appendChild(tautan);
    tautan.click();
    tautan.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
  return namaFile;
}
