/**
 * KasKu — Ringkasan Pemasukan vs Pengeluaran per Bulan
 * Day 35 (21 Desember 2026)
 *
 * Menampilkan perbandingan pemasukan dan pengeluaran untuk
 * setiap bulan yang punya transaksi, di halaman utama.
 * Hitungannya memakai hitungSaldoPerPeriode() dari saldo.js
 * (Day 25) — modul ini hanya membentuk model tampilan dan
 * HTML tabelnya, jadi angka per bulan selalu sama dengan
 * laporan bulanan backend dan tidak ada logika uang baru
 * yang bisa menyimpang.
 *
 * Setiap baris bulan berisi:
 *   - label bulan ("November 2026"),
 *   - total pemasukan dan total pengeluaran bulan itu,
 *   - saldo bulan itu (pemasukan − pengeluaran) beserta
 *     statusnya (Surplus/Defisit/Seimbang),
 *   - persentase pengeluaran terhadap pemasukan bulan itu
 *     (null bila tidak ada pemasukan, ditampilkan "—"),
 *   - jumlah transaksi bulan itu.
 *
 * Bulan ditampilkan dari yang terbaru. Ringkasan ini selalu
 * menghitung seluruh daftar transaksi, tidak mengikuti
 * filter kategori/rentang tanggal di daftar transaksi —
 * filter itu untuk menelusuri transaksi, sedangkan tabel
 * ini untuk membandingkan bulan apa adanya.
 *
 * Contoh pemakaian:
 *   import { renderRingkasanBulanan } from './ringkasan-bulanan.js';
 *
 *   wadah.innerHTML = renderRingkasanBulanan(daftar);
 *
 * ES module — dependensi: saldo.js (hitungSaldoPerPeriode,
 * format nominal/saldo, label status) dan transaksi.js
 * (escapeHtml untuk render yang aman).
 */

import {
  LABEL_STATUS_SALDO,
  formatNominalSaldo,
  formatSaldo,
  hitungSaldoPerPeriode,
} from './saldo.js';
import { escapeHtml } from './transaksi.js';

/**
 * Model tampilan ringkasan bulanan: satu entri per bulan,
 * terbaru dulu, angka mentah plus teks siap tampil.
 *
 * @param {Array<object>} daftar daftar transaksi.
 * @returns {Array<object>} entri {periode, label,
 *   total_pemasukan, total_pemasukan_teks, total_pengeluaran,
 *   total_pengeluaran_teks, saldo, saldo_teks, status,
 *   label_status, persentase_pengeluaran,
 *   persentase_pengeluaran_teks, jumlah_transaksi}.
 */
export function modelRingkasanBulanan(daftar) {
  return hitungSaldoPerPeriode(daftar, { urutan: 'terbaru' }).map(
    (entri) => {
      const persentase =
        entri.total_pemasukan === 0
          ? null
          : Math.round(
              (entri.total_pengeluaran / entri.total_pemasukan) * 1000,
            ) / 10;
      return {
        periode: entri.periode,
        label: entri.label,
        total_pemasukan: entri.total_pemasukan,
        total_pemasukan_teks: formatNominalSaldo(entri.total_pemasukan),
        total_pengeluaran: entri.total_pengeluaran,
        total_pengeluaran_teks: formatNominalSaldo(
          entri.total_pengeluaran,
        ),
        saldo: entri.saldo,
        saldo_teks: formatSaldo(entri.saldo),
        status: entri.status,
        label_status: LABEL_STATUS_SALDO[entri.status],
        persentase_pengeluaran: persentase,
        persentase_pengeluaran_teks:
          persentase === null
            ? '—'
            : `${persentase.toLocaleString('id-ID', {
                maximumFractionDigits: 1,
              })}%`,
        jumlah_transaksi: entri.jumlah_transaksi,
      };
    },
  );
}

/**
 * HTML tabel ringkasan bulanan. Daftar kosong menghasilkan
 * pesan kosong, bukan tabel tanpa baris.
 *
 * @param {Array<object>} daftar daftar transaksi.
 * @param {object} [opsi]
 * @param {string} [opsi.pesanKosong] pesan bila belum ada transaksi.
 * @returns {string} HTML siap dimasukkan ke wadah di halaman.
 */
export function renderRingkasanBulanan(daftar, opsi = {}) {
  const model = modelRingkasanBulanan(daftar);
  if (model.length === 0) {
    const pesan =
      opsi.pesanKosong ??
      'Belum ada transaksi, jadi ringkasan per bulan masih kosong.';
    return `<p class="ringkasan-bulanan--kosong">${escapeHtml(pesan)}</p>`;
  }

  const baris = model
    .map(
      (entri) =>
        `<tr>` +
        `<th scope="row">${escapeHtml(entri.label)}</th>` +
        `<td class="ringkasan-bulanan__pemasukan">${escapeHtml(entri.total_pemasukan_teks)}</td>` +
        `<td class="ringkasan-bulanan__pengeluaran">${escapeHtml(entri.total_pengeluaran_teks)}</td>` +
        `<td class="ringkasan-bulanan__saldo ringkasan-bulanan__saldo--${escapeHtml(entri.status)}">` +
        `${escapeHtml(entri.saldo_teks)} ` +
        `<span class="ringkasan-bulanan__status">(${escapeHtml(entri.label_status)})</span></td>` +
        `<td>${escapeHtml(entri.persentase_pengeluaran_teks)}</td>` +
        `<td>${escapeHtml(String(entri.jumlah_transaksi))}</td>` +
        `</tr>`,
    )
    .join('');

  return (
    `<div class="ringkasan-bulanan__gulir">` +
    `<table class="ringkasan-bulanan">` +
    `<caption>Pemasukan vs pengeluaran per bulan, terbaru dulu</caption>` +
    `<thead><tr>` +
    `<th scope="col">Bulan</th>` +
    `<th scope="col">Pemasukan</th>` +
    `<th scope="col">Pengeluaran</th>` +
    `<th scope="col">Saldo bulan</th>` +
    `<th scope="col">Pengeluaran dari pemasukan</th>` +
    `<th scope="col">Transaksi</th>` +
    `</tr></thead>` +
    `<tbody>${baris}</tbody>` +
    `</table></div>`
  );
}

export default {
  modelRingkasanBulanan,
  renderRingkasanBulanan,
};
