/**
 * KasKu — Pencarian Transaksi berdasarkan Catatan/Deskripsi
 * Day 37 (23 Desember 2026)
 *
 * Menyaring daftar transaksi berdasarkan kata kunci yang
 * diketik pengguna, dicocokkan ke `deskripsi` dan `catatan`
 * tiap transaksi. Ini melengkapi filter kategori (Day 33)
 * dan filter rentang tanggal (Day 34) di halaman utama:
 * ketiganya digabung dengan logika DAN, jadi hasil pencarian
 * tetap menghormati kategori dan rentang yang sedang aktif,
 * dan ekspor CSV (Day 36) mengekspor hasil gabungannya.
 *
 * Aturan pencarian:
 * - Kata kunci kosong (atau hanya spasi) berarti "tanpa
 *   pencarian": seluruh daftar lolos apa adanya.
 * - Pencocokan tidak peka huruf besar/kecil dan spasi
 *   berlebih dirapikan, jadi "  Kopi   Susu " sama dengan
 *   "kopi susu".
 * - Kata kunci banyak kata memakai logika DAN antar kata:
 *   setiap kata harus muncul, boleh tersebar di deskripsi
 *   dan catatan (mis. "kopi aren" cocok dengan deskripsi
 *   "Kopi susu" + catatan "gula aren").
 * - `catatan` boleh null (lihat data.js); transaksi tanpa
 *   catatan tetap bisa ditemukan lewat deskripsinya.
 * - Menyaring tidak pernah mengubah daftar asal dan tidak
 *   mengurutkan ulang — pola immutable yang sama dengan
 *   filter.js dan filter-tanggal.js.
 *
 * Contoh pemakaian:
 *   import { cariTransaksi } from './pencarian.js';
 *
 *   const hasil = cariTransaksi(daftar, inputPencarian.value);
 *
 * ES module tanpa dependensi.
 */

/** Label keadaan "tanpa kata kunci pencarian". */
export const LABEL_TANPA_PENCARIAN = 'Semua catatan';

/** Pastikan daftar transaksi benar-benar array. */
function pastikanDaftar(daftar, namaFungsi) {
  if (!Array.isArray(daftar)) {
    throw new TypeError(`${namaFungsi}: daftar harus berupa array.`);
  }
}

/**
 * Rapikan kata kunci dari UI menjadi bentuk baku: teks huruf
 * kecil dengan spasi tunggal. Nilai bukan teks (null,
 * undefined, angka dari pemanggil lain) diperlakukan sebagai
 * kosong, supaya input yang belum terpasang tidak merusak
 * daftar yang sedang tampil.
 *
 * @param {*} kataKunci nilai mentah dari <input type="search">.
 * @returns {string} kata kunci baku, '' bila tanpa pencarian.
 *
 * @example
 *   normalisasiKataKunci('  Kopi   Susu '); // 'kopi susu'
 *   normalisasiKataKunci('   ');            // ''
 *   normalisasiKataKunci(null);             // ''
 */
export function normalisasiKataKunci(kataKunci) {
  if (typeof kataKunci !== 'string') {
    return '';
  }
  return kataKunci.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Apakah pencarian sedang aktif (kata kuncinya tidak kosong)?
 *
 * @param {*} kataKunci nilai mentah dari UI.
 * @returns {boolean}
 */
export function pencarianAktif(kataKunci) {
  return normalisasiKataKunci(kataKunci) !== '';
}

/**
 * Teks yang dicari dari satu transaksi: deskripsi dan catatan
 * digabung huruf kecil. Field yang bukan teks (catatan null,
 * deskripsi hilang pada data lama) dilewati, bukan membuat
 * pencarian gagal.
 *
 * @param {object} transaksi
 * @returns {string} contoh: "kopi susu gula aren dp 50%".
 */
export function teksPencarianTransaksi(transaksi) {
  if (!transaksi || typeof transaksi !== 'object') {
    return '';
  }
  return [transaksi.deskripsi, transaksi.catatan]
    .filter((bagian) => typeof bagian === 'string')
    .join(' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Apakah satu transaksi cocok dengan kata kunci? Setiap kata
 * pada kata kunci harus muncul di deskripsi/catatan (logika
 * DAN antar kata). Kata kunci kosong cocok dengan semua
 * transaksi, termasuk yang deskripsi/catatannya kosong.
 *
 * @param {object} transaksi
 * @param {*} kataKunci nilai mentah dari UI.
 * @returns {boolean}
 *
 * @example
 *   transaksiCocokPencarian(
 *     { deskripsi: 'Kopi susu', catatan: 'Gula aren' },
 *     'kopi aren',
 *   ); // true
 */
export function transaksiCocokPencarian(transaksi, kataKunci) {
  const baku = normalisasiKataKunci(kataKunci);
  if (baku === '') {
    return true;
  }
  const teks = teksPencarianTransaksi(transaksi);
  return baku.split(' ').every((kata) => teks.includes(kata));
}

/**
 * Saring daftar transaksi berdasarkan kata kunci
 * catatan/deskripsi.
 *
 * Daftar asal TIDAK diubah dan urutannya dipertahankan apa
 * adanya — pengurutan tampilan tetap dilakukan
 * `urutkanTransaksi()` (transaksi.js).
 *
 * @param {Array<object>} daftar
 * @param {*} [kataKunci=''] kata kunci dari UI; kosong =
 *   semua transaksi.
 * @returns {Array<object>} salinan daftar yang sudah tersaring.
 * @throws {TypeError} bila `daftar` bukan array.
 *
 * @example
 *   cariTransaksi(TRANSAKSI_CONTOH, 'es teh').length; // 3
 *   cariTransaksi(TRANSAKSI_CONTOH, '').length;       // 18
 */
export function cariTransaksi(daftar, kataKunci = '') {
  pastikanDaftar(daftar, 'cariTransaksi');
  if (!pencarianAktif(kataKunci)) {
    return [...daftar];
  }
  return daftar.filter((transaksi) =>
    transaksiCocokPencarian(transaksi, kataKunci),
  );
}

/**
 * Label pencarian untuk ditampilkan ke pengguna — penanda
 * filter aktif di baris status daftar transaksi. Kata kunci
 * ditampilkan apa adanya (huruf aslinya dipertahankan),
 * hanya spasi berlebih yang dirapikan.
 *
 * @param {*} kataKunci nilai mentah dari UI.
 * @returns {string} contoh: 'Semua catatan' atau
 *   'kata kunci "es teh"'.
 */
export function labelPencarian(kataKunci) {
  if (typeof kataKunci !== 'string' || kataKunci.trim() === '') {
    return LABEL_TANPA_PENCARIAN;
  }
  const rapi = kataKunci.trim().replace(/\s+/g, ' ');
  return `kata kunci "${rapi}"`;
}

export default {
  LABEL_TANPA_PENCARIAN,
  normalisasiKataKunci,
  pencarianAktif,
  teksPencarianTransaksi,
  transaksiCocokPencarian,
  cariTransaksi,
  labelPencarian,
};
