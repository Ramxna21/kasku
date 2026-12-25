/**
 * KasKu — Statistik Total per Kategori
 * Day 39 (25 Desember 2026)
 *
 * Komponen statistik sederhana di halaman utama: total uang
 * per kategori, dipisah pemasukan dan pengeluaran. Angka
 * mentahnya berasal dari hitungSaldoPerKategori() di
 * saldo.js (Day 14) — modul ini hanya membentuk model
 * tampilan dan HTML tabelnya, sama seperti pola
 * ringkasan-bulanan.js (Day 35). Grafik batang pengeluaran
 * (chart.js, Day 19) menjawab "kategori pengeluaran mana
 * yang paling besar" secara visual; tabel ini melengkapinya
 * dengan angka persis untuk kedua arah arus uang, jumlah
 * transaksi, porsi terhadap total tipenya, dan rata-rata
 * per transaksi.
 *
 * Statistik ini selalu menghitung seluruh daftar transaksi,
 * tidak mengikuti filter kategori/rentang tanggal/pencarian
 * di daftar transaksi — filter itu untuk menelusuri
 * transaksi, sedangkan statistik ini untuk melihat komposisi
 * kategori apa adanya. Kategori yang belum punya transaksi
 * tidak ditampilkan (mengikuti hitungSaldoPerKategori),
 * supaya tabel tidak dipenuhi baris Rp0.
 *
 * Contoh pemakaian:
 *   import { renderStatistikKategori } from './statistik-kategori.js';
 *
 *   wadah.innerHTML = renderStatistikKategori(daftar);
 *
 * ES module — dependensi: saldo.js (hitungSaldoPerKategori,
 * format nominal), chart.js (formatPersen), dan transaksi.js
 * (escapeHtml untuk render yang aman).
 */

import { formatPersen } from './chart.js';
import { formatNominalSaldo, hitungSaldoPerKategori } from './saldo.js';
import { escapeHtml } from './transaksi.js';

/** Label tampilan per tipe arus uang. */
export const LABEL_TIPE_STATISTIK = Object.freeze({
  pemasukan: 'Pemasukan',
  pengeluaran: 'Pengeluaran',
});

/**
 * Model tampilan statistik per kategori: dua kelompok
 * (pemasukan dulu, lalu pengeluaran), masing-masing terurut
 * total terbesar dulu — urutan yang sama dengan
 * hitungSaldoPerKategori(). Setiap entri berisi angka mentah
 * plus teks siap tampil, termasuk rata-rata per transaksi
 * (total dibagi jumlah transaksi, dibulatkan ke sen).
 *
 * @param {Array<object>} daftar daftar transaksi.
 * @param {object} [opsi]
 * @param {Array<object>} [opsi.kategori] daftar kategori
 *   pengganti, diteruskan ke hitungSaldoPerKategori().
 * @returns {Array<object>} kelompok {tipe, label, total,
 *   total_teks, jumlah_transaksi, entri: [{kategori_id, nama,
 *   ikon, total, total_teks, persentase, persentase_teks,
 *   jumlah_transaksi, rata_rata, rata_rata_teks}]}.
 *   Kelompok tanpa transaksi tetap dikembalikan dengan
 *   entri kosong, supaya pemanggil bisa membedakan "belum
 *   ada pemasukan" dari "belum ada pengeluaran".
 */
export function modelStatistikKategori(daftar, opsi = {}) {
  const perKategori = hitungSaldoPerKategori(daftar, {
    kategori: opsi.kategori,
  });

  return Object.keys(LABEL_TIPE_STATISTIK).map((tipe) => {
    const entri = perKategori
      .filter((item) => item.tipe === tipe)
      .map((item) => {
        const rataRata =
          Math.round((item.total / item.jumlah_transaksi) * 100) / 100;
        return {
          kategori_id: item.kategori_id,
          nama: item.nama,
          ikon: item.ikon,
          total: item.total,
          total_teks: formatNominalSaldo(item.total),
          persentase: item.persentase,
          persentase_teks: formatPersen(item.persentase),
          jumlah_transaksi: item.jumlah_transaksi,
          rata_rata: rataRata,
          rata_rata_teks: formatNominalSaldo(rataRata),
        };
      });
    const total =
      Math.round(
        entri.reduce((jumlah, item) => jumlah + item.total, 0) * 100,
      ) / 100;
    return {
      tipe,
      label: LABEL_TIPE_STATISTIK[tipe],
      total,
      total_teks: formatNominalSaldo(total),
      jumlah_transaksi: entri.reduce(
        (jumlah, item) => jumlah + item.jumlah_transaksi,
        0,
      ),
      entri,
    };
  });
}

/**
 * HTML satu kelompok statistik (satu tipe arus uang) sebagai
 * tabel. Kelompok kosong menghasilkan pesan kosong, bukan
 * tabel tanpa baris.
 */
function renderKelompokStatistik(kelompok) {
  const judul =
    `<h3 class="statistik-kategori__judul ` +
    `statistik-kategori__judul--${escapeHtml(kelompok.tipe)}">` +
    `${escapeHtml(kelompok.label)} per kategori</h3>`;

  if (kelompok.entri.length === 0) {
    return (
      `<div class="statistik-kategori__kelompok">` +
      judul +
      `<p class="statistik-kategori--kosong">Belum ada ` +
      `${escapeHtml(kelompok.label.toLowerCase())} yang tercatat.</p>` +
      `</div>`
    );
  }

  const baris = kelompok.entri
    .map((entri) => {
      const ikon = entri.ikon
        ? `<span class="statistik-kategori__ikon" aria-hidden="true">` +
          `${escapeHtml(entri.ikon)}</span> `
        : '';
      return (
        `<tr>` +
        `<th scope="row">${ikon}${escapeHtml(entri.nama)}</th>` +
        `<td class="statistik-kategori__total ` +
        `statistik-kategori__total--${escapeHtml(kelompok.tipe)}">` +
        `${escapeHtml(entri.total_teks)}</td>` +
        `<td>${escapeHtml(entri.persentase_teks)}</td>` +
        `<td>${escapeHtml(String(entri.jumlah_transaksi))}</td>` +
        `<td>${escapeHtml(entri.rata_rata_teks)}</td>` +
        `</tr>`
      );
    })
    .join('');

  return (
    `<div class="statistik-kategori__kelompok">` +
    judul +
    `<div class="statistik-kategori__gulir">` +
    `<table class="statistik-kategori">` +
    `<caption>Total ${escapeHtml(kelompok.label.toLowerCase())} ` +
    `${escapeHtml(kelompok.total_teks)} dari ` +
    `${escapeHtml(String(kelompok.jumlah_transaksi))} transaksi, ` +
    `terbesar dulu</caption>` +
    `<thead><tr>` +
    `<th scope="col">Kategori</th>` +
    `<th scope="col">Total</th>` +
    `<th scope="col">Porsi</th>` +
    `<th scope="col">Transaksi</th>` +
    `<th scope="col">Rata-rata</th>` +
    `</tr></thead>` +
    `<tbody>${baris}</tbody>` +
    `</table></div></div>`
  );
}

/**
 * HTML statistik total per kategori untuk kedua tipe arus
 * uang. Daftar kosong menghasilkan pesan kosong, bukan dua
 * tabel tanpa baris.
 *
 * @param {Array<object>} daftar daftar transaksi.
 * @param {object} [opsi] sama dengan modelStatistikKategori(),
 *   plus:
 * @param {string} [opsi.pesanKosong] pesan bila belum ada
 *   transaksi sama sekali.
 * @returns {string} HTML siap dimasukkan ke wadah di halaman.
 */
export function renderStatistikKategori(daftar, opsi = {}) {
  const kelompok = modelStatistikKategori(daftar, opsi);
  if (kelompok.every((item) => item.entri.length === 0)) {
    const pesan =
      opsi.pesanKosong ??
      'Belum ada transaksi, jadi statistik per kategori masih kosong.';
    return `<p class="statistik-kategori--kosong">${escapeHtml(pesan)}</p>`;
  }
  return kelompok.map(renderKelompokStatistik).join('');
}

export default {
  LABEL_TIPE_STATISTIK,
  modelStatistikKategori,
  renderStatistikKategori,
};
