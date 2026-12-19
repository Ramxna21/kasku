/**
 * KasKu — Pemasangan UI Halaman Utama
 * Day 33 (19 Desember 2026)
 *
 * Logika filter per kategori sudah ada sejak Day 12
 * (assets/js/filter.js) dan filter yang sama juga diterima
 * backend lewat ?kategori_id= (Day 23), tetapi halaman utama
 * belum memasangnya: index.html masih menampilkan teks
 * "Belum ada transaksi" dan daftar kosong. File ini menutup
 * celah itu — memuat transaksi contoh (data.js), mengisi
 * dropdown filter kategori, lalu menampilkan daftar yang
 * tersaring setiap kali pilihan berubah.
 *
 * Alur:
 *   getTransaksiContoh()          -> daftar awal (salinan seed)
 *   renderOpsiFilterKategori()    -> isi <select> + hitungan
 *   filterPerKategori()           -> saring sesuai pilihan
 *   urutkanTransaksi()            -> terbaru dulu
 *   renderDaftarTransaksi()       -> HTML daftar per tanggal
 *
 * Pilihan "Semua kategori" memakai nilai 'semua' dari
 * filter.js, jadi nilai <select> bisa diteruskan apa adanya
 * ke filterPerKategori() tanpa konversi. Jumlah hasil
 * diumumkan lewat elemen aria-live supaya pembaca layar
 * tahu daftar berubah, dan kategori tanpa transaksi
 * menampilkan pesan kosong yang menyebut kategorinya.
 *
 * Data masih transaksi contoh; penyimpanan tetap/API
 * menyusul — yang diganti nanti hanya sumber `daftar`.
 */

import { getTransaksiContoh } from './data.js';
import {
  filterPerKategori,
  labelFilterKategori,
  renderOpsiFilterKategori,
} from './filter.js';
import { renderDaftarTransaksi, urutkanTransaksi } from './transaksi.js';

const selectKategori = document.getElementById('filter-kategori');
const wadahDaftar = document.getElementById('wadah-daftar-transaksi');
const statusFilter = document.getElementById('status-filter');

if (selectKategori && wadahDaftar) {
  const daftar = getTransaksiContoh();

  selectKategori.innerHTML = renderOpsiFilterKategori(daftar);

  const tampilkan = () => {
    const hasil = urutkanTransaksi(
      filterPerKategori(daftar, selectKategori.value),
    );
    const label = labelFilterKategori(selectKategori.value);

    wadahDaftar.innerHTML = renderDaftarTransaksi(hasil, {
      pesanKosong: `Belum ada transaksi pada kategori ${label}.`,
    });

    if (statusFilter) {
      statusFilter.textContent =
        `Menampilkan ${hasil.length} dari ${daftar.length} ` +
        `transaksi (${label}).`;
    }
  };

  selectKategori.addEventListener('change', tampilkan);
  tampilkan();
}
