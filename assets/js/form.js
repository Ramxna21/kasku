/**
 * KasKu — Form Tambah & Edit Transaksi
 * Day 18 (4 Desember 2026)
 *
 * Form tambah transaksi beserta validasi di sisi UI. File ini
 * TIDAK menulis ulang aturan validasi: semua aturan berasal dari
 * assets/js/transaksi.js (Day 8-11) — `validasiTransaksi()` untuk
 * pemeriksaan menyeluruh dan validator per field untuk pesan di
 * samping field yang salah. Yang ditambahkan di sini adalah
 * lapisan form-nya:
 *
 * - Nilai awal form (tipe 'pengeluaran', tanggal hari ini).
 * - Pilihan kategori yang mengikuti tipe yang dipilih, dan tipe
 *   yang otomatis mengikuti kategori (aturan Day 2 no. 2: tipe
 *   transaksi selalu sama dengan tipe kategorinya).
 * - Pemeriksaan format teks jumlah yang lebih ketat daripada
 *   parseRupiah() — "25rb" ditolak di form, bukan diam-diam
 *   dibaca sebagai 25.
 * - Pesan galat per field (dari `ErrorValidasiTransaksi.errors`)
 *   lengkap dengan aria-invalid / aria-describedby, plus
 *   ringkasan galat untuk pembaca layar.
 * - Mode edit: memuat transaksi yang sudah ada lewat
 *   `siapkanDataEdit()` (Day 10), menyimpan lewat
 *   `editTransaksi()`.
 * - Render HTML form (`renderFormTransaksi()`) dan pemasangan
 *   ke DOM (`pasangFormTransaksi()`) yang menyambung ke store
 *   Day 8-11 (`buatStore()`) atau daftar biasa.
 *
 * Data yang lolos dari sini tetap harus divalidasi ulang di
 * server oleh backend/controllers/TransaksiController.php
 * (Day 23-24) — validasi UI hanya untuk umpan balik cepat,
 * bukan pengganti validasi backend.
 *
 * Batasan hari ini: kelas CSS form (`form-transaksi__*`)
 * disiapkan di render, tetapi gaya visualnya menyusul bersama
 * penyesuaian tampilan berikutnya; penyimpanan tetap (API
 * backend) baru datang di Minggu 4.
 *
 * ES module, dependensi format.js, data.js, dan transaksi.js:
 *   import { renderFormTransaksi, pasangFormTransaksi } from './form.js';
 */

import { tanggalHariIni } from './format.js';
import { KATEGORI_DEFAULT } from './data.js';
import {
  ErrorValidasiTransaksi,
  MAKSIMAL_CATATAN,
  MAKSIMAL_DESKRIPSI,
  TIPE_PEMASUKAN,
  TIPE_PENGELUARAN,
  TIPE_VALID,
  editTransaksi,
  escapeHtml,
  normalisasiTransaksi,
  parseJumlah,
  siapkanDataEdit,
  tambahTransaksi,
  validasiCatatan,
  validasiDeskripsi,
  validasiJumlah,
  validasiKategoriId,
  validasiKesesuaianTipe,
  validasiTanggal,
  validasiTipe,
  validasiTransaksi,
} from './transaksi.js';

/* ------------------------------------------------------------------ */
/* Field form                                                           */
/* ------------------------------------------------------------------ */

/** Urutan field form, juga urutan pesan galat ditampilkan. */
export const DAFTAR_FIELD = [
  'tipe',
  'kategori_id',
  'jumlah',
  'tanggal',
  'deskripsi',
  'catatan',
];

/** Label yang dibaca pengguna untuk tiap field. */
export const LABEL_FIELD = Object.freeze({
  tipe: 'Tipe transaksi',
  kategori_id: 'Kategori',
  jumlah: 'Jumlah',
  tanggal: 'Tanggal',
  deskripsi: 'Deskripsi',
  catatan: 'Catatan',
});

/** Label radio tipe, sama dengan nama grup kategori di Day 12. */
export const LABEL_TIPE = Object.freeze({
  [TIPE_PEMASUKAN]: 'Pemasukan',
  [TIPE_PENGELUARAN]: 'Pengeluaran',
});

/** Mode form: menambah transaksi baru atau mengubah yang ada. */
export const MODE_TAMBAH = 'tambah';
export const MODE_EDIT = 'edit';

/**
 * Pola teks jumlah yang diterima form: angka polos ("25000"),
 * berformat ribuan Indonesia ("25.000", "3.500.000,75"), boleh
 * diawali "Rp". Lebih ketat dari parseRupiah() (Day 4) yang
 * membuang semua huruf — di form, "25rb" harus ditolak supaya
 * pengguna sadar salah ketik, bukan tercatat Rp25.
 */
const POLA_JUMLAH_FORM = /^(Rp\s*)?(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/;

/* ------------------------------------------------------------------ */
/* Nilai awal & penyesuaian tipe/kategori                               */
/* ------------------------------------------------------------------ */

/**
 * Nilai awal form tambah: tipe pengeluaran (yang paling sering
 * dicatat), tanggal hari ini, field lain kosong.
 *
 * @param {object} [opsi]
 * @param {string} [opsi.tipe='pengeluaran'] tipe terpilih awal.
 * @param {string} [opsi.tanggal] tanggal awal 'YYYY-MM-DD';
 *   bawaan hari ini (tanggalHariIni() dari format.js).
 * @param {number|string} [opsi.kategori_id] kategori awal;
 *   tipe menyesuaikan mengikuti kategorinya.
 * @param {Array<object>} [opsi.kategori] daftar kategori berlaku.
 * @returns {{tipe: string, kategori_id: string, jumlah: string,
 *   tanggal: string, deskripsi: string, catatan: string}}
 *   Semua nilai berupa teks, seperti nilai kontrol form HTML.
 */
export function nilaiAwalForm(opsi = {}) {
  const kategori = opsi.kategori ?? KATEGORI_DEFAULT;
  const nilai = {
    tipe: TIPE_VALID.includes(opsi.tipe) ? opsi.tipe : TIPE_PENGELUARAN,
    kategori_id:
      opsi.kategori_id === undefined || opsi.kategori_id === null
        ? ''
        : String(opsi.kategori_id),
    jumlah: '',
    tanggal: opsi.tanggal ?? tanggalHariIni(),
    deskripsi: '',
    catatan: '',
  };
  return sesuaikanTipeDenganKategori(nilai, kategori);
}

/**
 * Kategori yang cocok untuk satu tipe — isi dropdown kategori
 * hanya menampilkan kategori bertipe sama dengan tipe terpilih,
 * sehingga ketidakcocokan tipe/kategori (aturan Day 2 no. 2)
 * tidak bisa terjadi dari UI.
 *
 * @param {string} tipe 'pemasukan' atau 'pengeluaran'.
 * @param {Array<object>} [kategori=KATEGORI_DEFAULT]
 * @returns {Array<object>} kategori bertipe sama, urutan asli.
 */
export function kategoriUntukTipe(tipe, kategori = KATEGORI_DEFAULT) {
  return kategori.filter((k) => k.tipe === tipe);
}

/**
 * Sesuaikan `tipe` mengikuti kategori yang dipilih. Dipakai
 * saat pengguna mengganti kategori: kategori menentukan arah
 * arus uang, jadi radio tipe ikut berubah alih-alih memunculkan
 * galat ketidakcocokan.
 *
 * @param {object} nilai nilai form saat ini.
 * @param {Array<object>} [kategori=KATEGORI_DEFAULT]
 * @returns {object} salinan nilai dengan tipe yang disesuaikan;
 *   nilai asal tidak diubah. Bila kategori belum dipilih atau
 *   tidak ditemukan, nilai dikembalikan apa adanya.
 */
export function sesuaikanTipeDenganKategori(nilai, kategori = KATEGORI_DEFAULT) {
  const id = Number(nilai.kategori_id);
  if (!Number.isInteger(id) || id <= 0) {
    return { ...nilai };
  }
  const ditemukan = kategori.find((k) => k.id === id);
  if (!ditemukan || !TIPE_VALID.includes(ditemukan.tipe)) {
    return { ...nilai };
  }
  return { ...nilai, tipe: ditemukan.tipe };
}

/**
 * Format angka menjadi teks siap tampil di input jumlah:
 * tanpa awalan "Rp", pemisah ribuan titik, desimal koma bila
 * ada sen. Kebalikan arah dari parseJumlah() (Day 8).
 *
 * @param {number|string} jumlah angka atau teks jumlah.
 * @returns {string} contoh: 25000 -> "25.000"; tidak valid -> "".
 */
export function formatJumlahUntukInput(jumlah) {
  const angka = parseJumlah(jumlah);
  if (angka === null || angka < 0) {
    return '';
  }
  const adaSen = angka % 1 !== 0;
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: adaSen ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(angka);
}

/* ------------------------------------------------------------------ */
/* Validasi form                                                        */
/* ------------------------------------------------------------------ */

/**
 * Periksa teks jumlah dari form: formatnya harus angka
 * Indonesia yang wajar (POLA_JUMLAH_FORM), lalu aturan Day 8
 * (lebih dari 0, maksimal DECIMAL(15,2)) tetap berlaku lewat
 * validasiJumlah().
 *
 * @param {unknown} jumlah nilai field jumlah.
 * @returns {{field: string, pesan: string}|null} null bila valid.
 */
export function validasiJumlahForm(jumlah) {
  if (typeof jumlah === 'string' && jumlah.trim() !== '') {
    if (!POLA_JUMLAH_FORM.test(jumlah.trim())) {
      return {
        field: 'jumlah',
        pesan: 'Jumlah harus berupa angka positif, mis. 25.000.',
      };
    }
  }
  return validasiJumlah(jumlah);
}

/**
 * Susun data mentah bentuk yang dimengerti validasiTransaksi()
 * dan tambahTransaksi() dari nilai form (yang semuanya teks).
 */
function buatDataMentah(nilai) {
  return {
    kategori_id:
      nilai.kategori_id === '' ||
      nilai.kategori_id === undefined ||
      nilai.kategori_id === null
        ? ''
        : Number(nilai.kategori_id),
    tipe: nilai.tipe,
    jumlah: nilai.jumlah,
    tanggal: nilai.tanggal ?? '',
    deskripsi: typeof nilai.deskripsi === 'string' ? nilai.deskripsi : '',
    catatan: nilai.catatan ?? '',
  };
}

/**
 * Periksa satu field saja — untuk validasi saat field
 * ditinggalkan (blur), tanpa memunculkan galat field lain yang
 * belum disentuh pengguna.
 *
 * @param {string} field salah satu DAFTAR_FIELD.
 * @param {object} nilai nilai form saat ini.
 * @param {object} [opsi]
 * @param {Array<object>} [opsi.kategori] daftar kategori berlaku.
 * @returns {{field: string, pesan: string}|null} null bila valid.
 */
export function validasiField(field, nilai, opsi = {}) {
  const kategori = opsi.kategori ?? KATEGORI_DEFAULT;
  const data = buatDataMentah(nilai);
  switch (field) {
    case 'tipe':
      return (
        validasiTipe(data.tipe) ??
        validasiKesesuaianTipe(data.kategori_id, data.tipe, kategori)
      );
    case 'kategori_id':
      return validasiKategoriId(data.kategori_id, kategori);
    case 'jumlah':
      return validasiJumlahForm(data.jumlah);
    case 'tanggal':
      // Tanggal kosong berarti hari ini (aturan Day 8).
      return data.tanggal === '' ? null : validasiTanggal(data.tanggal);
    case 'deskripsi':
      return validasiDeskripsi(data.deskripsi);
    case 'catatan':
      return validasiCatatan(data.catatan);
    default:
      throw new TypeError(`validasiField: field tidak dikenal: ${field}`);
  }
}

/**
 * Petakan daftar galat menjadi satu pesan per field (pesan
 * pertama yang menang) — bentuk yang dibutuhkan render form
 * untuk menaruh pesan di samping field yang salah.
 *
 * @param {Array<{field: string, pesan: string}>} errors
 * @returns {Object<string, string>} mis. { jumlah: '...' }.
 */
export function pesanErrorPerField(errors) {
  const hasil = {};
  for (const galat of errors) {
    if (!(galat.field in hasil)) {
      hasil[galat.field] = galat.pesan;
    }
  }
  return hasil;
}

/**
 * Ringkasan galat satu kalimat untuk wilayah aria-live di atas
 * form, supaya pembaca layar mengumumkan masalahnya sekaligus.
 *
 * @param {Array<{field: string, pesan: string}>} errors
 * @returns {string} '' bila tidak ada galat.
 */
export function ringkasanErrorForm(errors) {
  if (!Array.isArray(errors) || errors.length === 0) {
    return '';
  }
  const fieldBermasalah = [...new Set(errors.map((e) => e.field))].map(
    (f) => LABEL_FIELD[f] ?? f,
  );
  return (
    `Ada ${fieldBermasalah.length} isian yang perlu diperbaiki: ` +
    `${fieldBermasalah.join(', ')}.`
  );
}

/**
 * Validasi menyeluruh nilai form. Aturan dasarnya persis
 * validasiTransaksi() (Day 8); satu-satunya tambahan UI adalah
 * format teks jumlah yang lebih ketat (validasiJumlahForm).
 * Tidak melempar — hasilnya siap ditampilkan.
 *
 * @param {object} nilai nilai form saat ini.
 * @param {object} [opsi]
 * @param {Array<object>} [opsi.kategori] daftar kategori berlaku.
 * @returns {{valid: boolean,
 *   errors: Array<{field: string, pesan: string}>,
 *   errorsPerField: Object<string, string>,
 *   data: object|null}} `data` adalah data bersih siap
 *   tambahTransaksi()/editTransaksi() bila valid, selain itu null.
 *
 * @example
 *   validasiForm({ tipe: 'pengeluaran', kategori_id: '6',
 *     jumlah: '25rb', tanggal: '2026-12-04',
 *     deskripsi: 'Makan siang', catatan: '' }).valid;
 *   // false — jumlah "25rb" ditolak formatnya
 */
export function validasiForm(nilai, opsi = {}) {
  const kategori = opsi.kategori ?? KATEGORI_DEFAULT;
  const data = buatDataMentah(nilai);

  const errors = validasiTransaksi(data, { kategori }).filter(
    (e) => e.field !== 'jumlah',
  );
  const galatJumlah = validasiJumlahForm(data.jumlah);
  if (galatJumlah !== null) {
    errors.push(galatJumlah);
  }
  errors.sort(
    (a, b) => DAFTAR_FIELD.indexOf(a.field) - DAFTAR_FIELD.indexOf(b.field),
  );

  const valid = errors.length === 0;
  return {
    valid,
    errors,
    errorsPerField: pesanErrorPerField(errors),
    data: valid ? normalisasiTransaksi(data) : null,
  };
}

/**
 * Siapkan data transaksi bersih dari nilai form, atau lempar
 * ErrorValidasiTransaksi (Day 8) bila ada yang tidak valid —
 * pasangan melempar dari validasiForm(), untuk alur simpan
 * yang memakai try/catch.
 *
 * @param {object} nilai nilai form saat ini.
 * @param {object} [opsi] diteruskan ke validasiForm().
 * @returns {object} data bersih (jumlah angka, deskripsi
 *   ter-trim, catatan kosong menjadi null, tanggal kosong
 *   menjadi hari ini).
 * @throws {ErrorValidasiTransaksi}
 */
export function siapkanDataTransaksi(nilai, opsi = {}) {
  const hasil = validasiForm(nilai, opsi);
  if (!hasil.valid) {
    throw new ErrorValidasiTransaksi(hasil.errors);
  }
  return hasil.data;
}

/* ------------------------------------------------------------------ */
/* Pilihan kategori                                                     */
/* ------------------------------------------------------------------ */

/**
 * Model opsi dropdown kategori untuk tipe terpilih: satu opsi
 * penampung "Pilih kategori", lalu kategori bertipe sama
 * (ikon + nama), dengan penanda terpilih.
 *
 * @param {object} [opsi]
 * @param {string} [opsi.tipe='pengeluaran'] tipe terpilih.
 * @param {number|string} [opsi.terpilih] kategori_id terpilih.
 * @param {Array<object>} [opsi.kategori] daftar kategori berlaku.
 * @returns {Array<{value: string, label: string,
 *   kategori_id: number|null, terpilih: boolean}>}
 */
export function opsiKategoriForm(opsi = {}) {
  const kategori = opsi.kategori ?? KATEGORI_DEFAULT;
  const tipe = TIPE_VALID.includes(opsi.tipe) ? opsi.tipe : TIPE_PENGELUARAN;
  const terpilih = Number(opsi.terpilih);
  const hasil = [
    {
      value: '',
      label: 'Pilih kategori',
      kategori_id: null,
      terpilih: !Number.isInteger(terpilih) || terpilih <= 0,
    },
  ];
  for (const k of kategoriUntukTipe(tipe, kategori)) {
    hasil.push({
      value: String(k.id),
      label: `${k.ikon ? `${k.ikon} ` : ''}${k.nama}`,
      kategori_id: k.id,
      terpilih: terpilih === k.id,
    });
  }
  return hasil;
}

/**
 * Render isi <select> kategori sebagai HTML. Label di-escape
 * (escapeHtml dari transaksi.js) karena nama kategori kelak
 * bisa berasal dari buatan pengguna.
 *
 * @param {object} [opsi] diteruskan ke opsiKategoriForm().
 * @returns {string} HTML <option> siap ditempel ke <select>.
 */
export function renderOpsiKategoriForm(opsi = {}) {
  return opsiKategoriForm(opsi)
    .map(
      (o) =>
        `<option value="${escapeHtml(o.value)}"${o.terpilih ? ' selected' : ''}>${escapeHtml(o.label)}</option>`,
    )
    .join('');
}

/* ------------------------------------------------------------------ */
/* Render form                                                          */
/* ------------------------------------------------------------------ */

/**
 * Render satu field form: label, kontrol, petunjuk (bila ada),
 * dan tempat pesan galat. Elemen galat selalu dirender (dengan
 * atribut hidden bila belum ada galat) supaya tampilkanErrorForm()
 * tinggal mengisi teksnya tanpa membuat elemen baru.
 */
function renderField(prefix, field, kontrol, opsi = {}) {
  const pesan = opsi.pesan ?? '';
  const petunjuk = opsi.petunjuk
    ? `<p class="form-transaksi__petunjuk" id="${prefix}-petunjuk-${field}">${escapeHtml(opsi.petunjuk)}</p>`
    : '';
  return (
    `<div class="form-transaksi__field${pesan ? ' form-transaksi__field--error' : ''}">` +
    `<label class="form-transaksi__label" for="${prefix}-${field}">${escapeHtml(LABEL_FIELD[field])}</label>` +
    kontrol +
    petunjuk +
    `<p class="form-transaksi__error" id="${prefix}-error-${field}" ` +
    `data-error-untuk="${field}"${pesan ? '' : ' hidden'}>${escapeHtml(pesan)}</p>` +
    `</div>`
  );
}

/** Atribut aria untuk kontrol satu field. */
function atributAria(prefix, field, adaPetunjuk, adaPesan) {
  const describedBy = [
    adaPetunjuk ? `${prefix}-petunjuk-${field}` : '',
    `${prefix}-error-${field}`,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    ` aria-describedby="${describedBy}"` +
    (adaPesan ? ' aria-invalid="true"' : '')
  );
}

/**
 * Render form tambah/edit transaksi sebagai HTML. Kelas
 * `form-transaksi__*` disiapkan untuk gaya visual berikutnya;
 * struktur dan atribut aksesibilitasnya sudah lengkap di sini.
 *
 * @param {object} [nilai] nilai form saat ini (bawaan
 *   nilaiAwalForm()).
 * @param {object} [opsi]
 * @param {string} [opsi.mode='tambah'] 'tambah' atau 'edit'.
 * @param {number} [opsi.idEdit] id transaksi yang diedit.
 * @param {Array<{field: string, pesan: string}>} [opsi.errors=[]]
 *   galat yang ditampilkan di samping field masing-masing.
 * @param {string} [opsi.idPrefix='form-transaksi'] awalan id
 *   form dan field-fieldnya.
 * @param {Array<object>} [opsi.kategori] daftar kategori berlaku.
 * @returns {string} HTML <form> siap ditempel ke halaman.
 *
 * @example
 *   document.getElementById('wadah-form').innerHTML =
 *     renderFormTransaksi();
 *   pasangFormTransaksi(document.getElementById('form-transaksi'),
 *     { store, onSimpan: () => gambarUlangDaftar() });
 */
export function renderFormTransaksi(nilai = {}, opsi = {}) {
  const kategori = opsi.kategori ?? KATEGORI_DEFAULT;
  const prefix = opsi.idPrefix ?? 'form-transaksi';
  const mode = opsi.mode === MODE_EDIT ? MODE_EDIT : MODE_TAMBAH;
  const errors = opsi.errors ?? [];
  const perField = pesanErrorPerField(errors);
  const ringkasan = ringkasanErrorForm(errors);

  const nilaiEfektif = sesuaikanTipeDenganKategori(
    { ...nilaiAwalForm(opsi), ...nilai },
    kategori,
  );

  const radioTipe = TIPE_VALID.map(
    (tipe) =>
      `<label class="form-transaksi__radio">` +
      `<input type="radio" name="tipe" value="${tipe}"` +
      `${nilaiEfektif.tipe === tipe ? ' checked' : ''}` +
      `${atributAria(prefix, 'tipe', false, Boolean(perField.tipe))} /> ` +
      `${escapeHtml(LABEL_TIPE[tipe])}</label>`,
  ).join('');

  const fieldTipe =
    `<fieldset class="form-transaksi__field${perField.tipe ? ' form-transaksi__field--error' : ''}">` +
    `<legend class="form-transaksi__label">${escapeHtml(LABEL_FIELD.tipe)}</legend>` +
    radioTipe +
    `<p class="form-transaksi__error" id="${prefix}-error-tipe" ` +
    `data-error-untuk="tipe"${perField.tipe ? '' : ' hidden'}>${escapeHtml(perField.tipe ?? '')}</p>` +
    `</fieldset>`;

  const fieldKategori = renderField(
    prefix,
    'kategori_id',
    `<select class="form-transaksi__kontrol" id="${prefix}-kategori_id" name="kategori_id" required` +
      `${atributAria(prefix, 'kategori_id', false, Boolean(perField.kategori_id))}>` +
      renderOpsiKategoriForm({
        tipe: nilaiEfektif.tipe,
        terpilih: nilaiEfektif.kategori_id,
        kategori,
      }) +
      `</select>`,
    { pesan: perField.kategori_id },
  );

  const fieldJumlah = renderField(
    prefix,
    'jumlah',
    `<input class="form-transaksi__kontrol" id="${prefix}-jumlah" name="jumlah" ` +
      `type="text" inputmode="decimal" autocomplete="off" required ` +
      `placeholder="mis. 25.000" value="${escapeHtml(nilaiEfektif.jumlah)}"` +
      `${atributAria(prefix, 'jumlah', true, Boolean(perField.jumlah))} />`,
    {
      pesan: perField.jumlah,
      petunjuk: 'Tanpa tanda minus — arah uang ditentukan tipe transaksi.',
    },
  );

  const fieldTanggal = renderField(
    prefix,
    'tanggal',
    `<input class="form-transaksi__kontrol" id="${prefix}-tanggal" name="tanggal" ` +
      `type="date" max="${tanggalHariIni()}" required ` +
      `value="${escapeHtml(nilaiEfektif.tanggal)}"` +
      `${atributAria(prefix, 'tanggal', true, Boolean(perField.tanggal))} />`,
    {
      pesan: perField.tanggal,
      petunjuk: 'Tanggal kejadian; tidak boleh di masa depan.',
    },
  );

  const fieldDeskripsi = renderField(
    prefix,
    'deskripsi',
    `<input class="form-transaksi__kontrol" id="${prefix}-deskripsi" name="deskripsi" ` +
      `type="text" maxlength="${MAKSIMAL_DESKRIPSI}" required ` +
      `placeholder="mis. Makan siang di warteg" ` +
      `value="${escapeHtml(nilaiEfektif.deskripsi)}"` +
      `${atributAria(prefix, 'deskripsi', false, Boolean(perField.deskripsi))} />`,
    { pesan: perField.deskripsi },
  );

  const fieldCatatan = renderField(
    prefix,
    'catatan',
    `<textarea class="form-transaksi__kontrol" id="${prefix}-catatan" name="catatan" ` +
      `maxlength="${MAKSIMAL_CATATAN}" rows="2" placeholder="Opsional"` +
      `${atributAria(prefix, 'catatan', false, Boolean(perField.catatan))}>` +
      `${escapeHtml(nilaiEfektif.catatan)}</textarea>`,
    { pesan: perField.catatan },
  );

  const tombolBatal =
    mode === MODE_EDIT
      ? `<button type="button" class="form-transaksi__batal" data-batal>Batal edit</button>`
      : '';

  return (
    `<form id="${prefix}" class="form-transaksi" data-mode="${mode}"` +
    `${mode === MODE_EDIT && opsi.idEdit !== undefined ? ` data-id-edit="${escapeHtml(opsi.idEdit)}"` : ''} novalidate>` +
    `<div class="form-transaksi__ringkasan-error" data-ringkasan-error ` +
    `role="alert"${ringkasan ? '' : ' hidden'}>${escapeHtml(ringkasan)}</div>` +
    fieldTipe +
    fieldKategori +
    fieldJumlah +
    fieldTanggal +
    fieldDeskripsi +
    fieldCatatan +
    `<div class="form-transaksi__aksi">` +
    `<button type="submit" class="form-transaksi__simpan">` +
    `${mode === MODE_EDIT ? 'Simpan perubahan' : 'Tambah transaksi'}</button>` +
    tombolBatal +
    `</div></form>`
  );
}

/* ------------------------------------------------------------------ */
/* Pengendali form (tanpa DOM)                                          */
/* ------------------------------------------------------------------ */

/**
 * Pengendali keadaan form: nilai, mode tambah/edit, field yang
 * sudah disentuh, dan galat yang sedang ditampilkan. Galat
 * hanya muncul untuk field yang sudah disentuh (atau semua
 * field setelah percobaan simpan pertama), supaya form yang
 * baru dibuka tidak langsung penuh pesan merah.
 *
 * @param {object} [opsi] diteruskan ke nilaiAwalForm();
 *   `opsi.kategori` berlaku untuk semua validasi.
 * @returns {object} pengendali form.
 *
 * @example
 *   const form = buatFormTransaksi();
 *   form.atur('kategori_id', '6'); // tipe otomatis 'pengeluaran'
 *   form.atur('jumlah', '25.000');
 *   form.atur('deskripsi', 'Makan siang di warteg');
 *   const hasil = form.kirim(daftar);
 *   hasil.berhasil; // true
 *   hasil.transaksi.jumlah; // 25000
 */
export function buatFormTransaksi(opsi = {}) {
  const kategori = opsi.kategori ?? KATEGORI_DEFAULT;
  let nilai = nilaiAwalForm(opsi);
  let mode = MODE_TAMBAH;
  let idEdit = null;
  let sudahKirim = false;
  const tersentuh = new Set();

  function galatTerlihat() {
    const semua = validasiForm(nilai, { kategori }).errors;
    return sudahKirim
      ? semua
      : semua.filter((e) => tersentuh.has(e.field));
  }

  function kosongkanSetelahSimpan() {
    // Tipe dan tanggal dipertahankan: mencatat beberapa
    // transaksi sejenis di hari yang sama jadi lebih cepat.
    nilai = {
      ...nilaiAwalForm(opsi),
      tipe: nilai.tipe,
      tanggal: nilai.tanggal,
    };
    mode = MODE_TAMBAH;
    idEdit = null;
    sudahKirim = false;
    tersentuh.clear();
  }

  return {
    /** Salinan nilai form saat ini. */
    nilai() {
      return { ...nilai };
    },

    /** Mode saat ini: 'tambah' atau 'edit'. */
    mode() {
      return mode;
    },

    /** Id transaksi yang sedang diedit, atau null. */
    idEdit() {
      return idEdit;
    },

    /** Galat yang sedang ditampilkan (sesuai field tersentuh). */
    errors() {
      return galatTerlihat();
    },

    /**
     * Ubah satu field. Mengganti kategori menyesuaikan tipe;
     * mengganti tipe mengosongkan kategori yang tidak cocok.
     */
    atur(field, value) {
      if (!DAFTAR_FIELD.includes(field)) {
        throw new TypeError(`atur: field tidak dikenal: ${field}`);
      }
      tersentuh.add(field);
      if (field === 'kategori_id') {
        nilai = sesuaikanTipeDenganKategori(
          { ...nilai, kategori_id: String(value ?? '') },
          kategori,
        );
      } else if (field === 'tipe') {
        nilai = { ...nilai, tipe: value };
        const terpilih = kategori.find(
          (k) => k.id === Number(nilai.kategori_id),
        );
        if (terpilih && terpilih.tipe !== value) {
          nilai = { ...nilai, kategori_id: '' };
        }
      } else {
        nilai = { ...nilai, [field]: value };
      }
      return galatTerlihat();
    },

    /** Tandai field sudah disentuh (mis. saat blur). */
    tandaiTersentuh(field) {
      if (!DAFTAR_FIELD.includes(field)) {
        throw new TypeError(`tandaiTersentuh: field tidak dikenal: ${field}`);
      }
      tersentuh.add(field);
      return galatTerlihat();
    },

    /** Validasi menyeluruh tanpa menyimpan. */
    validasi() {
      return validasiForm(nilai, { kategori });
    },

    /** Muat transaksi yang ada ke form untuk diedit (Day 10). */
    muatUntukEdit(transaksi) {
      const data = siapkanDataEdit(transaksi);
      nilai = {
        ...data,
        kategori_id: String(data.kategori_id),
        jumlah: formatJumlahUntukInput(data.jumlah),
      };
      mode = MODE_EDIT;
      idEdit = transaksi.id;
      sudahKirim = false;
      tersentuh.clear();
      return { ...nilai };
    },

    /** Kembali ke mode tambah dengan nilai awal segar. */
    mulaiTambah() {
      nilai = nilaiAwalForm(opsi);
      mode = MODE_TAMBAH;
      idEdit = null;
      sudahKirim = false;
      tersentuh.clear();
      return { ...nilai };
    },

    /**
     * Simpan ke daftar transaksi (pola immutable Day 8-11).
     * @returns {{berhasil: boolean, daftar: Array<object>,
     *   transaksi: object|null, berubah?: boolean,
     *   errors: Array<object>}} daftar lama dikembalikan apa
     *   adanya bila tidak valid.
     */
    kirim(daftar) {
      sudahKirim = true;
      const hasilValidasi = validasiForm(nilai, { kategori });
      if (!hasilValidasi.valid) {
        return {
          berhasil: false,
          daftar,
          transaksi: null,
          errors: hasilValidasi.errors,
        };
      }
      const hasil =
        mode === MODE_EDIT
          ? editTransaksi(daftar, idEdit, hasilValidasi.data, { kategori })
          : tambahTransaksi(daftar, hasilValidasi.data, { kategori });
      kosongkanSetelahSimpan();
      return {
        berhasil: true,
        daftar: hasil.daftar,
        transaksi: hasil.transaksi,
        berubah: hasil.berubah,
        errors: [],
      };
    },

    /**
     * Simpan ke store Day 8-11 (buatStore()). Galat validasi
     * dari store diterjemahkan kembali menjadi daftar galat
     * form; galat lain (mis. transaksi tidak ditemukan)
     * diteruskan apa adanya.
     * @returns {{berhasil: boolean, transaksi: object|null,
     *   errors: Array<object>}}
     */
    kirimKeStore(store) {
      sudahKirim = true;
      const hasilValidasi = validasiForm(nilai, { kategori });
      if (!hasilValidasi.valid) {
        return { berhasil: false, transaksi: null, errors: hasilValidasi.errors };
      }
      try {
        const transaksi =
          mode === MODE_EDIT
            ? store.edit(idEdit, hasilValidasi.data, { kategori })
            : store.tambah(hasilValidasi.data, { kategori });
        kosongkanSetelahSimpan();
        return { berhasil: true, transaksi, errors: [] };
      } catch (e) {
        if (e instanceof ErrorValidasiTransaksi) {
          return { berhasil: false, transaksi: null, errors: e.errors };
        }
        throw e;
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Pemasangan ke DOM                                                    */
/* ------------------------------------------------------------------ */

/** Kontrol form untuk satu nama field (radio tipe bisa banyak). */
function kontrolField(form, field) {
  return [...form.querySelectorAll(`[name="${field}"]`)];
}

/**
 * Baca nilai form dari DOM menjadi objek nilai form (teks).
 *
 * @param {HTMLFormElement} form elemen form hasil render.
 * @returns {object} nilai form saat ini.
 */
export function bacaNilaiDariForm(form) {
  const radioTipe = kontrolField(form, 'tipe').find((el) => el.checked);
  const ambil = (field) => kontrolField(form, field)[0]?.value ?? '';
  return {
    tipe: radioTipe?.value ?? ambil('tipe'),
    kategori_id: ambil('kategori_id'),
    jumlah: ambil('jumlah'),
    tanggal: ambil('tanggal'),
    deskripsi: ambil('deskripsi'),
    catatan: ambil('catatan'),
  };
}

/**
 * Perbarui isi dropdown kategori mengikuti tipe terpilih.
 *
 * @param {HTMLFormElement} form
 * @param {string} tipe tipe terpilih.
 * @param {number|string} [terpilih] kategori_id terpilih.
 * @param {object} [opsi] `opsi.kategori` daftar kategori berlaku.
 */
export function perbaruiOpsiKategoriForm(form, tipe, terpilih, opsi = {}) {
  const select = kontrolField(form, 'kategori_id')[0];
  if (select) {
    select.innerHTML = renderOpsiKategoriForm({
      tipe,
      terpilih,
      kategori: opsi.kategori,
    });
  }
}

/**
 * Tulis nilai ke kontrol form (kebalikan bacaNilaiDariForm),
 * termasuk memperbarui dropdown kategori mengikuti tipe.
 *
 * @param {HTMLFormElement} form
 * @param {object} nilai nilai form yang ditulis.
 * @param {object} [opsi] `opsi.kategori` daftar kategori berlaku.
 */
export function tulisNilaiKeForm(form, nilai, opsi = {}) {
  const nilaiEfektif = sesuaikanTipeDenganKategori(
    nilai,
    opsi.kategori ?? KATEGORI_DEFAULT,
  );
  for (const radio of kontrolField(form, 'tipe')) {
    radio.checked = radio.value === nilaiEfektif.tipe;
  }
  perbaruiOpsiKategoriForm(
    form,
    nilaiEfektif.tipe,
    nilaiEfektif.kategori_id,
    opsi,
  );
  for (const field of ['kategori_id', 'jumlah', 'tanggal', 'deskripsi', 'catatan']) {
    const kontrol = kontrolField(form, field)[0];
    if (kontrol) {
      kontrol.value = nilaiEfektif[field] ?? '';
    }
  }
}

/**
 * Tampilkan galat di samping field masing-masing dan ringkasannya
 * di wilayah aria-live. Field tanpa galat dibersihkan.
 *
 * @param {HTMLFormElement} form
 * @param {Array<{field: string, pesan: string}>} errors
 * @param {object} [opsi]
 * @param {boolean} [opsi.fokus=true] pindahkan fokus ke field
 *   bermasalah pertama (hanya bila ada galat).
 */
export function tampilkanErrorForm(form, errors, opsi = {}) {
  const perField = pesanErrorPerField(errors);
  for (const field of DAFTAR_FIELD) {
    const pesan = perField[field] ?? '';
    const elemenPesan = form.querySelector(`[data-error-untuk="${field}"]`);
    if (elemenPesan) {
      elemenPesan.textContent = pesan;
      elemenPesan.hidden = pesan === '';
    }
    for (const kontrol of kontrolField(form, field)) {
      if (pesan) {
        kontrol.setAttribute('aria-invalid', 'true');
      } else {
        kontrol.removeAttribute('aria-invalid');
      }
    }
    const pembungkus = elemenPesan?.closest('.form-transaksi__field');
    pembungkus?.classList.toggle('form-transaksi__field--error', Boolean(pesan));
  }

  const ringkasan = form.querySelector('[data-ringkasan-error]');
  if (ringkasan) {
    const teks = ringkasanErrorForm(errors);
    ringkasan.textContent = teks;
    ringkasan.hidden = teks === '';
  }

  if (opsi.fokus !== false && errors.length > 0) {
    kontrolField(form, errors[0].field)[0]?.focus();
  }
}

/**
 * Pasang form ke DOM: tangani kirim, ganti tipe/kategori,
 * format jumlah saat blur, dan tombol batal edit. Penyimpanan
 * memakai store Day 8-11 bila `opsi.store` diberikan; selain
 * itu daftar internal yang dimulai dari `opsi.daftarAwal`.
 *
 * @param {HTMLFormElement} form elemen form hasil
 *   renderFormTransaksi() yang sudah ada di halaman.
 * @param {object} [opsi]
 * @param {object} [opsi.store] store dari buatStore().
 * @param {Array<object>} [opsi.daftarAwal=[]] daftar awal bila
 *   tanpa store.
 * @param {Array<object>} [opsi.kategori] daftar kategori berlaku.
 * @param {object} [opsi.transaksiEdit] transaksi yang langsung
 *   dimuat untuk diedit.
 * @param {Function} [opsi.onSimpan] dipanggil dengan
 *   (transaksi, hasil) setelah simpan berhasil — tempat
 *   menggambar ulang daftar & kartu saldo.
 * @param {Function} [opsi.onBatal] dipanggil saat batal edit.
 * @returns {{controller: object, ambilDaftar: Function,
 *   lepas: Function}} `lepas()` melepas semua pendengar.
 */
export function pasangFormTransaksi(form, opsi = {}) {
  const controller = buatFormTransaksi(opsi);
  let daftar = [...(opsi.daftarAwal ?? [])];

  if (opsi.transaksiEdit) {
    controller.muatUntukEdit(opsi.transaksiEdit);
  }
  tulisNilaiKeForm(form, controller.nilai(), opsi);
  tampilkanErrorForm(form, [], { fokus: false });

  function segarkanTampilan() {
    tulisNilaiKeForm(form, controller.nilai(), opsi);
    tampilkanErrorForm(form, controller.errors(), { fokus: false });
  }

  function tanganiKirim(event) {
    event.preventDefault();
    const nilaiDom = bacaNilaiDariForm(form);
    for (const field of DAFTAR_FIELD) {
      controller.atur(field, nilaiDom[field]);
    }
    const hasil = opsi.store
      ? controller.kirimKeStore(opsi.store)
      : controller.kirim(daftar);
    if (!hasil.berhasil) {
      tampilkanErrorForm(form, hasil.errors);
      return;
    }
    if (!opsi.store) {
      daftar = hasil.daftar;
    }
    segarkanTampilan();
    opsi.onSimpan?.(hasil.transaksi, hasil);
  }

  function tanganiUbah(event) {
    const field = event.target.name;
    if (!DAFTAR_FIELD.includes(field)) {
      return;
    }
    controller.atur(field, event.target.value);
    segarkanTampilan();
  }

  function tanganiKetik(event) {
    const field = event.target.name;
    if (!DAFTAR_FIELD.includes(field)) {
      return;
    }
    // Galat field yang sedang diketik ulang dibersihkan;
    // penilaian ulang menunggu blur atau kirim.
    const elemenPesan = form.querySelector(`[data-error-untuk="${field}"]`);
    if (elemenPesan && !elemenPesan.hidden) {
      elemenPesan.hidden = true;
      elemenPesan.textContent = '';
      event.target.removeAttribute('aria-invalid');
    }
  }

  function tanganiBlur(event) {
    const field = event.target.name;
    if (!DAFTAR_FIELD.includes(field)) {
      return;
    }
    controller.atur(field, event.target.value);
    controller.tandaiTersentuh(field);
    if (field === 'jumlah') {
      const terformat = formatJumlahUntukInput(event.target.value);
      if (terformat !== '') {
        event.target.value = terformat;
        controller.atur('jumlah', terformat);
      }
    }
    tampilkanErrorForm(form, controller.errors(), { fokus: false });
  }

  function tanganiKlik(event) {
    if (!event.target.closest('[data-batal]')) {
      return;
    }
    controller.mulaiTambah();
    segarkanTampilan();
    opsi.onBatal?.();
  }

  form.addEventListener('submit', tanganiKirim);
  form.addEventListener('change', tanganiUbah);
  form.addEventListener('input', tanganiKetik);
  form.addEventListener('focusout', tanganiBlur);
  form.addEventListener('click', tanganiKlik);

  return {
    controller,
    /** Daftar transaksi saat ini (mode tanpa store). */
    ambilDaftar() {
      return opsi.store ? opsi.store.semua() : [...daftar];
    },
    /** Lepas semua pendengar peristiwa dari form. */
    lepas() {
      form.removeEventListener('submit', tanganiKirim);
      form.removeEventListener('change', tanganiUbah);
      form.removeEventListener('input', tanganiKetik);
      form.removeEventListener('focusout', tanganiBlur);
      form.removeEventListener('click', tanganiKlik);
    },
  };
}

export default {
  DAFTAR_FIELD,
  LABEL_FIELD,
  LABEL_TIPE,
  MODE_TAMBAH,
  MODE_EDIT,
  nilaiAwalForm,
  kategoriUntukTipe,
  sesuaikanTipeDenganKategori,
  formatJumlahUntukInput,
  validasiJumlahForm,
  validasiField,
  pesanErrorPerField,
  ringkasanErrorForm,
  validasiForm,
  siapkanDataTransaksi,
  opsiKategoriForm,
  renderOpsiKategoriForm,
  renderFormTransaksi,
  buatFormTransaksi,
  bacaNilaiDariForm,
  perbaruiOpsiKategoriForm,
  tulisNilaiKeForm,
  tampilkanErrorForm,
  pasangFormTransaksi,
};
