/**
 * KasKu — Filter Transaksi per Kategori & Bulan/Tahun
 * Day 12-13 (28-29 November 2026)
 *
 * Menyaring daftar transaksi (Day 8-11) berdasarkan kategori,
 * supaya pengguna bisa fokus melihat satu jenis arus uang saja —
 * mis. hanya "Makanan & Minuman" — tanpa mengubah data aslinya.
 * Ini logika di balik dropdown filter di atas daftar transaksi:
 * pilihan kategori datang dari elemen <select> (teks), disaring di
 * sini, lalu hasilnya ditampilkan `renderDaftarTransaksi()`
 * (transaksi.js, Day 9).
 *
 * Day 13 menambah filter per bulan/tahun di file ini juga, sesuai
 * rencana Day 12: filter berbentuk objek
 * (`{ kategori_id, bulan, tahun }`) dan pintu masuk utamanya tetap
 * `terapkanFilter()`, jadi UI yang sudah memakai filter kategori
 * tidak perlu mengubah cara memanggil — cukup menambah field
 * bulan/tahun (atau teks periode 'YYYY-MM' dari
 * <input type="month">) ke objek yang sama. Kedua filter digabung
 * dengan logika DAN: transaksi harus cocok kategori DAN periodenya.
 *
 * Aturan yang diikuti (lihat docs/day-02-struktur-data.md):
 * - Kategori yang sah adalah kategori bawaan id 1-13
 *   (KATEGORI_DEFAULT dari assets/js/data.js); daftar lain bisa
 *   diberikan lewat `opsi.kategori` untuk pengujian/kategori
 *   buatan pengguna nanti.
 * - "Semua kategori" diwakili `null` di logika dan teks 'semua'
 *   di elemen <select>; keduanya (plus '', 0, dan undefined)
 *   diterima `normalisasiKategoriId()`.
 * - Bulan adalah angka 1-12 dan tahun angka 4 digit; `null`
 *   berarti "semua". Bulan tanpa tahun berarti bulan itu di tahun
 *   mana pun, tahun tanpa bulan berarti satu tahun penuh. Teks
 *   periode 'YYYY-MM' (nilai <input type="month">) diterima
 *   `normalisasiPeriode()` dan field `periode` pada objek filter.
 * - Tanggal transaksi dibaca lewat `parseTanggal()` (format.js);
 *   transaksi bertanggal tidak terbaca hanya ikut tampil saat
 *   filter periodenya "semua waktu".
 * - Id kategori tidak dikenal adalah galat
 *   (ErrorFilterTidakValid), bukan hasil kosong diam-diam —
 *   supaya bug di UI ketahuan, bukan menyembunyikan transaksi.
 * - Menyaring tidak pernah mengubah daftar asal (pola immutable
 *   yang sama dengan transaksi.js) dan tidak mengurutkan ulang:
 *   urutan tampilan tetap urusan `urutkanTransaksi()` (Day 9).
 * - Di sini hanya hitungan transaksi per kategori dan per
 *   periode. Total uang
 *   (pemasukan/pengeluaran/saldo) dihitung di assets/js/saldo.js
 *   (Day 14), grafik per kategori menyusul di Day 19.
 *
 * Dipakai oleh: halaman utama (index.html) di atas daftar
 * transaksi, dan form/daftar Day 18. Contoh pemakaian:
 *   import { filterPerKategori, renderOpsiFilterKategori } from './filter.js';
 *   import { renderDaftarTransaksi } from './transaksi.js';
 *
 *   selectKategori.innerHTML = renderOpsiFilterKategori(daftar);
 *   const hasil = filterPerKategori(daftar, selectKategori.value);
 *   wadahDaftar.innerHTML = renderDaftarTransaksi(hasil);
 *
 *   // Day 13 — kategori + periode sekaligus:
 *   const hasilPeriode = terapkanFilter(daftar, {
 *     kategori_id: selectKategori.value,
 *     periode: inputBulan.value, // 'YYYY-MM' atau ''
 *   });
 *
 * ES module — dependensi: data.js (daftar kategori),
 * transaksi.js (escapeHtml untuk render opsi yang aman), dan
 * format.js (parseTanggal & formatBulanTahun untuk periode).
 */

import { KATEGORI_DEFAULT } from './data.js';
import { escapeHtml } from './transaksi.js';
import { parseTanggal, formatBulanTahun } from './format.js';

/** Nilai <select> untuk pilihan "tanpa filter kategori". */
export const SEMUA_KATEGORI = 'semua';

/** Label pilihan "tanpa filter kategori". */
export const LABEL_SEMUA_KATEGORI = 'Semua kategori';

/** Nilai <select> untuk pilihan "tanpa filter bulan". */
export const SEMUA_BULAN = 'semua';

/** Label pilihan "tanpa filter bulan". */
export const LABEL_SEMUA_BULAN = 'Semua bulan';

/** Nilai <select> untuk pilihan "tanpa filter tahun". */
export const SEMUA_TAHUN = 'semua';

/** Label pilihan "tanpa filter tahun". */
export const LABEL_SEMUA_TAHUN = 'Semua tahun';

/** Label periode "tanpa filter bulan maupun tahun". */
export const LABEL_SEMUA_WAKTU = 'Semua waktu';

/**
 * Filter awal: belum ada kategori, bulan, maupun tahun dipilih.
 */
export const FILTER_AWAL = Object.freeze({
  kategori_id: null,
  bulan: null,
  tahun: null,
});

/* ------------------------------------------------------------------ */
/* Galat & pembantu internal                                            */
/* ------------------------------------------------------------------ */

/**
 * Galat yang dilempar bila id kategori filter tidak sah —
 * bukan angka bulat positif, atau tidak ada di daftar kategori.
 * UI menangkapnya untuk menampilkan pesan, bukan daftar kosong
 * yang membingungkan.
 */
export class ErrorFilterTidakValid extends Error {
  /**
   * @param {string} pesan
   */
  constructor(pesan) {
    super(pesan);
    this.name = 'ErrorFilterTidakValid';
  }
}

/** Daftar kategori yang berlaku: opsi.kategori atau bawaan. */
function daftarKategori(opsi = {}) {
  const kategori = opsi.kategori ?? KATEGORI_DEFAULT;
  if (!Array.isArray(kategori)) {
    throw new TypeError('filter: opsi.kategori harus berupa array.');
  }
  return kategori;
}

/** Cari kategori berdasarkan id di daftar yang berlaku. */
function cariKategori(id, opsi = {}) {
  return daftarKategori(opsi).find((k) => k.id === id) || null;
}

/** Pastikan daftar transaksi benar-benar array. */
function pastikanDaftar(daftar, namaFungsi) {
  if (!Array.isArray(daftar)) {
    throw new TypeError(`${namaFungsi}: daftar harus berupa array.`);
  }
}

/* ------------------------------------------------------------------ */
/* Normalisasi pilihan kategori                                         */
/* ------------------------------------------------------------------ */

/**
 * Ubah pilihan kategori dari UI menjadi id yang siap dipakai:
 * `null` berarti "semua kategori", selain itu id kategori yang
 * sah. Nilai dari <select> selalu teks, jadi "6" diterima sama
 * seperti angka 6.
 *
 * @param {number|string|null|undefined} kategoriId - pilihan
 *   kategori: null/undefined/''/0/'semua' untuk semua kategori,
 *   atau id kategori (angka atau teks angka).
 * @param {object} [opsi]
 * @param {Array<object>} [opsi.kategori] daftar kategori yang
 *   berlaku (default KATEGORI_DEFAULT).
 * @returns {number|null} id kategori, atau null untuk semua.
 * @throws {ErrorFilterTidakValid} bila id tidak sah/tidak dikenal.
 *
 * @example
 *   normalisasiKategoriId('semua'); // null
 *   normalisasiKategoriId('6');     // 6
 *   normalisasiKategoriId(99);      // melempar ErrorFilterTidakValid
 */
export function normalisasiKategoriId(kategoriId, opsi = {}) {
  if (kategoriId === null || kategoriId === undefined) {
    return null;
  }
  if (typeof kategoriId === 'string') {
    const teks = kategoriId.trim().toLowerCase();
    if (teks === '' || teks === SEMUA_KATEGORI) {
      return null;
    }
  }
  if (kategoriId === 0 || kategoriId === '0') {
    return null;
  }

  const id = Number(kategoriId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ErrorFilterTidakValid(
      `normalisasiKategoriId: kategori_id "${kategoriId}" tidak valid.`,
    );
  }
  if (cariKategori(id, opsi) === null) {
    throw new ErrorFilterTidakValid(
      `normalisasiKategoriId: kategori id ${id} tidak ditemukan.`,
    );
  }
  return id;
}

/**
 * Id kategori milik satu transaksi. `kategori_id` adalah sumber
 * utama; bila tidak ada, dipakai kategori yang tersemat
 * (`transaksi.kategori.id`) — bentuk respons API Day 23-24.
 *
 * @param {object} transaksi
 * @returns {number|null} id kategori, atau null bila tidak ada.
 */
export function kategoriIdTransaksi(transaksi) {
  if (!transaksi || typeof transaksi !== 'object') {
    return null;
  }
  const id = Number(transaksi.kategori_id ?? transaksi.kategori?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * Label filter kategori untuk ditampilkan ke pengguna — judul
 * daftar hasil saringan atau penanda filter aktif.
 *
 * @param {number|string|null} kategoriId pilihan kategori.
 * @param {object} [opsi] diteruskan ke `normalisasiKategoriId()`.
 * @returns {string} contoh: "Semua kategori", "🍜 Makanan & Minuman".
 */
export function labelFilterKategori(kategoriId, opsi = {}) {
  const id = normalisasiKategoriId(kategoriId, opsi);
  if (id === null) {
    return LABEL_SEMUA_KATEGORI;
  }
  const kategori = cariKategori(id, opsi);
  return kategori.ikon ? `${kategori.ikon} ${kategori.nama}` : kategori.nama;
}

/* ------------------------------------------------------------------ */
/* Normalisasi bulan & tahun                                            */
/* ------------------------------------------------------------------ */

/**
 * Nama bulan Indonesia (1 = Januari). Diambil dari
 * `formatBulanTahun()` (format.js) supaya daftar nama bulan tetap
 * satu sumber, bukan disalin ke file ini.
 *
 * @param {number} bulan - bulan 1-12 (sudah ternormalisasi).
 * @returns {string} contoh: "November".
 */
function namaBulan(bulan) {
  const bb = String(bulan).padStart(2, '0');
  return formatBulanTahun(`2000-${bb}-01`).replace(/ 2000$/, '');
}

/**
 * Ubah pilihan bulan dari UI menjadi bulan yang siap dipakai:
 * `null` berarti "semua bulan", selain itu angka 1-12. Nilai dari
 * <select> selalu teks, jadi "11" diterima sama seperti angka 11.
 *
 * @param {number|string|null|undefined} bulan - pilihan bulan:
 *   null/undefined/''/0/'semua' untuk semua bulan, atau 1-12
 *   (angka atau teks angka).
 * @returns {number|null} bulan 1-12, atau null untuk semua.
 * @throws {ErrorFilterTidakValid} bila bulan di luar 1-12.
 *
 * @example
 *   normalisasiBulan('semua'); // null
 *   normalisasiBulan('11');    // 11
 *   normalisasiBulan(13);      // melempar ErrorFilterTidakValid
 */
export function normalisasiBulan(bulan) {
  if (bulan === null || bulan === undefined) {
    return null;
  }
  if (typeof bulan === 'string') {
    const teks = bulan.trim().toLowerCase();
    if (teks === '' || teks === SEMUA_BULAN) {
      return null;
    }
  }
  if (bulan === 0 || bulan === '0') {
    return null;
  }

  const nilai = Number(bulan);
  if (!Number.isInteger(nilai) || nilai < 1 || nilai > 12) {
    throw new ErrorFilterTidakValid(
      `normalisasiBulan: bulan "${bulan}" tidak valid (harus 1-12).`,
    );
  }
  return nilai;
}

/**
 * Ubah pilihan tahun dari UI menjadi tahun yang siap dipakai:
 * `null` berarti "semua tahun", selain itu tahun 4 digit
 * (1000-9999, mengikuti format tanggal 'YYYY-MM-DD' Day 2).
 *
 * @param {number|string|null|undefined} tahun - pilihan tahun:
 *   null/undefined/''/0/'semua' untuk semua tahun, atau tahun
 *   4 digit (angka atau teks angka).
 * @returns {number|null} tahun, atau null untuk semua.
 * @throws {ErrorFilterTidakValid} bila tahun bukan 4 digit.
 *
 * @example
 *   normalisasiTahun('semua'); // null
 *   normalisasiTahun('2026');  // 2026
 *   normalisasiTahun(99);      // melempar ErrorFilterTidakValid
 */
export function normalisasiTahun(tahun) {
  if (tahun === null || tahun === undefined) {
    return null;
  }
  if (typeof tahun === 'string') {
    const teks = tahun.trim().toLowerCase();
    if (teks === '' || teks === SEMUA_TAHUN) {
      return null;
    }
  }
  if (tahun === 0 || tahun === '0') {
    return null;
  }

  const nilai = Number(tahun);
  if (!Number.isInteger(nilai) || nilai < 1000 || nilai > 9999) {
    throw new ErrorFilterTidakValid(
      `normalisasiTahun: tahun "${tahun}" tidak valid (harus 4 digit).`,
    );
  }
  return nilai;
}

/**
 * Normalisasi periode menjadi `{ bulan, tahun }`. Menerima teks
 * 'YYYY-MM' (nilai <input type="month">), objek `{ bulan, tahun }`,
 * atau nilai "semua" (null/undefined/''/'semua') yang berarti
 * tanpa filter periode.
 *
 * @param {string|object|null|undefined} periode
 * @returns {{bulan: number|null, tahun: number|null}}
 * @throws {ErrorFilterTidakValid} bila teks bukan 'YYYY-MM' yang
 *   sah atau bulan/tahunnya tidak valid.
 *
 * @example
 *   normalisasiPeriode('2026-11');        // { bulan: 11, tahun: 2026 }
 *   normalisasiPeriode('');               // { bulan: null, tahun: null }
 *   normalisasiPeriode({ tahun: 2026 });  // { bulan: null, tahun: 2026 }
 */
export function normalisasiPeriode(periode) {
  if (periode === null || periode === undefined) {
    return { bulan: null, tahun: null };
  }
  if (typeof periode === 'string') {
    const teks = periode.trim().toLowerCase();
    if (teks === '' || teks === SEMUA_BULAN) {
      return { bulan: null, tahun: null };
    }
    const cocok = /^(\d{4})-(\d{2})$/.exec(teks);
    if (!cocok) {
      throw new ErrorFilterTidakValid(
        `normalisasiPeriode: periode "${periode}" tidak valid (harus 'YYYY-MM').`,
      );
    }
    return {
      bulan: normalisasiBulan(cocok[2]),
      tahun: normalisasiTahun(cocok[1]),
    };
  }
  if (typeof periode === 'object') {
    return {
      bulan: normalisasiBulan(periode.bulan ?? null),
      tahun: normalisasiTahun(periode.tahun ?? null),
    };
  }
  throw new ErrorFilterTidakValid(
    `normalisasiPeriode: periode "${periode}" tidak valid.`,
  );
}

/**
 * Periode milik satu transaksi, dibaca dari `tanggal`-nya
 * ('YYYY-MM-DD') lewat `parseTanggal()` (format.js).
 *
 * @param {object} transaksi
 * @returns {{bulan: number, tahun: number, periode: string}|null}
 *   contoh: { bulan: 11, tahun: 2026, periode: '2026-11' },
 *   atau null bila tanggalnya tidak terbaca.
 */
export function periodeTransaksi(transaksi) {
  if (!transaksi || typeof transaksi !== 'object') {
    return null;
  }
  const bagian = parseTanggal(transaksi.tanggal);
  if (bagian === null) {
    return null;
  }
  return {
    bulan: bagian.bulan,
    tahun: bagian.tahun,
    periode: `${bagian.tahun}-${String(bagian.bulan).padStart(2, '0')}`,
  };
}

/**
 * Label filter periode untuk ditampilkan ke pengguna — judul
 * daftar hasil saringan atau penanda filter aktif.
 *
 * @param {number|string|null} [bulan=null] pilihan bulan.
 * @param {number|string|null} [tahun=null] pilihan tahun.
 * @returns {string} contoh: "Semua waktu", "November 2026",
 *   "November" (bulan saja), "Tahun 2026" (tahun saja).
 */
export function labelFilterPeriode(bulan = null, tahun = null) {
  const b = normalisasiBulan(bulan);
  const t = normalisasiTahun(tahun);
  if (b === null && t === null) {
    return LABEL_SEMUA_WAKTU;
  }
  if (b !== null && t !== null) {
    return formatBulanTahun(`${t}-${String(b).padStart(2, '0')}-01`);
  }
  if (b !== null) {
    return namaBulan(b);
  }
  return `Tahun ${t}`;
}

/* ------------------------------------------------------------------ */
/* Menyaring daftar                                                     */
/* ------------------------------------------------------------------ */

/**
 * Saring daftar transaksi per kategori.
 *
 * Daftar asal TIDAK diubah dan urutannya dipertahankan apa
 * adanya — pengurutan tampilan tetap dilakukan
 * `urutkanTransaksi()`/`renderDaftarTransaksi()` (Day 9).
 * Transaksi tanpa kategori yang terbaca hanya ikut tampil saat
 * filternya "semua kategori".
 *
 * @param {Array<object>} daftar
 * @param {number|string|null} [kategoriId=null] kategori pilihan
 *   (lihat `normalisasiKategoriId()`); null/'semua' = semua.
 * @param {object} [opsi] diteruskan ke `normalisasiKategoriId()`.
 * @returns {Array<object>} salinan daftar yang sudah tersaring.
 * @throws {TypeError} bila `daftar` bukan array.
 * @throws {ErrorFilterTidakValid} bila kategori tidak dikenal.
 *
 * @example
 *   filterPerKategori(TRANSAKSI_CONTOH, 6).length;    // 6
 *   filterPerKategori(TRANSAKSI_CONTOH, 'semua').length; // 18
 */
export function filterPerKategori(daftar, kategoriId = null, opsi = {}) {
  pastikanDaftar(daftar, 'filterPerKategori');
  const id = normalisasiKategoriId(kategoriId, opsi);
  if (id === null) {
    return [...daftar];
  }
  return daftar.filter((t) => kategoriIdTransaksi(t) === id);
}

/**
 * Apakah satu transaksi berada pada bulan/tahun pilihan?
 * Bulan/tahun `null` berarti "semua", jadi transaksi apa pun
 * cocok. Transaksi bertanggal tidak terbaca hanya cocok saat
 * kedua filter periodenya "semua".
 *
 * @param {object} transaksi
 * @param {number|string|null} [bulan=null] pilihan bulan.
 * @param {number|string|null} [tahun=null] pilihan tahun.
 * @returns {boolean}
 */
export function transaksiPadaPeriode(transaksi, bulan = null, tahun = null) {
  const b = normalisasiBulan(bulan);
  const t = normalisasiTahun(tahun);
  if (b === null && t === null) {
    return true;
  }
  const periode = periodeTransaksi(transaksi);
  if (periode === null) {
    return false;
  }
  return (b === null || periode.bulan === b) && (t === null || periode.tahun === t);
}

/**
 * Saring daftar transaksi per bulan/tahun.
 *
 * Aturannya sama dengan `filterPerKategori()`: daftar asal TIDAK
 * diubah dan urutannya dipertahankan apa adanya.
 *
 * @param {Array<object>} daftar
 * @param {number|string|null} [bulan=null] pilihan bulan (lihat
 *   `normalisasiBulan()`); null/'semua' = semua bulan.
 * @param {number|string|null} [tahun=null] pilihan tahun (lihat
 *   `normalisasiTahun()`); null/'semua' = semua tahun.
 * @returns {Array<object>} salinan daftar yang sudah tersaring.
 * @throws {TypeError} bila `daftar` bukan array.
 * @throws {ErrorFilterTidakValid} bila bulan/tahun tidak sah.
 *
 * @example
 *   filterPerBulanTahun(TRANSAKSI_CONTOH, 11, 2026).length; // 18
 *   filterPerBulanTahun(TRANSAKSI_CONTOH, 10, 2026).length; // 0
 *   filterPerBulanTahun(TRANSAKSI_CONTOH).length;           // 18
 */
export function filterPerBulanTahun(daftar, bulan = null, tahun = null) {
  pastikanDaftar(daftar, 'filterPerBulanTahun');
  const b = normalisasiBulan(bulan);
  const t = normalisasiTahun(tahun);
  if (b === null && t === null) {
    return [...daftar];
  }
  return daftar.filter((transaksi) => transaksiPadaPeriode(transaksi, b, t));
}

/**
 * Normalisasi objek filter menjadi bentuk baku
 * `{ kategori_id, bulan, tahun }` (masing-masing `null` berarti
 * "semua"). Field `periode` ('YYYY-MM' atau objek) diterima
 * sebagai jalan pintas bulan+tahun; field `bulan`/`tahun` yang
 * diberikan eksplisit menang atas isi `periode`.
 *
 * @param {object} [filter]
 * @param {number|string|null} [filter.kategori_id]
 * @param {number|string|null} [filter.bulan]
 * @param {number|string|null} [filter.tahun]
 * @param {string|object} [filter.periode] 'YYYY-MM' atau
 *   `{ bulan, tahun }`.
 * @param {object} [opsi] diteruskan ke `normalisasiKategoriId()`.
 * @returns {{kategori_id: number|null, bulan: number|null, tahun: number|null}}
 *
 * @example
 *   normalisasiFilter({ periode: '2026-11', kategori_id: '6' });
 *   // { kategori_id: 6, bulan: 11, tahun: 2026 }
 */
export function normalisasiFilter(filter = {}, opsi = {}) {
  const sumber = filter && typeof filter === 'object' ? filter : {};
  const dariPeriode = normalisasiPeriode(sumber.periode ?? null);
  return {
    kategori_id: normalisasiKategoriId(sumber.kategori_id ?? null, opsi),
    bulan:
      sumber.bulan === undefined
        ? dariPeriode.bulan
        : normalisasiBulan(sumber.bulan),
    tahun:
      sumber.tahun === undefined
        ? dariPeriode.tahun
        : normalisasiTahun(sumber.tahun),
  };
}

/**
 * Terapkan objek filter ke daftar transaksi — pintu masuk utama
 * yang dipakai UI. Filter kategori dan filter bulan/tahun
 * digabung dengan logika DAN: transaksi harus cocok keduanya.
 *
 * @param {Array<object>} daftar
 * @param {object} [filter] lihat `normalisasiFilter()`.
 * @param {object} [opsi] diteruskan ke `normalisasiKategoriId()`.
 * @returns {Array<object>} salinan daftar yang sudah tersaring.
 *
 * @example
 *   terapkanFilter(TRANSAKSI_CONTOH, { kategori_id: 7 }).length; // 3
 *   terapkanFilter(TRANSAKSI_CONTOH, { periode: '2026-11' }).length; // 18
 *   terapkanFilter(TRANSAKSI_CONTOH, { kategori_id: 6, bulan: 11, tahun: 2026 }).length; // 6
 *   terapkanFilter(TRANSAKSI_CONTOH, FILTER_AWAL).length;        // 18
 */
export function terapkanFilter(daftar, filter = {}, opsi = {}) {
  const baku = normalisasiFilter(filter, opsi);
  const perKategori = filterPerKategori(daftar, baku.kategori_id, opsi);
  return filterPerBulanTahun(perKategori, baku.bulan, baku.tahun);
}

/**
 * Ringkasan hasil saringan untuk judul di atas daftar —
 * berapa transaksi tampil dari totalnya, dan filter apa yang
 * sedang aktif. Hanya hitungan; total uang menyusul Day 14.
 *
 * @param {Array<object>} daftar daftar sebelum disaring.
 * @param {object|number|string|null} [filter=null] objek filter
 *   (lihat `normalisasiFilter()`), atau — bentuk lama Day 12 —
 *   langsung id kategori pilihan.
 * @param {object} [opsi] diteruskan ke `normalisasiKategoriId()`.
 * @returns {{kategori_id: number|null, bulan: number|null, tahun: number|null, label: string, labelPeriode: string, aktif: boolean, jumlahTampil: number, jumlahTotal: number, teks: string}}
 *   `label` adalah label kategori (bentuk Day 12), `labelPeriode`
 *   label bulan/tahunnya; contoh teks: "Menampilkan 6 dari 18
 *   transaksi · 🍜 Makanan & Minuman · November 2026".
 */
export function ringkasanFilter(daftar, filter = null, opsi = {}) {
  pastikanDaftar(daftar, 'ringkasanFilter');
  const baku = normalisasiFilter(
    filter && typeof filter === 'object' ? filter : { kategori_id: filter },
    opsi,
  );
  const hasil = terapkanFilter(daftar, baku, opsi);
  const label = labelFilterKategori(baku.kategori_id, opsi);
  const labelPeriode = labelFilterPeriode(baku.bulan, baku.tahun);
  const kategoriAktif = baku.kategori_id !== null;
  const periodeAktif = baku.bulan !== null || baku.tahun !== null;
  return {
    kategori_id: baku.kategori_id,
    bulan: baku.bulan,
    tahun: baku.tahun,
    label,
    labelPeriode,
    aktif: kategoriAktif || periodeAktif,
    jumlahTampil: hasil.length,
    jumlahTotal: daftar.length,
    teks:
      `Menampilkan ${hasil.length} dari ${daftar.length} transaksi` +
      (kategoriAktif ? ` · ${label}` : '') +
      (periodeAktif ? ` · ${labelPeriode}` : ''),
  };
}

/* ------------------------------------------------------------------ */
/* Hitungan & pengelompokan per kategori                                */
/* ------------------------------------------------------------------ */

/** Urutan hasil `hitungPerKategori()` yang diizinkan. */
export const URUTAN_KATEGORI_VALID = ['terbanyak', 'nama', 'id'];

/**
 * Hitung jumlah transaksi per kategori — bahan label dropdown
 * ("Makanan & Minuman (6)") dan penanda kategori terlaris.
 * Kategori transaksi yang tidak ada di daftar berlaku (data
 * lama) tetap dihitung, dengan nama dari kategori tersematnya
 * atau "Kategori tidak dikenal".
 *
 * @param {Array<object>} daftar
 * @param {object} [opsi]
 * @param {Array<object>} [opsi.kategori] daftar kategori berlaku.
 * @param {boolean} [opsi.sertakanKosong=false] ikutkan kategori
 *   tanpa transaksi (jumlah 0).
 * @param {'terbanyak'|'nama'|'id'} [opsi.urutan='terbanyak']
 *   'terbanyak': jumlah terbesar dulu, seri menurut nama.
 * @returns {Array<{kategori: object, kategori_id: number, jumlahTransaksi: number}>}
 * @throws {TypeError} bila `daftar` bukan array atau urutan asing.
 *
 * @example
 *   hitungPerKategori(TRANSAKSI_CONTOH)[0];
 *   // { kategori: { id: 6, nama: 'Makanan & Minuman', ... },
 *   //   kategori_id: 6, jumlahTransaksi: 6 }
 */
export function hitungPerKategori(daftar, opsi = {}) {
  pastikanDaftar(daftar, 'hitungPerKategori');
  const urutan = opsi.urutan ?? 'terbanyak';
  if (!URUTAN_KATEGORI_VALID.includes(urutan)) {
    throw new TypeError(
      `hitungPerKategori: urutan harus salah satu dari ${URUTAN_KATEGORI_VALID.join(', ')}.`,
    );
  }

  const hitungan = new Map();
  const catat = (kategori) => {
    if (!hitungan.has(kategori.id)) {
      hitungan.set(kategori.id, {
        kategori,
        kategori_id: kategori.id,
        jumlahTransaksi: 0,
      });
    }
    return hitungan.get(kategori.id);
  };

  if (opsi.sertakanKosong === true) {
    for (const kategori of daftarKategori(opsi)) {
      catat(kategori);
    }
  }
  for (const transaksi of daftar) {
    const id = kategoriIdTransaksi(transaksi);
    if (id === null) {
      continue;
    }
    const kategori =
      cariKategori(id, opsi) ||
      transaksi.kategori || {
        id,
        nama: 'Kategori tidak dikenal',
        tipe: transaksi.tipe ?? null,
        ikon: '',
        warna: '#9ca3af',
      };
    catat(kategori).jumlahTransaksi += 1;
  }

  const hasil = [...hitungan.values()];
  switch (urutan) {
    case 'nama':
      return hasil.sort(
        (a, b) =>
          a.kategori.nama.localeCompare(b.kategori.nama) ||
          a.kategori_id - b.kategori_id,
      );
    case 'id':
      return hasil.sort((a, b) => a.kategori_id - b.kategori_id);
    case 'terbanyak':
    default:
      return hasil.sort(
        (a, b) =>
          b.jumlahTransaksi - a.jumlahTransaksi ||
          a.kategori.nama.localeCompare(b.kategori.nama) ||
          a.kategori_id - b.kategori_id,
      );
  }
}

/**
 * Kelompokkan transaksi per kategori — satu kelompok per
 * kategori, isi kelompok mempertahankan urutan daftar asal.
 * Urutan kelompok sama dengan `hitungPerKategori()`.
 *
 * @param {Array<object>} daftar
 * @param {object} [opsi] diteruskan ke `hitungPerKategori()`.
 * @returns {Array<{kategori: object, kategori_id: number, jumlahTransaksi: number, transaksi: Array<object>}>}
 */
export function kelompokkanPerKategori(daftar, opsi = {}) {
  const kelompok = hitungPerKategori(daftar, opsi).map((h) => ({
    ...h,
    transaksi: [],
  }));
  const perId = new Map(kelompok.map((k) => [k.kategori_id, k]));
  for (const transaksi of daftar) {
    const id = kategoriIdTransaksi(transaksi);
    if (id !== null && perId.has(id)) {
      perId.get(id).transaksi.push(transaksi);
    }
  }
  return kelompok;
}

/* ------------------------------------------------------------------ */
/* Hitungan & pengelompokan per bulan/tahun                             */
/* ------------------------------------------------------------------ */

/** Urutan hasil `hitungPerBulanTahun()` yang diizinkan. */
export const URUTAN_PERIODE_VALID = ['terbaru', 'terlama'];

/**
 * Hitung jumlah transaksi per bulan/tahun — bahan dropdown
 * periode dan judul ringkasan bulanan (Day 25). Transaksi
 * bertanggal tidak terbaca dilewati (tidak punya periode).
 *
 * @param {Array<object>} daftar
 * @param {object} [opsi]
 * @param {'terbaru'|'terlama'} [opsi.urutan='terbaru']
 *   'terbaru': periode paling baru dulu.
 * @returns {Array<{periode: string, bulan: number, tahun: number, label: string, jumlahTransaksi: number}>}
 * @throws {TypeError} bila `daftar` bukan array atau urutan asing.
 *
 * @example
 *   hitungPerBulanTahun(TRANSAKSI_CONTOH)[0];
 *   // { periode: '2026-11', bulan: 11, tahun: 2026,
 *   //   label: 'November 2026', jumlahTransaksi: 18 }
 */
export function hitungPerBulanTahun(daftar, opsi = {}) {
  pastikanDaftar(daftar, 'hitungPerBulanTahun');
  const urutan = opsi.urutan ?? 'terbaru';
  if (!URUTAN_PERIODE_VALID.includes(urutan)) {
    throw new TypeError(
      `hitungPerBulanTahun: urutan harus salah satu dari ${URUTAN_PERIODE_VALID.join(', ')}.`,
    );
  }

  const hitungan = new Map();
  for (const transaksi of daftar) {
    const periode = periodeTransaksi(transaksi);
    if (periode === null) {
      continue;
    }
    if (!hitungan.has(periode.periode)) {
      hitungan.set(periode.periode, {
        periode: periode.periode,
        bulan: periode.bulan,
        tahun: periode.tahun,
        label: labelFilterPeriode(periode.bulan, periode.tahun),
        jumlahTransaksi: 0,
      });
    }
    hitungan.get(periode.periode).jumlahTransaksi += 1;
  }

  const hasil = [...hitungan.values()];
  return hasil.sort((a, b) =>
    urutan === 'terlama'
      ? a.periode.localeCompare(b.periode)
      : b.periode.localeCompare(a.periode),
  );
}

/**
 * Daftar periode yang benar-benar ada di daftar transaksi,
 * terbaru dulu — pilihan dropdown periode yang tidak pernah
 * menawarkan bulan kosong.
 *
 * @param {Array<object>} daftar
 * @returns {Array<{periode: string, bulan: number, tahun: number, label: string, jumlahTransaksi: number}>}
 */
export function daftarPeriode(daftar) {
  return hitungPerBulanTahun(daftar, { urutan: 'terbaru' });
}

/**
 * Kelompokkan transaksi per bulan/tahun — satu kelompok per
 * periode, isi kelompok mempertahankan urutan daftar asal.
 * Urutan kelompok sama dengan `hitungPerBulanTahun()`.
 *
 * @param {Array<object>} daftar
 * @param {object} [opsi] diteruskan ke `hitungPerBulanTahun()`.
 * @returns {Array<{periode: string, bulan: number, tahun: number, label: string, jumlahTransaksi: number, transaksi: Array<object>}>}
 */
export function kelompokkanPerBulanTahun(daftar, opsi = {}) {
  const kelompok = hitungPerBulanTahun(daftar, opsi).map((h) => ({
    ...h,
    transaksi: [],
  }));
  const perPeriode = new Map(kelompok.map((k) => [k.periode, k]));
  for (const transaksi of daftar) {
    const periode = periodeTransaksi(transaksi);
    if (periode !== null && perPeriode.has(periode.periode)) {
      perPeriode.get(periode.periode).transaksi.push(transaksi);
    }
  }
  return kelompok;
}

/* ------------------------------------------------------------------ */
/* Opsi dropdown filter                                                 */
/* ------------------------------------------------------------------ */

/**
 * Model opsi dropdown filter kategori: pilihan "Semua kategori"
 * di urutan pertama, lalu semua kategori berlaku (termasuk yang
 * belum punya transaksi, supaya daftar pilihannya lengkap),
 * masing-masing dengan jumlah transaksinya di daftar saat ini.
 *
 * @param {Array<object>} [daftar=[]] daftar untuk hitungan.
 * @param {object} [opsi]
 * @param {Array<object>} [opsi.kategori] daftar kategori berlaku.
 * @param {number|string|null} [opsi.terpilih] kategori terpilih
 *   saat ini; menandai `terpilih: true` pada opsi yang cocok.
 * @returns {Array<{value: string, label: string, kategori_id: number|null, grup: string|null, jumlahTransaksi: number, terpilih: boolean}>}
 *   `value` siap dipakai sebagai value <option>; `grup` adalah
 *   tipe kategori ('pemasukan'/'pengeluaran') untuk <optgroup>.
 *
 * @example
 *   opsiFilterKategori(TRANSAKSI_CONTOH)[0];
 *   // { value: 'semua', label: 'Semua kategori (18)', ... }
 */
export function opsiFilterKategori(daftar = [], opsi = {}) {
  pastikanDaftar(daftar, 'opsiFilterKategori');
  const terpilih = normalisasiKategoriId(opsi.terpilih ?? null, opsi);
  const hitungan = new Map(
    hitungPerKategori(daftar, { ...opsi, sertakanKosong: true }).map((h) => [
      h.kategori_id,
      h.jumlahTransaksi,
    ]),
  );

  const hasil = [
    {
      value: SEMUA_KATEGORI,
      label: `${LABEL_SEMUA_KATEGORI} (${daftar.length})`,
      kategori_id: null,
      grup: null,
      jumlahTransaksi: daftar.length,
      terpilih: terpilih === null,
    },
  ];
  for (const kategori of daftarKategori(opsi)) {
    const jumlah = hitungan.get(kategori.id) ?? 0;
    hasil.push({
      value: String(kategori.id),
      label:
        `${kategori.ikon ? `${kategori.ikon} ` : ''}${kategori.nama} (${jumlah})`,
      kategori_id: kategori.id,
      grup: kategori.tipe ?? null,
      jumlahTransaksi: jumlah,
      terpilih: terpilih === kategori.id,
    });
  }
  return hasil;
}

/**
 * Render isi <select> filter kategori sebagai HTML: opsi
 * "Semua kategori", lalu <optgroup> Pemasukan dan Pengeluaran.
 * Semua label di-escape (escapeHtml dari transaksi.js) karena
 * nama kategori bisa berasal dari buatan pengguna nanti.
 *
 * @param {Array<object>} [daftar=[]] daftar untuk hitungan.
 * @param {object} [opsi] diteruskan ke `opsiFilterKategori()`.
 * @returns {string} HTML <option>/<optgroup> siap ditempel ke <select>.
 *
 * @example
 *   selectKategori.innerHTML =
 *     renderOpsiFilterKategori(daftar, { terpilih: 6 });
 */
export function renderOpsiFilterKategori(daftar = [], opsi = {}) {
  const semuaOpsi = opsiFilterKategori(daftar, opsi);
  const renderOpsi = (o) =>
    `<option value="${escapeHtml(o.value)}"${o.terpilih ? ' selected' : ''}>${escapeHtml(o.label)}</option>`;

  const bagian = [renderOpsi(semuaOpsi[0])];
  const labelGrup = { pemasukan: 'Pemasukan', pengeluaran: 'Pengeluaran' };
  for (const grup of ['pemasukan', 'pengeluaran']) {
    const isiGrup = semuaOpsi.filter((o) => o.grup === grup);
    if (isiGrup.length === 0) {
      continue;
    }
    bagian.push(
      `<optgroup label="${labelGrup[grup]}">${isiGrup.map(renderOpsi).join('')}</optgroup>`,
    );
  }
  // Kategori tanpa tipe yang dikenal tetap ditampilkan, tanpa grup.
  for (const o of semuaOpsi.slice(1)) {
    if (o.grup !== 'pemasukan' && o.grup !== 'pengeluaran') {
      bagian.push(renderOpsi(o));
    }
  }
  return bagian.join('');
}

/**
 * Model opsi dropdown filter bulan: pilihan "Semua bulan" di
 * urutan pertama, lalu Januari-Desember.
 *
 * @param {object} [opsi]
 * @param {number|string|null} [opsi.terpilih] bulan terpilih
 *   saat ini; menandai `terpilih: true` pada opsi yang cocok.
 * @returns {Array<{value: string, label: string, bulan: number|null, terpilih: boolean}>}
 *   `value` siap dipakai sebagai value <option>.
 */
export function opsiFilterBulan(opsi = {}) {
  const terpilih = normalisasiBulan(opsi.terpilih ?? null);
  const hasil = [
    {
      value: SEMUA_BULAN,
      label: LABEL_SEMUA_BULAN,
      bulan: null,
      terpilih: terpilih === null,
    },
  ];
  for (let bulan = 1; bulan <= 12; bulan += 1) {
    hasil.push({
      value: String(bulan),
      label: namaBulan(bulan),
      bulan,
      terpilih: terpilih === bulan,
    });
  }
  return hasil;
}

/**
 * Render isi <select> filter bulan sebagai HTML.
 *
 * @param {object} [opsi] diteruskan ke `opsiFilterBulan()`.
 * @returns {string} HTML <option> siap ditempel ke <select>.
 *
 * @example
 *   selectBulan.innerHTML = renderOpsiFilterBulan({ terpilih: 11 });
 */
export function renderOpsiFilterBulan(opsi = {}) {
  return opsiFilterBulan(opsi)
    .map(
      (o) =>
        `<option value="${escapeHtml(o.value)}"${o.terpilih ? ' selected' : ''}>${escapeHtml(o.label)}</option>`,
    )
    .join('');
}

/**
 * Model opsi dropdown filter tahun: pilihan "Semua tahun" di
 * urutan pertama, lalu tahun-tahun yang benar-benar ada di
 * daftar transaksi (terbaru dulu), masing-masing dengan jumlah
 * transaksinya.
 *
 * @param {Array<object>} [daftar=[]] daftar untuk hitungan.
 * @param {object} [opsi]
 * @param {number|string|null} [opsi.terpilih] tahun terpilih
 *   saat ini; menandai `terpilih: true` pada opsi yang cocok.
 * @returns {Array<{value: string, label: string, tahun: number|null, jumlahTransaksi: number, terpilih: boolean}>}
 */
export function opsiFilterTahun(daftar = [], opsi = {}) {
  pastikanDaftar(daftar, 'opsiFilterTahun');
  const terpilih = normalisasiTahun(opsi.terpilih ?? null);
  const perTahun = new Map();
  for (const transaksi of daftar) {
    const periode = periodeTransaksi(transaksi);
    if (periode !== null) {
      perTahun.set(periode.tahun, (perTahun.get(periode.tahun) ?? 0) + 1);
    }
  }

  const hasil = [
    {
      value: SEMUA_TAHUN,
      label: `${LABEL_SEMUA_TAHUN} (${daftar.length})`,
      tahun: null,
      jumlahTransaksi: daftar.length,
      terpilih: terpilih === null,
    },
  ];
  for (const tahun of [...perTahun.keys()].sort((a, b) => b - a)) {
    const jumlah = perTahun.get(tahun);
    hasil.push({
      value: String(tahun),
      label: `${tahun} (${jumlah})`,
      tahun,
      jumlahTransaksi: jumlah,
      terpilih: terpilih === tahun,
    });
  }
  return hasil;
}

/**
 * Render isi <select> filter tahun sebagai HTML.
 *
 * @param {Array<object>} [daftar=[]] daftar untuk hitungan.
 * @param {object} [opsi] diteruskan ke `opsiFilterTahun()`.
 * @returns {string} HTML <option> siap ditempel ke <select>.
 */
export function renderOpsiFilterTahun(daftar = [], opsi = {}) {
  return opsiFilterTahun(daftar, opsi)
    .map(
      (o) =>
        `<option value="${escapeHtml(o.value)}"${o.terpilih ? ' selected' : ''}>${escapeHtml(o.label)}</option>`,
    )
    .join('');
}

/**
 * Model opsi dropdown filter periode (bulan+tahun sekaligus):
 * pilihan "Semua waktu" di urutan pertama, lalu periode yang
 * ada di daftar (terbaru dulu) dengan jumlah transaksinya.
 * `value`-nya 'YYYY-MM', bentuk yang sama dengan nilai
 * <input type="month">.
 *
 * @param {Array<object>} [daftar=[]] daftar untuk hitungan.
 * @param {object} [opsi]
 * @param {string|object|null} [opsi.terpilih] periode terpilih
 *   ('YYYY-MM' atau `{ bulan, tahun }` lengkap).
 * @returns {Array<{value: string, label: string, bulan: number|null, tahun: number|null, periode: string|null, jumlahTransaksi: number, terpilih: boolean}>}
 */
export function opsiFilterPeriode(daftar = [], opsi = {}) {
  pastikanDaftar(daftar, 'opsiFilterPeriode');
  const terpilih = normalisasiPeriode(opsi.terpilih ?? null);
  const periodeTerpilih =
    terpilih.bulan !== null && terpilih.tahun !== null
      ? `${terpilih.tahun}-${String(terpilih.bulan).padStart(2, '0')}`
      : null;

  const hasil = [
    {
      value: SEMUA_BULAN,
      label: `${LABEL_SEMUA_WAKTU} (${daftar.length})`,
      bulan: null,
      tahun: null,
      periode: null,
      jumlahTransaksi: daftar.length,
      terpilih: periodeTerpilih === null,
    },
  ];
  for (const p of daftarPeriode(daftar)) {
    hasil.push({
      value: p.periode,
      label: `${p.label} (${p.jumlahTransaksi})`,
      bulan: p.bulan,
      tahun: p.tahun,
      periode: p.periode,
      jumlahTransaksi: p.jumlahTransaksi,
      terpilih: periodeTerpilih === p.periode,
    });
  }
  return hasil;
}

/**
 * Render isi <select> filter periode sebagai HTML.
 *
 * @param {Array<object>} [daftar=[]] daftar untuk hitungan.
 * @param {object} [opsi] diteruskan ke `opsiFilterPeriode()`.
 * @returns {string} HTML <option> siap ditempel ke <select>.
 *
 * @example
 *   selectPeriode.innerHTML =
 *     renderOpsiFilterPeriode(daftar, { terpilih: '2026-11' });
 */
export function renderOpsiFilterPeriode(daftar = [], opsi = {}) {
  return opsiFilterPeriode(daftar, opsi)
    .map(
      (o) =>
        `<option value="${escapeHtml(o.value)}"${o.terpilih ? ' selected' : ''}>${escapeHtml(o.label)}</option>`,
    )
    .join('');
}

/* ------------------------------------------------------------------ */
/* State filter untuk UI                                                */
/* ------------------------------------------------------------------ */

/**
 * Buat state filter (kategori + bulan/tahun) untuk UI — pasangan
 * `buatStore()` di transaksi.js: UI cukup memegang objek ini,
 * bukan variabel filter lepas. Pilihan tidak sah ditolak sebelum
 * state berubah, jadi filter yang sedang tampil tidak pernah
 * rusak oleh nilai <select>/<input> yang asing.
 *
 * @param {object} [filterAwal={}] filter awal (lihat
 *   `normalisasiFilter()`); default FILTER_AWAL.
 * @param {object} [opsi] diteruskan ke `normalisasiKategoriId()`.
 * @returns {object} state filter (lihat method di bawah).
 *
 * @example
 *   const filter = buatFilter();
 *   filter.setKategori(selectKategori.value);
 *   filter.setPeriode(inputBulan.value); // 'YYYY-MM'
 *   wadahDaftar.innerHTML =
 *     renderDaftarTransaksi(filter.terapkan(store.semua()));
 */
export function buatFilter(filterAwal = {}, opsi = {}) {
  let baku = normalisasiFilter(filterAwal, opsi);

  return {
    /** Salinan filter saat ini: { kategori_id, bulan, tahun }. */
    filter() {
      return { ...baku };
    },

    /** Id kategori terpilih, atau null untuk semua kategori. */
    kategoriId() {
      return baku.kategori_id;
    },

    /** Bulan terpilih (1-12), atau null untuk semua bulan. */
    bulan() {
      return baku.bulan;
    },

    /** Tahun terpilih, atau null untuk semua tahun. */
    tahun() {
      return baku.tahun;
    },

    /** Periode terpilih: { bulan, tahun } (null = semua). */
    periode() {
      return { bulan: baku.bulan, tahun: baku.tahun };
    },

    /**
     * Nilai siap <input type="month">: 'YYYY-MM' bila bulan dan
     * tahun sama-sama terpilih, selain itu '' (tanpa periode).
     */
    nilaiPeriode() {
      if (baku.bulan === null || baku.tahun === null) {
        return '';
      }
      return `${baku.tahun}-${String(baku.bulan).padStart(2, '0')}`;
    },

    /** Nilai siap <select> kategori: 'semua' atau teks id. */
    nilaiSelect() {
      return baku.kategori_id === null
        ? SEMUA_KATEGORI
        : String(baku.kategori_id);
    },

    /** Label kategori terpilih (lihat `labelFilterKategori()`). */
    label() {
      return labelFilterKategori(baku.kategori_id, opsi);
    },

    /** Label periode terpilih (lihat `labelFilterPeriode()`). */
    labelPeriode() {
      return labelFilterPeriode(baku.bulan, baku.tahun);
    },

    /** Apakah filter kategori sedang aktif? */
    kategoriAktif() {
      return baku.kategori_id !== null;
    },

    /** Apakah filter bulan/tahun sedang aktif? */
    periodeAktif() {
      return baku.bulan !== null || baku.tahun !== null;
    },

    /** Apakah ada filter apa pun yang aktif? */
    aktif() {
      return this.kategoriAktif() || this.periodeAktif();
    },

    /**
     * Ganti kategori terpilih. Nilai tidak sah melempar
     * ErrorFilterTidakValid dan state tidak berubah.
     *
     * @param {number|string|null} kategoriBaru
     * @returns {number|null} id kategori setelah diganti.
     */
    setKategori(kategoriBaru) {
      baku = {
        ...baku,
        kategori_id: normalisasiKategoriId(kategoriBaru, opsi),
      };
      return baku.kategori_id;
    },

    /**
     * Ganti bulan terpilih. Nilai tidak sah melempar
     * ErrorFilterTidakValid dan state tidak berubah.
     *
     * @param {number|string|null} bulanBaru
     * @returns {number|null} bulan setelah diganti.
     */
    setBulan(bulanBaru) {
      baku = { ...baku, bulan: normalisasiBulan(bulanBaru) };
      return baku.bulan;
    },

    /**
     * Ganti tahun terpilih. Nilai tidak sah melempar
     * ErrorFilterTidakValid dan state tidak berubah.
     *
     * @param {number|string|null} tahunBaru
     * @returns {number|null} tahun setelah diganti.
     */
    setTahun(tahunBaru) {
      baku = { ...baku, tahun: normalisasiTahun(tahunBaru) };
      return baku.tahun;
    },

    /**
     * Ganti bulan+tahun sekaligus — dari nilai
     * <input type="month"> ('YYYY-MM'), objek `{ bulan, tahun }`,
     * atau nilai "semua". Nilai tidak sah melempar
     * ErrorFilterTidakValid dan state tidak berubah.
     *
     * @param {string|object|null} periodeBaru
     * @returns {{bulan: number|null, tahun: number|null}}
     */
    setPeriode(periodeBaru) {
      const periode = normalisasiPeriode(periodeBaru);
      baku = { ...baku, bulan: periode.bulan, tahun: periode.tahun };
      return this.periode();
    },

    /**
     * Ganti seluruh filter sekaligus (kategori + periode).
     * Nilai tidak sah melempar ErrorFilterTidakValid dan state
     * tidak berubah.
     *
     * @param {object} filterBaru lihat `normalisasiFilter()`.
     * @returns {{kategori_id: number|null, bulan: number|null, tahun: number|null}}
     */
    setFilter(filterBaru) {
      baku = normalisasiFilter(filterBaru, opsi);
      return this.filter();
    },

    /** Kembali ke "semua kategori" (periode tidak berubah). */
    resetKategori() {
      baku = { ...baku, kategori_id: null };
      return baku.kategori_id;
    },

    /** Kembali ke "semua waktu" (kategori tidak berubah). */
    resetPeriode() {
      baku = { ...baku, bulan: null, tahun: null };
      return this.periode();
    },

    /** Kembali ke FILTER_AWAL: semua kategori, semua waktu. */
    reset() {
      baku = { ...FILTER_AWAL };
      return this.filter();
    },

    /**
     * Saring daftar dengan filter terpilih saat ini.
     *
     * @param {Array<object>} daftar
     * @returns {Array<object>}
     */
    terapkan(daftar) {
      return terapkanFilter(daftar, baku, opsi);
    },

    /**
     * Ringkasan hasil saringan saat ini (lihat `ringkasanFilter()`).
     *
     * @param {Array<object>} daftar
     * @returns {object}
     */
    ringkasan(daftar) {
      return ringkasanFilter(daftar, baku, opsi);
    },

    /**
     * Model opsi dropdown kategori dengan pilihan saat ini tertandai.
     *
     * @param {Array<object>} [daftar=[]]
     * @returns {Array<object>}
     */
    opsi(daftar = []) {
      return opsiFilterKategori(daftar, {
        ...opsi,
        terpilih: baku.kategori_id,
      });
    },

    /**
     * HTML isi <select> kategori dengan pilihan saat ini tertandai.
     *
     * @param {Array<object>} [daftar=[]]
     * @returns {string}
     */
    renderOpsi(daftar = []) {
      return renderOpsiFilterKategori(daftar, {
        ...opsi,
        terpilih: baku.kategori_id,
      });
    },

    /**
     * Model opsi dropdown bulan dengan pilihan saat ini tertandai.
     *
     * @returns {Array<object>}
     */
    opsiBulan() {
      return opsiFilterBulan({ terpilih: baku.bulan });
    },

    /**
     * HTML isi <select> bulan dengan pilihan saat ini tertandai.
     *
     * @returns {string}
     */
    renderOpsiBulan() {
      return renderOpsiFilterBulan({ terpilih: baku.bulan });
    },

    /**
     * Model opsi dropdown tahun dengan pilihan saat ini tertandai.
     *
     * @param {Array<object>} [daftar=[]]
     * @returns {Array<object>}
     */
    opsiTahun(daftar = []) {
      return opsiFilterTahun(daftar, { terpilih: baku.tahun });
    },

    /**
     * HTML isi <select> tahun dengan pilihan saat ini tertandai.
     *
     * @param {Array<object>} [daftar=[]]
     * @returns {string}
     */
    renderOpsiTahun(daftar = []) {
      return renderOpsiFilterTahun(daftar, { terpilih: baku.tahun });
    },

    /**
     * Model opsi dropdown periode dengan pilihan saat ini tertandai.
     *
     * @param {Array<object>} [daftar=[]]
     * @returns {Array<object>}
     */
    opsiPeriode(daftar = []) {
      return opsiFilterPeriode(daftar, { terpilih: this.periode() });
    },

    /**
     * HTML isi <select> periode dengan pilihan saat ini tertandai.
     *
     * @param {Array<object>} [daftar=[]]
     * @returns {string}
     */
    renderOpsiPeriode(daftar = []) {
      return renderOpsiFilterPeriode(daftar, { terpilih: this.periode() });
    },
  };
}

/**
 * Buat state filter kategori — bentuk Day 12, kini dibungkus
 * `buatFilter()` sehingga state yang sama juga memegang
 * bulan/tahun (Day 13). Method kategori Day 12 tetap tersedia.
 *
 * @param {number|string|null} [kategoriAwal=null] kategori awal.
 * @param {object} [opsi] diteruskan ke `normalisasiKategoriId()`.
 * @returns {object} state filter (lihat `buatFilter()`).
 */
export function buatFilterKategori(kategoriAwal = null, opsi = {}) {
  return buatFilter({ kategori_id: kategoriAwal }, opsi);
}

export default {
  SEMUA_KATEGORI,
  LABEL_SEMUA_KATEGORI,
  SEMUA_BULAN,
  LABEL_SEMUA_BULAN,
  SEMUA_TAHUN,
  LABEL_SEMUA_TAHUN,
  LABEL_SEMUA_WAKTU,
  FILTER_AWAL,
  URUTAN_KATEGORI_VALID,
  URUTAN_PERIODE_VALID,
  ErrorFilterTidakValid,
  normalisasiKategoriId,
  kategoriIdTransaksi,
  labelFilterKategori,
  normalisasiBulan,
  normalisasiTahun,
  normalisasiPeriode,
  periodeTransaksi,
  labelFilterPeriode,
  filterPerKategori,
  transaksiPadaPeriode,
  filterPerBulanTahun,
  normalisasiFilter,
  terapkanFilter,
  ringkasanFilter,
  hitungPerKategori,
  kelompokkanPerKategori,
  hitungPerBulanTahun,
  daftarPeriode,
  kelompokkanPerBulanTahun,
  opsiFilterKategori,
  renderOpsiFilterKategori,
  opsiFilterBulan,
  renderOpsiFilterBulan,
  opsiFilterTahun,
  renderOpsiFilterTahun,
  opsiFilterPeriode,
  renderOpsiFilterPeriode,
  buatFilter,
  buatFilterKategori,
};
