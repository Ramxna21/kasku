/**
 * KasKu — Pemasangan UI Halaman Utama
 * Day 33 (19 Desember 2026) — filter kategori
 * Day 34 (20 Desember 2026) — filter rentang tanggal
 * Day 35 (21 Desember 2026) — ringkasan per bulan
 * Day 36 (22 Desember 2026) — tombol ekspor CSV
 *
 * Logika filter per kategori sudah ada sejak Day 12
 * (assets/js/filter.js) dan filter yang sama juga diterima
 * backend lewat ?kategori_id= (Day 23); Day 33 memasangnya
 * di halaman utama. Day 34 menambah filter rentang tanggal
 * (assets/js/filter-tanggal.js) di sebelahnya: dua
 * <input type="date"> untuk tanggal mulai dan selesai,
 * plus tombol reset rentang.
 *
 * Kedua filter digabung dengan logika DAN: transaksi harus
 * cocok kategorinya DAN berada di dalam rentang tanggalnya.
 * Batas tanggal yang kosong berarti tanpa batas di sisi
 * itu, jadi mengosongkan kedua input sama dengan
 * "semua tanggal". Rentang yang tidak sah (tanggal mulai
 * melewati tanggal selesai) tidak mengosongkan daftar —
 * pesannya diumumkan lewat elemen aria-live dan daftar
 * terakhir yang sah tetap tampil sampai rentangnya
 * diperbaiki.
 *
 * Alur:
 *   getTransaksiContoh()          -> daftar awal (salinan seed)
 *   renderOpsiFilterKategori()    -> isi <select> + hitungan
 *   batasRentangDariDaftar()      -> min/max pemilih tanggal
 *   filterPerKategori()           -> saring sesuai kategori
 *   filterPerRentangTanggal()     -> saring sesuai rentang
 *   urutkanTransaksi()            -> terbaru dulu
 *   renderDaftarTransaksi()       -> HTML daftar per tanggal
 *
 * Pilihan "Semua kategori" memakai nilai 'semua' dari
 * filter.js, jadi nilai <select> bisa diteruskan apa adanya
 * ke filterPerKategori() tanpa konversi; nilai input tanggal
 * ('YYYY-MM-DD' atau '') juga diteruskan apa adanya ke
 * filterPerRentangTanggal(). Jumlah hasil diumumkan lewat
 * elemen aria-live supaya pembaca layar tahu daftar berubah.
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
import {
  batasRentangDariDaftar,
  filterPerRentangTanggal,
  labelRentangTanggal,
  normalisasiRentangTanggal,
  rentangTanggalAktif,
} from './filter-tanggal.js';
import { unduhCsvTransaksi } from './export.js';
import { renderRingkasanBulanan } from './ringkasan-bulanan.js';
import { renderDaftarTransaksi, urutkanTransaksi } from './transaksi.js';

const selectKategori = document.getElementById('filter-kategori');
const inputTanggalMulai = document.getElementById('filter-tanggal-mulai');
const inputTanggalSelesai = document.getElementById(
  'filter-tanggal-selesai',
);
const tombolResetRentang = document.getElementById('reset-rentang-tanggal');
const tombolEksporCsv = document.getElementById('ekspor-csv');
const wadahDaftar = document.getElementById('wadah-daftar-transaksi');
const statusFilter = document.getElementById('status-filter');
const wadahRingkasanBulanan = document.getElementById(
  'wadah-ringkasan-bulanan',
);

if (selectKategori && wadahDaftar) {
  const daftar = getTransaksiContoh();

  // Ringkasan per bulan (Day 35) menghitung seluruh daftar,
  // tidak mengikuti filter kategori/rentang tanggal di bawah.
  if (wadahRingkasanBulanan) {
    wadahRingkasanBulanan.innerHTML = renderRingkasanBulanan(daftar);
  }

  selectKategori.innerHTML = renderOpsiFilterKategori(daftar);

  // Pemilih tanggal dibatasi ke hari yang benar-benar punya
  // transaksi, supaya rentang kosong tidak dipilih tanpa sadar.
  const batasDaftar = batasRentangDariDaftar(daftar);
  for (const input of [inputTanggalMulai, inputTanggalSelesai]) {
    if (input && batasDaftar.tanggal_mulai && batasDaftar.tanggal_selesai) {
      input.min = batasDaftar.tanggal_mulai;
      input.max = batasDaftar.tanggal_selesai;
    }
  }

  const rentangDariInput = () => ({
    tanggal_mulai: inputTanggalMulai ? inputTanggalMulai.value : '',
    tanggal_selesai: inputTanggalSelesai ? inputTanggalSelesai.value : '',
  });

  // Hasil filter terakhir yang sah; inilah yang diekspor.
  let hasilTerakhir = [];

  const tampilkan = () => {
    const labelKategori = labelFilterKategori(selectKategori.value);
    let rentang;
    try {
      rentang = normalisasiRentangTanggal(rentangDariInput());
    } catch (galat) {
      // Rentang tidak sah: umumkan pesannya, daftar terakhir
      // yang sah tetap tampil (tidak dikosongkan diam-diam).
      if (statusFilter) {
        statusFilter.textContent = galat.message;
      }
      return;
    }

    const hasil = urutkanTransaksi(
      filterPerRentangTanggal(
        filterPerKategori(daftar, selectKategori.value),
        rentang,
      ),
    );
    hasilTerakhir = hasil;
    if (tombolEksporCsv) {
      tombolEksporCsv.disabled = hasil.length === 0;
    }
    const labelRentang = labelRentangTanggal(rentang);
    const rentangAktif = rentangTanggalAktif(rentang);

    wadahDaftar.innerHTML = renderDaftarTransaksi(hasil, {
      pesanKosong: rentangAktif
        ? `Belum ada transaksi pada kategori ${labelKategori} ` +
          `dalam rentang ${labelRentang}.`
        : `Belum ada transaksi pada kategori ${labelKategori}.`,
    });

    if (statusFilter) {
      statusFilter.textContent =
        `Menampilkan ${hasil.length} dari ${daftar.length} ` +
        `transaksi (${labelKategori}` +
        `${rentangAktif ? ` · ${labelRentang}` : ''}).`;
    }
  };

  selectKategori.addEventListener('change', tampilkan);
  for (const input of [inputTanggalMulai, inputTanggalSelesai]) {
    if (input) {
      input.addEventListener('change', tampilkan);
    }
  }
  if (tombolResetRentang) {
    tombolResetRentang.addEventListener('click', () => {
      if (inputTanggalMulai) {
        inputTanggalMulai.value = '';
      }
      if (inputTanggalSelesai) {
        inputTanggalSelesai.value = '';
      }
      tampilkan();
    });
  }
  if (tombolEksporCsv) {
    tombolEksporCsv.addEventListener('click', () => {
      if (hasilTerakhir.length === 0) {
        return;
      }
      const namaFile = unduhCsvTransaksi(hasilTerakhir);
      if (statusFilter) {
        statusFilter.textContent =
          `Mengekspor ${hasilTerakhir.length} transaksi ke ${namaFile}.`;
      }
    });
  }
  tampilkan();
}
