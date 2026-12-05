/**
 * KasKu — Grafik Batang Pengeluaran per Kategori
 * Day 19 (5 Desember 2026)
 *
 * Grafik batang mendatar yang menunjukkan pengeluaran terbesar
 * berasal dari kategori apa. File ini TIDAK menghitung ulang
 * total per kategori: angkanya berasal dari
 * `hitungSaldoPerKategori()` di assets/js/saldo.js (Day 14),
 * yang memang disiapkan sebagai bahan grafik hari ini. Yang
 * ditambahkan di sini adalah lapisan grafiknya:
 *
 * - Model batang siap tampil (`modelGrafikPengeluaran()`):
 *   hanya kategori pengeluaran, terurut terbesar dulu, lengkap
 *   dengan lebar batang relatif terhadap kategori terbesar,
 *   persentase terhadap total pengeluaran, dan teks Rupiah
 *   lengkap maupun singkat (format.js, Day 4).
 * - Pembatasan jumlah batang (`opsi.maksKategori`): kategori
 *   di luar batas digabung menjadi satu batang "Kategori
 *   lain", supaya grafik tetap terbaca saat kategori
 *   pengeluaran bertambah banyak.
 * - Render HTML/CSS (`renderGrafikBatang()`): batang berupa
 *   div dengan lebar persen dan warna kategori (data.js,
 *   Day 5). Teks nilai tetap tertulis di samping batang,
 *   jadi informasi tidak bergantung pada warna atau lebar
 *   saja — pembaca layar membaca daftar yang sama.
 * - Render canvas (`gambarGrafikCanvas()`): batang yang sama
 *   digambar ke <canvas> 2D, dengan skala sumbu Rupiah
 *   singkat dan penyesuaian devicePixelRatio supaya tetap
 *   tajam di layar retina.
 * - Pemasangan ke DOM (`pasangGrafikPengeluaran()`).
 *
 * Aturan yang diikuti:
 * - Hanya transaksi bertipe 'pengeluaran' yang masuk grafik;
 *   pemasukan tidak ikut, seberapa pun besarnya.
 * - Transaksi tidak sah diteruskan sebagai galat dari
 *   saldo.js (ErrorSaldoTidakValid), bukan dilewati diam-diam
 *   — grafik yang salah tanpa ketahuan lebih berbahaya
 *   daripada galat yang terlihat.
 * - Warna batang hanya diterima bila berbentuk hex
 *   (#rgb / #rrggbb); warna lain diganti warna cadangan.
 *   Ini mencegah nilai warna dari data menyusup menjadi CSS
 *   lain lewat atribut style.
 * - Menggambar tidak pernah mengubah daftar asal; model
 *   dibangun dari hasil hitungSaldoPerKategori() yang sudah
 *   berupa salinan baru.
 *
 * Batasan hari ini: kelas CSS `grafik-pengeluaran__*`
 * disiapkan di render, tetapi gaya visual rinci dan
 * penyesuaian layar HP menyusul di Day 20 (responsive) dan
 * Day 21 (dark mode). Lebar dan warna batang ditulis inline
 * supaya grafik sudah berfungsi sebelum gaya itu datang.
 *
 * ES module — dependensi: saldo.js (total per kategori),
 * format.js (format Rupiah), transaksi.js (konstanta tipe &
 * escapeHtml).
 *
 * Contoh pemakaian:
 *   import { pasangGrafikPengeluaran } from './chart.js';
 *
 *   const model = pasangGrafikPengeluaran(
 *     document.getElementById('grafik-pengeluaran'),
 *     daftar,
 *   );
 *   // model.batang[0] -> kategori pengeluaran terbesar
 */

/* ------------------------------------------------------------------ */
/* Dependensi                                                           */
/* ------------------------------------------------------------------ */

import { hitungSaldoPerKategori, formatNominalSaldo } from './saldo.js';
import { formatRupiahSingkat } from './format.js';
import { TIPE_PENGELUARAN, escapeHtml } from './transaksi.js';

/* ------------------------------------------------------------------ */
/* Konstanta                                                            */
/* ------------------------------------------------------------------ */

/**
 * Warna cadangan batang bila kategori tidak punya warna hex
 * yang sah. Dipakai bergiliran mengikuti urutan batang.
 */
export const WARNA_BATANG_CADANGAN = [
  '#0f766e',
  '#f59e0b',
  '#0ea5e9',
  '#8b5cf6',
  '#ef4444',
  '#f97316',
  '#10b981',
  '#6366f1',
];

/** Nama batang gabungan untuk kategori di luar batas tampilan. */
export const LABEL_KATEGORI_LAIN = 'Kategori lain';

/** Pola warna hex yang diterima sebagai warna batang. */
const POLA_WARNA_HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Jumlah tanda sumbu bawaan pada grafik canvas (0%–100%). */
export const JUMLAH_TANDA_SUMBU_BAWAAN = 4;

/* ------------------------------------------------------------------ */
/* Pembantu internal                                                    */
/* ------------------------------------------------------------------ */

/** Bulatkan ke 2 desimal, samakan dengan saldo.js. */
function bulatkanDuaDesimal(nilai) {
  return Math.round(nilai * 100) / 100;
}

/**
 * Warna batang yang aman dipakai di CSS/canvas: warna kategori
 * bila hex sah, selain itu warna cadangan sesuai urutan batang.
 */
function warnaBatang(warna, indeks) {
  if (typeof warna === 'string' && POLA_WARNA_HEX.test(warna.trim())) {
    return warna.trim().toLowerCase();
  }
  return WARNA_BATANG_CADANGAN[indeks % WARNA_BATANG_CADANGAN.length];
}

/**
 * Periksa opsi maksKategori: null/undefined berarti semua
 * kategori ditampilkan; selain itu harus bilangan bulat >= 1.
 */
function normalisasiMaksKategori(maksKategori) {
  if (maksKategori === undefined || maksKategori === null) {
    return null;
  }
  if (!Number.isInteger(maksKategori) || maksKategori < 1) {
    throw new RangeError(
      'modelGrafikPengeluaran: maksKategori harus bilangan bulat >= 1.',
    );
  }
  return maksKategori;
}

/* ------------------------------------------------------------------ */
/* Format & skala                                                       */
/* ------------------------------------------------------------------ */

/**
 * Format persentase berbahasa Indonesia, mis. 20.45 -> "20,45%".
 * Nol desimal ditampilkan tanpa koma ("100%").
 *
 * @param {number} persentase - nilai 0–100.
 * @returns {string}
 */
export function formatPersen(persentase) {
  if (typeof persentase !== 'number' || !Number.isFinite(persentase)) {
    throw new TypeError('formatPersen: persentase harus berupa angka.');
  }
  if (persentase < 0 || persentase > 100) {
    throw new RangeError('formatPersen: persentase harus antara 0 dan 100.');
  }
  const nilai = bulatkanDuaDesimal(persentase);
  const teks = nilai.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `${teks}%`;
}

/**
 * Tanda skala sumbu dari 0 sampai nilai terbesar, dibagi rata
 * menjadi `jumlahTanda` ruas. Dipakai grafik canvas untuk
 * menulis nilai Rupiah singkat di bawah sumbu.
 *
 * @param {number} maks - total kategori terbesar (>= 0).
 * @param {number} [jumlahTanda=4] - banyak ruas sumbu.
 * @returns {Array<{nilai: number, teks: string, posisi_persen: number}>}
 *
 * @example
 *   buatSkalaGrafik(149000);
 *   // [{ nilai: 0, teks: 'Rp0', posisi_persen: 0 }, ...,
 *   //  { nilai: 149000, teks: 'Rp149 rb', posisi_persen: 100 }]
 */
export function buatSkalaGrafik(maks, jumlahTanda = JUMLAH_TANDA_SUMBU_BAWAAN) {
  if (typeof maks !== 'number' || !Number.isFinite(maks) || maks < 0) {
    throw new TypeError('buatSkalaGrafik: maks harus berupa angka >= 0.');
  }
  if (!Number.isInteger(jumlahTanda) || jumlahTanda < 1) {
    throw new RangeError(
      'buatSkalaGrafik: jumlahTanda harus bilangan bulat >= 1.',
    );
  }
  const skala = [];
  for (let i = 0; i <= jumlahTanda; i += 1) {
    const nilai = bulatkanDuaDesimal((maks * i) / jumlahTanda);
    skala.push({
      nilai,
      teks: formatRupiahSingkat(nilai),
      posisi_persen: bulatkanDuaDesimal((i / jumlahTanda) * 100),
    });
  }
  return skala;
}

/* ------------------------------------------------------------------ */
/* Model grafik                                                         */
/* ------------------------------------------------------------------ */

/**
 * Gabungkan batang-batang terkecil menjadi satu batang
 * "Kategori lain" bila jumlah batang melebihi batas. Batang
 * gabungan diletakkan terakhir; lebarnya dihitung ulang
 * terhadap batang terbesar oleh pemanggil.
 */
function gabungKategoriLain(batang, maksKategori) {
  if (maksKategori === null || batang.length <= maksKategori) {
    return batang;
  }
  const tampil = batang.slice(0, maksKategori);
  const sisa = batang.slice(maksKategori);
  const totalLain = bulatkanDuaDesimal(
    sisa.reduce((jumlah, b) => jumlah + b.total, 0),
  );
  const persenLain = bulatkanDuaDesimal(
    sisa.reduce((jumlah, b) => jumlah + b.persentase, 0),
  );
  const transaksiLain = sisa.reduce(
    (jumlah, b) => jumlah + b.jumlah_transaksi,
    0,
  );
  tampil.push({
    kategori_id: null,
    nama: LABEL_KATEGORI_LAIN,
    ikon: null,
    warna: null,
    total: totalLain,
    persentase: Math.min(persenLain, 100),
    jumlah_transaksi: transaksiLain,
    gabungan: true,
    jumlah_kategori: sisa.length,
  });
  return tampil;
}

/**
 * Model grafik batang pengeluaran per kategori, siap dirender
 * sebagai HTML/CSS maupun canvas.
 *
 * Setiap batang berisi: kategori_id, nama, ikon, warna
 * (hex aman), total, total_teks ("Rp149.000"),
 * total_teks_singkat ("Rp149 rb"), persentase terhadap total
 * pengeluaran, persentase_teks ("23,9%"), lebar_persen
 * (relatif terhadap batang terbesar, 0–100), dan
 * jumlah_transaksi. Batang terurut total terbesar dulu —
 * urutan yang sama dengan hitungSaldoPerKategori().
 *
 * @param {Array<object>} daftar - daftar transaksi.
 * @param {object} [opsi]
 * @param {number|null} [opsi.maksKategori=null] - batas jumlah
 *   batang; sisanya digabung menjadi "Kategori lain".
 * @param {Array<object>} [opsi.kategori] - daftar kategori
 *   pengganti, diteruskan ke hitungSaldoPerKategori().
 * @returns {object} model dengan total_pengeluaran, maks,
 *   kosong, jumlah_kategori, batang, dan skala.
 *
 * @example
 *   const model = modelGrafikPengeluaran(TRANSAKSI_CONTOH);
 *   model.total_pengeluaran; // 623500
 *   model.batang[0].nama; // 'Belanja'
 *   model.batang[0].lebar_persen; // 100
 */
export function modelGrafikPengeluaran(daftar, opsi = {}) {
  const maksKategori = normalisasiMaksKategori(opsi.maksKategori);

  // Galat transaksi tidak sah diteruskan apa adanya dari
  // saldo.js — grafik tidak menelan data yang rusak.
  const perKategori = hitungSaldoPerKategori(daftar, {
    kategori: opsi.kategori,
  }).filter((entri) => entri.tipe === TIPE_PENGELUARAN);

  const totalPengeluaran = bulatkanDuaDesimal(
    perKategori.reduce((jumlah, entri) => jumlah + entri.total, 0),
  );

  const batangMentah = gabungKategoriLain(
    perKategori.map((entri) => ({
      kategori_id: entri.kategori_id,
      nama: entri.nama,
      ikon: entri.ikon,
      warna: entri.warna,
      total: entri.total,
      persentase: entri.persentase,
      jumlah_transaksi: entri.jumlah_transaksi,
      gabungan: false,
    })),
    maksKategori,
  );

  const maks = batangMentah.reduce(
    (terbesar, b) => Math.max(terbesar, b.total),
    0,
  );

  const batang = batangMentah.map((b, indeks) => ({
    ...b,
    warna: warnaBatang(b.warna, indeks),
    total_teks: formatNominalSaldo(b.total),
    total_teks_singkat: formatRupiahSingkat(b.total),
    persentase_teks: formatPersen(b.persentase),
    lebar_persen: maks === 0 ? 0 : bulatkanDuaDesimal((b.total / maks) * 100),
  }));

  return {
    total_pengeluaran: totalPengeluaran,
    total_teks: formatNominalSaldo(totalPengeluaran),
    total_teks_singkat: formatRupiahSingkat(totalPengeluaran),
    maks,
    kosong: batang.length === 0,
    jumlah_kategori: perKategori.length,
    batang,
    skala: buatSkalaGrafik(maks),
  };
}

/* ------------------------------------------------------------------ */
/* Render HTML/CSS                                                      */
/* ------------------------------------------------------------------ */

/**
 * Satu baris batang sebagai HTML. Batang visual ditandai
 * aria-hidden karena nilai yang sama sudah tertulis sebagai
 * teks di baris yang sama.
 */
function renderBarisBatang(batang) {
  const ikon = batang.ikon
    ? `<span class="grafik-pengeluaran__ikon" aria-hidden="true">${escapeHtml(batang.ikon)}</span> `
    : '';
  const keteranganGabungan = batang.gabungan
    ? ` <span class="grafik-pengeluaran__gabungan">(${batang.jumlah_kategori} kategori)</span>`
    : '';
  return (
    '<li class="grafik-pengeluaran__baris">' +
    `<span class="grafik-pengeluaran__label">${ikon}${escapeHtml(batang.nama)}${keteranganGabungan}</span>` +
    '<span class="grafik-pengeluaran__rel" aria-hidden="true">' +
    `<span class="grafik-pengeluaran__batang" style="width:${batang.lebar_persen}%;background-color:${batang.warna}"></span>` +
    '</span>' +
    `<span class="grafik-pengeluaran__nilai">${escapeHtml(batang.total_teks)} ` +
    `<span class="grafik-pengeluaran__persen">(${escapeHtml(batang.persentase_teks)})</span></span>` +
    '</li>'
  );
}

/**
 * Render grafik batang pengeluaran sebagai HTML string.
 * Hasilnya berupa <figure> berisi daftar batang; bila belum
 * ada pengeluaran, ditampilkan pesan kosong, bukan grafik
 * tanpa batang.
 *
 * @param {Array<object>} daftar - daftar transaksi.
 * @param {object} [opsi] - sama dengan modelGrafikPengeluaran().
 * @param {string} [opsi.judul='Pengeluaran per Kategori'] -
 *   judul grafik (figcaption).
 * @returns {string} HTML grafik.
 *
 * @example
 *   document.getElementById('grafik-pengeluaran').innerHTML =
 *     renderGrafikBatang(daftar);
 */
export function renderGrafikBatang(daftar, opsi = {}) {
  const judul = opsi.judul ?? 'Pengeluaran per Kategori';
  const model = modelGrafikPengeluaran(daftar, opsi);

  if (model.kosong) {
    return (
      '<figure class="grafik-pengeluaran grafik-pengeluaran--kosong">' +
      `<figcaption class="grafik-pengeluaran__judul">${escapeHtml(judul)}</figcaption>` +
      '<p class="grafik-pengeluaran__pesan-kosong">Belum ada pengeluaran ' +
      'yang tercatat. Grafik akan muncul setelah ada transaksi pengeluaran.</p>' +
      '</figure>'
    );
  }

  const baris = model.batang.map(renderBarisBatang).join('');
  return (
    '<figure class="grafik-pengeluaran">' +
    `<figcaption class="grafik-pengeluaran__judul">${escapeHtml(judul)} ` +
    `<span class="grafik-pengeluaran__total">Total ${escapeHtml(model.total_teks)}</span></figcaption>` +
    `<ul class="grafik-pengeluaran__daftar">${baris}</ul>` +
    '</figure>'
  );
}

/**
 * Pasang grafik batang ke elemen DOM: mengisi innerHTML
 * elemen dengan renderGrafikBatang() dan mengembalikan
 * modelnya, supaya pemanggil bisa memakai angka yang sama
 * (mis. untuk keterangan di bawah grafik) tanpa menghitung
 * ulang.
 *
 * @param {object} elemen - elemen DOM tujuan.
 * @param {Array<object>} daftar - daftar transaksi.
 * @param {object} [opsi] - sama dengan renderGrafikBatang().
 * @returns {object} model grafik yang dipasang.
 */
export function pasangGrafikPengeluaran(elemen, daftar, opsi = {}) {
  if (!elemen || typeof elemen !== 'object' || !('innerHTML' in elemen)) {
    throw new TypeError(
      'pasangGrafikPengeluaran: elemen harus berupa elemen DOM.',
    );
  }
  elemen.innerHTML = renderGrafikBatang(daftar, opsi);
  return modelGrafikPengeluaran(daftar, opsi);
}

/* ------------------------------------------------------------------ */
/* Render canvas                                                        */
/* ------------------------------------------------------------------ */

/**
 * Gambar grafik batang pengeluaran ke <canvas> 2D.
 *
 * Tata letak: label kategori di kiri, batang mendatar dengan
 * warna kategori, nilai singkat di ujung batang, dan tanda
 * skala Rupiah singkat di bawah sumbu. Ukuran canvas
 * mengikuti atribut width/height-nya dan diskalakan dengan
 * devicePixelRatio supaya garis dan teks tetap tajam.
 *
 * @param {object} canvas - elemen <canvas>.
 * @param {Array<object>} daftar - daftar transaksi.
 * @param {object} [opsi] - sama dengan modelGrafikPengeluaran().
 * @param {string} [opsi.warnaTeks='#1f2937'] - warna teks label.
 * @param {string} [opsi.warnaSumbu='#e5e7eb'] - warna garis sumbu.
 * @returns {object} model grafik yang digambar.
 */
export function gambarGrafikCanvas(canvas, daftar, opsi = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new TypeError('gambarGrafikCanvas: canvas harus berupa elemen <canvas>.');
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('gambarGrafikCanvas: konteks 2D canvas tidak tersedia.');
  }

  const model = modelGrafikPengeluaran(daftar, opsi);
  const lebarCss = canvas.width || 640;
  const tinggiCss = canvas.height || 320;
  const rasio = typeof window !== 'undefined' && window.devicePixelRatio
    ? window.devicePixelRatio
    : 1;
  canvas.width = Math.round(lebarCss * rasio);
  canvas.height = Math.round(tinggiCss * rasio);
  ctx.setTransform(rasio, 0, 0, rasio, 0, 0);
  ctx.clearRect(0, 0, lebarCss, tinggiCss);

  const warnaTeks = opsi.warnaTeks ?? '#1f2937';
  const warnaSumbu = opsi.warnaSumbu ?? '#e5e7eb';
  ctx.fillStyle = warnaTeks;
  ctx.font = '14px system-ui, sans-serif';

  if (model.kosong) {
    ctx.fillText('Belum ada pengeluaran yang tercatat.', 16, 32);
    return model;
  }

  const labelLebar = 150;
  const nilaiLebar = 90;
  const sumbuTinggi = 28;
  const areaLebar = Math.max(lebarCss - labelLebar - nilaiLebar, 40);
  const areaTinggi = Math.max(tinggiCss - sumbuTinggi, 40);
  const barisTinggi = areaTinggi / model.batang.length;
  const batangTinggi = Math.min(barisTinggi * 0.6, 28);

  model.batang.forEach((batang, indeks) => {
    const y = indeks * barisTinggi + (barisTinggi - batangTinggi) / 2;
    const lebarBatang = (batang.lebar_persen / 100) * areaLebar;

    ctx.fillStyle = warnaTeks;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(batang.nama, labelLebar - 8, y + batangTinggi / 2, labelLebar - 12);

    ctx.fillStyle = batang.warna;
    ctx.fillRect(labelLebar, y, Math.max(lebarBatang, 1), batangTinggi);

    ctx.fillStyle = warnaTeks;
    ctx.textAlign = 'left';
    ctx.fillText(
      batang.total_teks_singkat,
      labelLebar + lebarBatang + 8,
      y + batangTinggi / 2,
    );
  });

  // Sumbu & tanda skala di bawah area batang.
  const sumbuY = areaTinggi + 6;
  ctx.strokeStyle = warnaSumbu;
  ctx.beginPath();
  ctx.moveTo(labelLebar, sumbuY);
  ctx.lineTo(labelLebar + areaLebar, sumbuY);
  ctx.stroke();

  ctx.fillStyle = warnaTeks;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  model.skala.forEach((tanda) => {
    const x = labelLebar + (tanda.posisi_persen / 100) * areaLebar;
    ctx.beginPath();
    ctx.moveTo(x, sumbuY);
    ctx.lineTo(x, sumbuY + 4);
    ctx.stroke();
    ctx.fillText(tanda.teks, x, sumbuY + 6);
  });

  return model;
}

/* ------------------------------------------------------------------ */
/* Ekspor bawaan                                                        */
/* ------------------------------------------------------------------ */

export default {
  WARNA_BATANG_CADANGAN,
  LABEL_KATEGORI_LAIN,
  JUMLAH_TANDA_SUMBU_BAWAAN,
  formatPersen,
  buatSkalaGrafik,
  modelGrafikPengeluaran,
  renderGrafikBatang,
  pasangGrafikPengeluaran,
  gambarGrafikCanvas,
};
