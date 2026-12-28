/**
 * KasKu — Pemasangan UI Halaman Utama
 * Day 33 (19 Desember 2026) — filter kategori
 * Day 34 (20 Desember 2026) — filter rentang tanggal
 * Day 35 (21 Desember 2026) — ringkasan per bulan
 * Day 36 (22 Desember 2026) — tombol ekspor CSV
 * Day 37 (23 Desember 2026) — pencarian catatan/deskripsi
 * Day 39 (25 Desember 2026) — statistik total per kategori
 * Day 42 (28 Desember 2026) — rapikan struktur & kode mati:
 *   kartu ringkasan dipasang dari modelKartuSaldo()
 *
 * Logika filter per kategori sudah ada sejak Day 12
 * (assets/js/filter.js) dan filter yang sama juga diterima
 * backend lewat ?kategori_id= (Day 23); Day 33 memasangnya
 * di halaman utama. Day 34 menambah filter rentang tanggal
 * (assets/js/filter-tanggal.js) di sebelahnya: dua
 * <input type="date"> untuk tanggal mulai dan selesai,
 * plus tombol reset rentang. Day 37 menambah pencarian
 * kata kunci (assets/js/pencarian.js): satu
 * <input type="search"> yang dicocokkan ke deskripsi dan
 * catatan tiap transaksi, plus tombol reset pencarian.
 *
 * Ketiga filter digabung dengan logika DAN: transaksi harus
 * cocok kategorinya, berada di dalam rentang tanggalnya,
 * DAN cocok kata kuncinya. Batas tanggal yang kosong
 * berarti tanpa batas di sisi itu, jadi mengosongkan kedua
 * input sama dengan "semua tanggal"; kata kunci kosong
 * berarti tanpa pencarian. Rentang yang tidak sah (tanggal
 * mulai melewati tanggal selesai) tidak mengosongkan
 * daftar — pesannya diumumkan lewat elemen aria-live dan
 * daftar terakhir yang sah tetap tampil sampai rentangnya
 * diperbaiki. Hasil gabungan inilah yang diekspor CSV
 * (Day 36).
 *
 * Alur:
 *   getTransaksiContoh()          -> daftar awal (salinan seed)
 *   renderOpsiFilterKategori()    -> isi <select> + hitungan
 *   batasRentangDariDaftar()      -> min/max pemilih tanggal
 *   filterPerKategori()           -> saring sesuai kategori
 *   filterPerRentangTanggal()     -> saring sesuai rentang
 *   cariTransaksi()               -> saring sesuai kata kunci
 *   urutkanTransaksi()            -> terbaru dulu
 *   renderDaftarTransaksi()       -> HTML daftar per tanggal
 *
 * Pilihan "Semua kategori" memakai nilai 'semua' dari
 * filter.js, jadi nilai <select> bisa diteruskan apa adanya
 * ke filterPerKategori() tanpa konversi; nilai input tanggal
 * ('YYYY-MM-DD' atau '') juga diteruskan apa adanya ke
 * filterPerRentangTanggal(), dan nilai input pencarian apa
 * adanya ke cariTransaksi() (normalisasinya di pencarian.js).
 * Jumlah hasil diumumkan lewat elemen aria-live supaya
 * pembaca layar tahu daftar berubah.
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
import {
  cariTransaksi,
  labelPencarian,
  pencarianAktif,
} from './pencarian.js';
import { renderRingkasanBulanan } from './ringkasan-bulanan.js';
import { modelKartuSaldo } from './saldo.js';
import { renderStatistikKategori } from './statistik-kategori.js';
import { renderDaftarTransaksi, urutkanTransaksi } from './transaksi.js';

const selectKategori = document.getElementById('filter-kategori');
const inputTanggalMulai = document.getElementById('filter-tanggal-mulai');
const inputTanggalSelesai = document.getElementById(
  'filter-tanggal-selesai',
);
const tombolResetRentang = document.getElementById('reset-rentang-tanggal');
const inputPencarian = document.getElementById('pencarian-transaksi');
const tombolResetPencarian = document.getElementById('reset-pencarian');
const tombolEksporCsv = document.getElementById('ekspor-csv');
const wadahDaftar = document.getElementById('wadah-daftar-transaksi');
const statusFilter = document.getElementById('status-filter');
const wadahRingkasanBulanan = document.getElementById(
  'wadah-ringkasan-bulanan',
);
const wadahStatistikKategori = document.getElementById(
  'wadah-statistik-kategori',
);
const elTotalPemasukan = document.getElementById('total-pemasukan');
const elTotalPengeluaran = document.getElementById('total-pengeluaran');
const elSaldo = document.getElementById('saldo');

if (selectKategori && wadahDaftar) {
  const daftar = getTransaksiContoh();

  // Kartu ringkasan (Day 42): sebelumnya tiga nominal ini
  // placeholder "Rp0" yang tidak pernah diisi. Isinya dari
  // modelKartuSaldo() (saldo.js) atas seluruh daftar, sama
  // seperti ringkasan per bulan dan statistik di bawah —
  // tidak mengikuti filter daftar transaksi.
  const kartu = modelKartuSaldo(daftar);
  if (elTotalPemasukan) {
    elTotalPemasukan.textContent = kartu.pemasukan.teks;
  }
  if (elTotalPengeluaran) {
    elTotalPengeluaran.textContent = kartu.pengeluaran.teks;
  }
  if (elSaldo) {
    elSaldo.textContent = kartu.saldo.teks;
  }

  // Ringkasan per bulan (Day 35) menghitung seluruh daftar,
  // tidak mengikuti filter kategori/rentang tanggal di bawah.
  if (wadahRingkasanBulanan) {
    wadahRingkasanBulanan.innerHTML = renderRingkasanBulanan(daftar);
  }

  // Statistik per kategori (Day 39) juga menghitung seluruh
  // daftar, sama seperti ringkasan per bulan di atas.
  if (wadahStatistikKategori) {
    wadahStatistikKategori.innerHTML = renderStatistikKategori(daftar);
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

    const kataKunci = inputPencarian ? inputPencarian.value : '';
    const hasil = urutkanTransaksi(
      cariTransaksi(
        filterPerRentangTanggal(
          filterPerKategori(daftar, selectKategori.value),
          rentang,
        ),
        kataKunci,
      ),
    );
    hasilTerakhir = hasil;
    if (tombolEksporCsv) {
      tombolEksporCsv.disabled = hasil.length === 0;
    }
    const labelRentang = labelRentangTanggal(rentang);
    const rentangAktif = rentangTanggalAktif(rentang);
    const cariAktif = pencarianAktif(kataKunci);
    const labelCari = labelPencarian(kataKunci);

    wadahDaftar.innerHTML = renderDaftarTransaksi(hasil, {
      pesanKosong:
        `Belum ada transaksi pada kategori ${labelKategori}` +
        `${rentangAktif ? ` dalam rentang ${labelRentang}` : ''}` +
        `${cariAktif ? ` dengan ${labelCari}` : ''}.`,
    });

    if (statusFilter) {
      statusFilter.textContent =
        `Menampilkan ${hasil.length} dari ${daftar.length} ` +
        `transaksi (${labelKategori}` +
        `${rentangAktif ? ` · ${labelRentang}` : ''}` +
        `${cariAktif ? ` · ${labelCari}` : ''}).`;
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
  if (inputPencarian) {
    // 'input' (bukan 'change') supaya daftar menyaring
    // selagi pengguna mengetik, tanpa menunggu Enter/blur.
    inputPencarian.addEventListener('input', tampilkan);
  }
  if (tombolResetPencarian) {
    tombolResetPencarian.addEventListener('click', () => {
      if (inputPencarian) {
        inputPencarian.value = '';
        inputPencarian.focus();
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
