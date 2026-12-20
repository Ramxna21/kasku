/**
 * KasKu — Filter Transaksi Berdasarkan Rentang Tanggal
 * Day 34 (20 Desember 2026)
 *
 * Melengkapi filter kategori (Day 12, terpasang di halaman
 * utama Day 33) dan filter bulan/tahun (Day 13): pengguna
 * kini bisa membatasi daftar transaksi ke rentang tanggal
 * bebas, mis. 18–20 November 2026, lewat dua
 * <input type="date"> (tanggal mulai & tanggal selesai).
 *
 * Aturan yang diikuti:
 * - Batas kosong (null/undefined/'') berarti tanpa batas di
 *   sisi itu: hanya mulai = "sejak tanggal itu", hanya
 *   selesai = "sampai tanggal itu", keduanya kosong =
 *   semua tanggal.
 * - Batas harus tanggal 'YYYY-MM-DD' yang sungguh ada di
 *   kalender (diperiksa parseTanggal() dari format.js, jadi
 *   2026-02-30 ditolak), dan tanggal mulai tidak boleh
 *   melewati tanggal selesai. Pelanggaran melempar
 *   ErrorRentangTanggalTidakValid supaya UI bisa menampilkan
 *   pesannya, bukan daftar kosong yang membingungkan.
 * - Kedua batas inklusif: transaksi tepat pada tanggal
 *   mulai maupun tanggal selesai ikut tampil.
 * - Transaksi bertanggal tidak terbaca hanya ikut tampil
 *   saat rentangnya "semua tanggal" (pola yang sama dengan
 *   filter periode Day 13).
 * - Menyaring tidak mengubah daftar asal dan tidak
 *   mengurutkan ulang; urutan tampilan tetap urusan
 *   urutkanTransaksi() (Day 9). Digabung dengan filter
 *   kategori memakai logika DAN di app.js.
 *
 * Contoh pemakaian:
 *   import { filterPerRentangTanggal } from './filter-tanggal.js';
 *
 *   const hasil = filterPerRentangTanggal(daftar, {
 *     tanggal_mulai: inputMulai.value,    // 'YYYY-MM-DD' atau ''
 *     tanggal_selesai: inputSelesai.value,
 *   });
 *
 * ES module — dependensi: format.js (parseTanggal &
 * formatTanggal).
 */

import { parseTanggal, formatTanggal } from './format.js';

/** Label rentang "tanpa batas tanggal". */
export const LABEL_SEMUA_TANGGAL = 'Semua tanggal';

/**
 * Galat yang dilempar bila batas rentang tanggal tidak sah —
 * formatnya bukan 'YYYY-MM-DD', tanggalnya tidak ada di
 * kalender, atau tanggal mulai melewati tanggal selesai.
 */
export class ErrorRentangTanggalTidakValid extends Error {
  /**
   * @param {string} pesan
   */
  constructor(pesan) {
    super(pesan);
    this.name = 'ErrorRentangTanggalTidakValid';
  }
}

/** Pastikan daftar transaksi benar-benar array. */
function pastikanDaftar(daftar, namaFungsi) {
  if (!Array.isArray(daftar)) {
    throw new TypeError(`${namaFungsi}: daftar harus berupa array.`);
  }
}

/**
 * Normalisasi satu batas tanggal dari UI: nilai kosong
 * menjadi `null` (tanpa batas), selain itu teks
 * 'YYYY-MM-DD' yang sudah terverifikasi ada di kalender.
 *
 * @param {string|null|undefined} nilai - nilai
 *   <input type="date"> ('YYYY-MM-DD' atau '').
 * @param {string} [nama='tanggal'] - nama batas untuk pesan
 *   galat, mis. 'tanggal mulai'.
 * @returns {string|null} 'YYYY-MM-DD', atau null bila kosong.
 * @throws {ErrorRentangTanggalTidakValid} bila tidak sah.
 *
 * @example
 *   normalisasiBatasTanggal('');           // null
 *   normalisasiBatasTanggal('2026-11-18'); // '2026-11-18'
 *   normalisasiBatasTanggal('2026-02-30'); // melempar galat
 */
export function normalisasiBatasTanggal(nilai, nama = 'tanggal') {
  if (nilai === null || nilai === undefined) {
    return null;
  }
  if (typeof nilai !== 'string') {
    throw new ErrorRentangTanggalTidakValid(
      `${nama} tidak valid (harus 'YYYY-MM-DD').`,
    );
  }
  const teks = nilai.trim();
  if (teks === '') {
    return null;
  }
  if (parseTanggal(teks) === null) {
    throw new ErrorRentangTanggalTidakValid(
      `${nama} "${nilai}" tidak valid (harus tanggal 'YYYY-MM-DD' yang ada).`,
    );
  }
  return teks;
}

/**
 * Normalisasi objek rentang menjadi bentuk baku
 * `{ tanggal_mulai, tanggal_selesai }` (masing-masing `null`
 * berarti tanpa batas). Field pendek `mulai`/`selesai`
 * diterima sebagai alias; field baku menang bila keduanya
 * diberikan.
 *
 * @param {object} [rentang]
 * @param {string|null} [rentang.tanggal_mulai]
 * @param {string|null} [rentang.tanggal_selesai]
 * @param {string|null} [rentang.mulai] alias tanggal_mulai.
 * @param {string|null} [rentang.selesai] alias tanggal_selesai.
 * @returns {{tanggal_mulai: string|null, tanggal_selesai: string|null}}
 * @throws {ErrorRentangTanggalTidakValid} bila batas tidak
 *   sah atau tanggal mulai melewati tanggal selesai.
 *
 * @example
 *   normalisasiRentangTanggal({ mulai: '2026-11-18' });
 *   // { tanggal_mulai: '2026-11-18', tanggal_selesai: null }
 */
export function normalisasiRentangTanggal(rentang = {}) {
  const sumber = rentang && typeof rentang === 'object' ? rentang : {};
  const mulai = normalisasiBatasTanggal(
    sumber.tanggal_mulai ?? sumber.mulai ?? null,
    'tanggal mulai',
  );
  const selesai = normalisasiBatasTanggal(
    sumber.tanggal_selesai ?? sumber.selesai ?? null,
    'tanggal selesai',
  );
  // Teks 'YYYY-MM-DD' terurut sama dengan urutan kalendernya,
  // jadi perbandingan teks cukup di sini.
  if (mulai !== null && selesai !== null && mulai > selesai) {
    throw new ErrorRentangTanggalTidakValid(
      'tanggal mulai tidak boleh melewati tanggal selesai.',
    );
  }
  return { tanggal_mulai: mulai, tanggal_selesai: selesai };
}

/**
 * Apakah rentang ini membatasi daftar? `false` berarti
 * "semua tanggal" (kedua batas kosong).
 *
 * @param {object} [rentang] lihat `normalisasiRentangTanggal()`.
 * @returns {boolean}
 */
export function rentangTanggalAktif(rentang = {}) {
  const baku = normalisasiRentangTanggal(rentang);
  return baku.tanggal_mulai !== null || baku.tanggal_selesai !== null;
}

/**
 * Apakah satu transaksi berada di dalam rentang tanggal?
 * Kedua batas inklusif. Transaksi bertanggal tidak terbaca
 * hanya cocok saat rentangnya "semua tanggal".
 *
 * @param {object} transaksi
 * @param {object} [rentang] lihat `normalisasiRentangTanggal()`.
 * @returns {boolean}
 */
export function transaksiDalamRentangTanggal(transaksi, rentang = {}) {
  const baku = normalisasiRentangTanggal(rentang);
  if (baku.tanggal_mulai === null && baku.tanggal_selesai === null) {
    return true;
  }
  if (!transaksi || parseTanggal(transaksi.tanggal) === null) {
    return false;
  }
  if (baku.tanggal_mulai !== null && transaksi.tanggal < baku.tanggal_mulai) {
    return false;
  }
  if (
    baku.tanggal_selesai !== null &&
    transaksi.tanggal > baku.tanggal_selesai
  ) {
    return false;
  }
  return true;
}

/**
 * Saring daftar transaksi berdasarkan rentang tanggal.
 * Daftar asal TIDAK diubah dan urutannya dipertahankan.
 *
 * @param {Array<object>} daftar
 * @param {object} [rentang] lihat `normalisasiRentangTanggal()`.
 * @returns {Array<object>} salinan daftar yang sudah tersaring.
 * @throws {TypeError} bila `daftar` bukan array.
 * @throws {ErrorRentangTanggalTidakValid} bila rentang tidak sah.
 *
 * @example
 *   filterPerRentangTanggal(TRANSAKSI_CONTOH, {
 *     tanggal_mulai: '2026-11-19',
 *     tanggal_selesai: '2026-11-20',
 *   }).length; // transaksi 19-20 Nov 2026
 */
export function filterPerRentangTanggal(daftar, rentang = {}) {
  pastikanDaftar(daftar, 'filterPerRentangTanggal');
  const baku = normalisasiRentangTanggal(rentang);
  if (baku.tanggal_mulai === null && baku.tanggal_selesai === null) {
    return [...daftar];
  }
  return daftar.filter((transaksi) =>
    transaksiDalamRentangTanggal(transaksi, baku),
  );
}

/**
 * Label rentang tanggal untuk ditampilkan ke pengguna —
 * penanda filter aktif di atas daftar transaksi.
 *
 * @param {object} [rentang] lihat `normalisasiRentangTanggal()`.
 * @returns {string} contoh: "Semua tanggal",
 *   "Sejak 18 Nov 2026", "Sampai 20 Nov 2026",
 *   "18 Nov 2026 – 20 Nov 2026".
 */
export function labelRentangTanggal(rentang = {}) {
  const baku = normalisasiRentangTanggal(rentang);
  const pendek = (tanggal) => formatTanggal(tanggal, { gaya: 'pendek' });
  if (baku.tanggal_mulai === null && baku.tanggal_selesai === null) {
    return LABEL_SEMUA_TANGGAL;
  }
  if (baku.tanggal_selesai === null) {
    return `Sejak ${pendek(baku.tanggal_mulai)}`;
  }
  if (baku.tanggal_mulai === null) {
    return `Sampai ${pendek(baku.tanggal_selesai)}`;
  }
  if (baku.tanggal_mulai === baku.tanggal_selesai) {
    return pendek(baku.tanggal_mulai);
  }
  return `${pendek(baku.tanggal_mulai)} – ${pendek(baku.tanggal_selesai)}`;
}

/**
 * Tanggal terawal dan terakhir yang benar-benar ada di
 * daftar — bahan atribut min/max <input type="date"> supaya
 * pemilih tanggal tidak menawarkan hari tanpa transaksi.
 * Transaksi bertanggal tidak terbaca dilewati.
 *
 * @param {Array<object>} daftar
 * @returns {{tanggal_mulai: string|null, tanggal_selesai: string|null}}
 *   keduanya null bila daftar kosong/tidak ada tanggal sah.
 */
export function batasRentangDariDaftar(daftar) {
  pastikanDaftar(daftar, 'batasRentangDariDaftar');
  let mulai = null;
  let selesai = null;
  for (const transaksi of daftar) {
    if (!transaksi || parseTanggal(transaksi.tanggal) === null) {
      continue;
    }
    if (mulai === null || transaksi.tanggal < mulai) {
      mulai = transaksi.tanggal;
    }
    if (selesai === null || transaksi.tanggal > selesai) {
      selesai = transaksi.tanggal;
    }
  }
  return { tanggal_mulai: mulai, tanggal_selesai: selesai };
}

export default {
  LABEL_SEMUA_TANGGAL,
  ErrorRentangTanggalTidakValid,
  normalisasiBatasTanggal,
  normalisasiRentangTanggal,
  rentangTanggalAktif,
  transaksiDalamRentangTanggal,
  filterPerRentangTanggal,
  labelRentangTanggal,
  batasRentangDariDaftar,
};
