/**
 * KasKu — Perhitungan Saldo
 * Day 14 (30 November 2026)
 *
 * Menghitung total pemasukan, total pengeluaran, dan saldo dari
 * daftar transaksi (Day 8-11), termasuk ringkasan untuk kartu
 * saldo di dashboard (Day 16), rincian per kategori untuk grafik
 * (Day 19), rincian per bulan/tahun untuk laporan (Day 25), dan
 * saldo berjalan kronologis.
 *
 * Aturan yang diikuti (lihat docs/day-02-struktur-data.md):
 * - `jumlah` selalu positif; arah arus uang ditentukan `tipe`
 *   ('pemasukan' menambah saldo, 'pengeluaran' menguranginya).
 * - `jumlah` satu transaksi tidak melebihi DECIMAL(15,2)
 *   (MAKSIMAL_JUMLAH dari format.js) — sama seperti validasi
 *   Day 8. Total agregat boleh melebihi batas itu, jadi format
 *   saldo tidak memakai formatRupiah() yang menolak nilai di
 *   atas batas satu transaksi.
 * - Uang dibulatkan ke sen (2 desimal) di setiap hasil akhir,
 *   supaya penjumlahan pecahan biner tidak menyisakan sisa
 *   seperti 0,30000000000000004.
 * - Transaksi tidak sah (tipe tidak dikenal, jumlah bukan angka,
 *   nol/negatif, atau di atas batas) adalah galat
 *   (ErrorSaldoTidakValid), bukan dilewati diam-diam — saldo
 *   yang salah tanpa ketahuan lebih berbahaya daripada galat
 *   yang terlihat. Pola yang sama dipakai filter.js (Day 12-13)
 *   untuk id kategori tidak dikenal.
 * - Menghitung tidak pernah mengubah daftar asal (pola immutable
 *   yang sama dengan transaksi.js dan filter.js); pengurutan
 *   untuk saldo berjalan bekerja di atas salinan.
 *
 * Dipakai oleh: kartu ringkasan saldo (Day 16), grafik
 * pengeluaran per kategori (Day 19), dan ringkasan bulanan
 * (Day 25). Saldo mengikuti filter yang sedang aktif lewat
 * `hitungSaldoTersaring()`, yang memakai terapkanFilter()
 * (filter.js, Day 12-13) — jadi kartu saldo selalu cocok dengan
 * daftar transaksi yang sedang tampil.
 *
 * Contoh pemakaian:
 *   import { hitungRingkasanSaldo, modelKartuSaldo } from './saldo.js';
 *
 *   const ringkasan = hitungRingkasanSaldo(daftar);
 *   // { total_pemasukan: 4550000, total_pengeluaran: 623500,
 *   //   saldo: 3926500, status: 'surplus', ... }
 *
 *   const kartu = modelKartuSaldo(daftar);
 *   saldoEl.textContent = kartu.saldo.teks; // "Rp3.926.500"
 *
 * ES module — dependensi: format.js (format & tanggal),
 * transaksi.js (parseJumlah & konstanta tipe), data.js (daftar
 * kategori), dan filter.js (filter kategori/periode).
 */

import {
  MAKSIMAL_JUMLAH,
  formatRupiahSingkat,
  formatBulanTahun,
  parseTanggal,
} from './format.js';
import {
  TIPE_PEMASUKAN,
  TIPE_PENGELUARAN,
  parseJumlah,
} from './transaksi.js';
import { KATEGORI_DEFAULT } from './data.js';
import {
  terapkanFilter,
  normalisasiFilter,
  periodeTransaksi,
  labelFilterPeriode,
} from './filter.js';

/** Urutan hasil `hitungSaldoPerPeriode()` yang diizinkan. */
export const URUTAN_PERIODE_SALDO_VALID = ['terlama', 'terbaru'];

/** Label tampilan untuk setiap status saldo. */
export const LABEL_STATUS_SALDO = Object.freeze({
  surplus: 'Surplus',
  defisit: 'Defisit',
  seimbang: 'Seimbang',
});

/* ------------------------------------------------------------------ */
/* Galat & pembantu internal                                            */
/* ------------------------------------------------------------------ */

/**
 * Galat yang dilempar bila ada transaksi yang tidak bisa
 * dihitung saldonya — tipe tidak dikenal, jumlah tidak sah,
 * atau (untuk rincian per periode) tanggal tidak terbaca.
 * UI menangkapnya untuk menampilkan pesan, bukan angka saldo
 * yang diam-diam salah.
 */
export class ErrorSaldoTidakValid extends Error {
  /**
   * @param {string} pesan
   */
  constructor(pesan) {
    super(pesan);
    this.name = 'ErrorSaldoTidakValid';
  }
}

/** Pastikan daftar transaksi benar-benar array. */
function pastikanDaftar(daftar, namaFungsi) {
  if (!Array.isArray(daftar)) {
    throw new TypeError(`${namaFungsi}: daftar harus berupa array.`);
  }
}

/** Penanda transaksi untuk pesan galat: id bila ada, selain itu indeks. */
function labelTransaksi(transaksi, indeks) {
  if (transaksi && typeof transaksi === 'object' && transaksi.id !== undefined) {
    return `transaksi id ${transaksi.id}`;
  }
  return `transaksi indeks ${indeks}`;
}

/**
 * Bulatkan nominal ke sen (2 desimal) dan normalkan -0 menjadi 0.
 *
 * @param {number} nilai
 * @returns {number}
 */
export function bulatkanNominal(nilai) {
  if (typeof nilai !== 'number' || !Number.isFinite(nilai)) {
    throw new TypeError('bulatkanNominal: nilai harus berupa angka.');
  }
  const hasil = Math.round(nilai * 100) / 100;
  return hasil === 0 ? 0 : hasil;
}

/** Bulatkan persentase ke 2 desimal. */
function bulatkanPersen(nilai) {
  return Math.round(nilai * 100) / 100;
}

/**
 * Ambil tipe & jumlah satu transaksi yang sudah divalidasi.
 * Jumlah diterima sebagai angka maupun teks Rupiah (lewat
 * parseJumlah() dari transaksi.js), lalu diperiksa dengan
 * aturan yang sama seperti validasi Day 8: lebih dari 0 dan
 * tidak melebihi MAKSIMAL_JUMLAH.
 *
 * @returns {{tipe: string, jumlah: number}}
 */
function nilaiTransaksi(transaksi, indeks, namaFungsi) {
  if (!transaksi || typeof transaksi !== 'object') {
    throw new ErrorSaldoTidakValid(
      `${namaFungsi}: ${labelTransaksi(transaksi, indeks)} bukan objek transaksi.`,
    );
  }
  if (transaksi.tipe !== TIPE_PEMASUKAN && transaksi.tipe !== TIPE_PENGELUARAN) {
    throw new ErrorSaldoTidakValid(
      `${namaFungsi}: ${labelTransaksi(transaksi, indeks)} bertipe ` +
        `"${transaksi.tipe}", harus '${TIPE_PEMASUKAN}' atau '${TIPE_PENGELUARAN}'.`,
    );
  }
  const jumlah = parseJumlah(transaksi.jumlah);
  if (jumlah === null) {
    throw new ErrorSaldoTidakValid(
      `${namaFungsi}: jumlah ${labelTransaksi(transaksi, indeks)} bukan angka.`,
    );
  }
  if (jumlah <= 0) {
    throw new ErrorSaldoTidakValid(
      `${namaFungsi}: jumlah ${labelTransaksi(transaksi, indeks)} harus lebih dari 0.`,
    );
  }
  if (jumlah > MAKSIMAL_JUMLAH) {
    throw new ErrorSaldoTidakValid(
      `${namaFungsi}: jumlah ${labelTransaksi(transaksi, indeks)} ` +
        'melebihi batas Rp999.999.999.999,99.',
    );
  }
  return { tipe: transaksi.tipe, jumlah };
}

/* ------------------------------------------------------------------ */
/* Total pemasukan, pengeluaran, dan saldo                              */
/* ------------------------------------------------------------------ */

/**
 * Total seluruh transaksi bertipe tertentu.
 *
 * @param {Array<object>} daftar
 * @param {'pemasukan'|'pengeluaran'} tipe
 * @returns {number} total dalam Rupiah, dibulatkan ke sen.
 */
export function hitungTotalPerTipe(daftar, tipe) {
  pastikanDaftar(daftar, 'hitungTotalPerTipe');
  if (tipe !== TIPE_PEMASUKAN && tipe !== TIPE_PENGELUARAN) {
    throw new TypeError(
      `hitungTotalPerTipe: tipe harus '${TIPE_PEMASUKAN}' atau '${TIPE_PENGELUARAN}'.`,
    );
  }
  let total = 0;
  daftar.forEach((transaksi, indeks) => {
    const nilai = nilaiTransaksi(transaksi, indeks, 'hitungTotalPerTipe');
    if (nilai.tipe === tipe) {
      total += nilai.jumlah;
    }
  });
  return bulatkanNominal(total);
}

/**
 * Total pemasukan dari daftar transaksi.
 *
 * @param {Array<object>} daftar
 * @returns {number}
 *
 * @example
 *   hitungTotalPemasukan(TRANSAKSI_CONTOH); // 4550000
 */
export function hitungTotalPemasukan(daftar) {
  return hitungTotalPerTipe(daftar, TIPE_PEMASUKAN);
}

/**
 * Total pengeluaran dari daftar transaksi.
 *
 * @param {Array<object>} daftar
 * @returns {number}
 *
 * @example
 *   hitungTotalPengeluaran(TRANSAKSI_CONTOH); // 623500
 */
export function hitungTotalPengeluaran(daftar) {
  return hitungTotalPerTipe(daftar, TIPE_PENGELUARAN);
}

/**
 * Status saldo: 'surplus' bila positif, 'defisit' bila negatif,
 * 'seimbang' bila tepat nol.
 *
 * @param {number} saldo
 * @returns {'surplus'|'defisit'|'seimbang'}
 */
export function statusSaldo(saldo) {
  if (typeof saldo !== 'number' || !Number.isFinite(saldo)) {
    throw new TypeError('statusSaldo: saldo harus berupa angka.');
  }
  const nilai = bulatkanNominal(saldo);
  if (nilai > 0) return 'surplus';
  if (nilai < 0) return 'defisit';
  return 'seimbang';
}

/**
 * Saldo akhir: total pemasukan dikurangi total pengeluaran.
 * Bisa negatif bila pengeluaran melebihi pemasukan.
 *
 * @param {Array<object>} daftar
 * @returns {number}
 *
 * @example
 *   hitungSaldo(TRANSAKSI_CONTOH); // 3926500
 */
export function hitungSaldo(daftar) {
  pastikanDaftar(daftar, 'hitungSaldo');
  let saldo = 0;
  daftar.forEach((transaksi, indeks) => {
    const nilai = nilaiTransaksi(transaksi, indeks, 'hitungSaldo');
    saldo += nilai.tipe === TIPE_PEMASUKAN ? nilai.jumlah : -nilai.jumlah;
  });
  return bulatkanNominal(saldo);
}

/**
 * Ringkasan saldo lengkap untuk kartu dashboard (Day 16):
 * total kedua arah, saldo & statusnya, hitungan transaksi,
 * rata-rata per transaksi, porsi pengeluaran terhadap
 * pemasukan, dan transaksi terbesar di tiap arah.
 *
 * `persentase_pengeluaran` adalah pengeluaran sebagai persen
 * dari pemasukan (100 berarti impas); null bila belum ada
 * pemasukan, karena persennya tidak terdefinisi.
 *
 * @param {Array<object>} daftar
 * @returns {object}
 *
 * @example
 *   hitungRingkasanSaldo(TRANSAKSI_CONTOH).saldo; // 3926500
 */
export function hitungRingkasanSaldo(daftar) {
  pastikanDaftar(daftar, 'hitungRingkasanSaldo');

  let totalPemasukan = 0;
  let totalPengeluaran = 0;
  let jumlahPemasukan = 0;
  let jumlahPengeluaran = 0;
  let pemasukanTerbesar = null;
  let pengeluaranTerbesar = null;

  daftar.forEach((transaksi, indeks) => {
    const nilai = nilaiTransaksi(transaksi, indeks, 'hitungRingkasanSaldo');
    if (nilai.tipe === TIPE_PEMASUKAN) {
      totalPemasukan += nilai.jumlah;
      jumlahPemasukan += 1;
      if (pemasukanTerbesar === null || nilai.jumlah > pemasukanTerbesar.jumlah) {
        pemasukanTerbesar = { ...transaksi, jumlah: nilai.jumlah };
      }
    } else {
      totalPengeluaran += nilai.jumlah;
      jumlahPengeluaran += 1;
      if (pengeluaranTerbesar === null || nilai.jumlah > pengeluaranTerbesar.jumlah) {
        pengeluaranTerbesar = { ...transaksi, jumlah: nilai.jumlah };
      }
    }
  });

  totalPemasukan = bulatkanNominal(totalPemasukan);
  totalPengeluaran = bulatkanNominal(totalPengeluaran);
  const saldo = bulatkanNominal(totalPemasukan - totalPengeluaran);

  return {
    total_pemasukan: totalPemasukan,
    total_pengeluaran: totalPengeluaran,
    saldo,
    status: statusSaldo(saldo),
    jumlah_transaksi: daftar.length,
    jumlah_pemasukan: jumlahPemasukan,
    jumlah_pengeluaran: jumlahPengeluaran,
    rata_rata_pemasukan:
      jumlahPemasukan === 0 ? 0 : bulatkanNominal(totalPemasukan / jumlahPemasukan),
    rata_rata_pengeluaran:
      jumlahPengeluaran === 0
        ? 0
        : bulatkanNominal(totalPengeluaran / jumlahPengeluaran),
    persentase_pengeluaran:
      totalPemasukan === 0
        ? null
        : bulatkanPersen((totalPengeluaran / totalPemasukan) * 100),
    pemasukan_terbesar: pemasukanTerbesar,
    pengeluaran_terbesar: pengeluaranTerbesar,
  };
}

/**
 * Ringkasan saldo untuk daftar yang sudah disaring filter
 * kategori dan/atau bulan/tahun (filter.js, Day 12-13) —
 * supaya kartu saldo selalu cocok dengan daftar yang tampil.
 * Hasilnya ringkasan saldo biasa ditambah filter baku yang
 * dipakai, label periodenya, dan hitungan tampil/total.
 *
 * @param {Array<object>} daftar daftar sebelum disaring.
 * @param {object} [filter] lihat `normalisasiFilter()`.
 * @param {object} [opsi] diteruskan ke `terapkanFilter()`.
 * @returns {object}
 *
 * @example
 *   hitungSaldoTersaring(TRANSAKSI_CONTOH, { kategori_id: 6 }).total_pengeluaran;
 *   // 127500 (Makanan & Minuman saja)
 */
export function hitungSaldoTersaring(daftar, filter = {}, opsi = {}) {
  pastikanDaftar(daftar, 'hitungSaldoTersaring');
  const baku = normalisasiFilter(filter, opsi);
  const hasil = terapkanFilter(daftar, baku, opsi);
  return {
    ...hitungRingkasanSaldo(hasil),
    filter: baku,
    label_periode: labelFilterPeriode(baku.bulan, baku.tahun),
    jumlah_tampil: hasil.length,
    jumlah_total: daftar.length,
  };
}

/* ------------------------------------------------------------------ */
/* Rincian per kategori                                                 */
/* ------------------------------------------------------------------ */

/** Id kategori satu transaksi: `kategori_id`, atau id kategori tersemat. */
function kategoriIdTransaksi(transaksi, indeks) {
  const mentah = transaksi.kategori_id ?? transaksi.kategori?.id;
  const id = Number(mentah);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ErrorSaldoTidakValid(
      `hitungSaldoPerKategori: ${labelTransaksi(transaksi, indeks)} ` +
        'tidak punya kategori_id yang sah.',
    );
  }
  return id;
}

/** Cari kategori di daftar yang berlaku (opsi.kategori atau bawaan). */
function cariKategoriSaldo(id, transaksi, opsi) {
  if (
    transaksi.kategori &&
    Number(transaksi.kategori.id) === id &&
    typeof transaksi.kategori.nama === 'string'
  ) {
    return transaksi.kategori;
  }
  const daftarKategori = opsi.kategori ?? KATEGORI_DEFAULT;
  if (!Array.isArray(daftarKategori)) {
    throw new TypeError('hitungSaldoPerKategori: opsi.kategori harus berupa array.');
  }
  return daftarKategori.find((kategori) => kategori.id === id) || null;
}

/**
 * Total uang per kategori — bahan grafik batang pengeluaran
 * per kategori (Day 19). Hanya kategori yang benar-benar
 * muncul di daftar yang dikembalikan, terurut total terbesar
 * dulu (seri diurutkan nama). `persentase` adalah porsi
 * kategori terhadap total tipenya sendiri, mis. Makanan &
 * Minuman 20,45% dari seluruh pengeluaran.
 *
 * Kategori yang tidak dikenal di daftar bawaan tetap dihitung
 * dengan nama "Kategori #<id>", tetapi kategori yang tipenya
 * bertentangan dengan tipe transaksinya adalah galat (aturan
 * Day 2 no. 2, ditegakkan juga di validasi Day 8).
 *
 * @param {Array<object>} daftar
 * @param {object} [opsi]
 * @param {Array<object>} [opsi.kategori] daftar kategori pengganti.
 * @returns {Array<object>}
 */
export function hitungSaldoPerKategori(daftar, opsi = {}) {
  pastikanDaftar(daftar, 'hitungSaldoPerKategori');

  const perKategori = new Map();
  const totalPerTipe = { [TIPE_PEMASUKAN]: 0, [TIPE_PENGELUARAN]: 0 };

  daftar.forEach((transaksi, indeks) => {
    const nilai = nilaiTransaksi(transaksi, indeks, 'hitungSaldoPerKategori');
    const id = kategoriIdTransaksi(transaksi, indeks);
    const kategori = cariKategoriSaldo(id, transaksi, opsi);

    if (kategori && kategori.tipe !== nilai.tipe) {
      throw new ErrorSaldoTidakValid(
        `hitungSaldoPerKategori: ${labelTransaksi(transaksi, indeks)} bertipe ` +
          `'${nilai.tipe}' tetapi kategori '${kategori.nama}' bertipe '${kategori.tipe}'.`,
      );
    }

    totalPerTipe[nilai.tipe] += nilai.jumlah;
    const entri = perKategori.get(id) ?? {
      kategori_id: id,
      nama: kategori?.nama ?? `Kategori #${id}`,
      tipe: nilai.tipe,
      ikon: kategori?.ikon ?? null,
      warna: kategori?.warna ?? null,
      jumlah_transaksi: 0,
      total: 0,
    };
    entri.jumlah_transaksi += 1;
    entri.total += nilai.jumlah;
    perKategori.set(id, entri);
  });

  return [...perKategori.values()]
    .map((entri) => {
      const total = bulatkanNominal(entri.total);
      const totalTipe = bulatkanNominal(totalPerTipe[entri.tipe]);
      return {
        ...entri,
        total,
        persentase: totalTipe === 0 ? 0 : bulatkanPersen((total / totalTipe) * 100),
      };
    })
    .sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, 'id-ID'));
}

/* ------------------------------------------------------------------ */
/* Rincian per bulan/tahun                                              */
/* ------------------------------------------------------------------ */

/**
 * Ringkasan saldo per bulan/tahun — bahan ringkasan bulanan
 * (Day 25) dan perbandingan antarbulan. Periode dibaca lewat
 * periodeTransaksi() (filter.js); transaksi bertanggal tidak
 * terbaca adalah galat di sini, karena menaruhnya di bulan
 * yang salah akan mengacaukan laporan.
 *
 * @param {Array<object>} daftar
 * @param {object} [opsi]
 * @param {'terlama'|'terbaru'} [opsi.urutan='terlama'] urutan periode.
 * @returns {Array<object>}
 */
export function hitungSaldoPerPeriode(daftar, opsi = {}) {
  pastikanDaftar(daftar, 'hitungSaldoPerPeriode');
  const urutan = opsi.urutan ?? 'terlama';
  if (!URUTAN_PERIODE_SALDO_VALID.includes(urutan)) {
    throw new TypeError(
      `hitungSaldoPerPeriode: urutan harus salah satu dari ${URUTAN_PERIODE_SALDO_VALID.join(', ')}.`,
    );
  }

  const perPeriode = new Map();
  daftar.forEach((transaksi, indeks) => {
    const nilai = nilaiTransaksi(transaksi, indeks, 'hitungSaldoPerPeriode');
    const periode = periodeTransaksi(transaksi);
    if (periode === null) {
      throw new ErrorSaldoTidakValid(
        `hitungSaldoPerPeriode: tanggal ${labelTransaksi(transaksi, indeks)} ` +
          `tidak terbaca ("${transaksi.tanggal}").`,
      );
    }
    const entri = perPeriode.get(periode.periode) ?? {
      periode: periode.periode,
      bulan: periode.bulan,
      tahun: periode.tahun,
      label: formatBulanTahun(`${periode.periode}-01`),
      total_pemasukan: 0,
      total_pengeluaran: 0,
      jumlah_transaksi: 0,
      jumlah_pemasukan: 0,
      jumlah_pengeluaran: 0,
    };
    if (nilai.tipe === TIPE_PEMASUKAN) {
      entri.total_pemasukan += nilai.jumlah;
      entri.jumlah_pemasukan += 1;
    } else {
      entri.total_pengeluaran += nilai.jumlah;
      entri.jumlah_pengeluaran += 1;
    }
    entri.jumlah_transaksi += 1;
    perPeriode.set(periode.periode, entri);
  });

  const hasil = [...perPeriode.values()].map((entri) => {
    const totalPemasukan = bulatkanNominal(entri.total_pemasukan);
    const totalPengeluaran = bulatkanNominal(entri.total_pengeluaran);
    const saldo = bulatkanNominal(totalPemasukan - totalPengeluaran);
    return {
      ...entri,
      total_pemasukan: totalPemasukan,
      total_pengeluaran: totalPengeluaran,
      saldo,
      status: statusSaldo(saldo),
    };
  });

  hasil.sort((a, b) =>
    urutan === 'terbaru'
      ? b.periode.localeCompare(a.periode)
      : a.periode.localeCompare(b.periode),
  );
  return hasil;
}

/* ------------------------------------------------------------------ */
/* Saldo berjalan                                                       */
/* ------------------------------------------------------------------ */

/** Bandingkan dua id transaksi untuk urutan yang stabil. */
function bandingkanId(a, b) {
  const angkaA = Number(a);
  const angkaB = Number(b);
  if (Number.isFinite(angkaA) && Number.isFinite(angkaB)) {
    return angkaA - angkaB;
  }
  return String(a ?? '').localeCompare(String(b ?? ''));
}

/**
 * Saldo berjalan kronologis: transaksi diurutkan dari yang
 * paling lama (tanggal sama diurutkan id), lalu saldo
 * diakumulasikan satu per satu. Berguna untuk melihat saldo
 * berubah dari waktu ke waktu dan memeriksa hitungan total —
 * `saldo_setelah` entri terakhir selalu sama dengan
 * hitungSaldo(). Daftar asal tidak diubah.
 *
 * @param {Array<object>} daftar
 * @returns {Array<object>} entri {transaksi_id, tanggal, deskripsi,
 *   tipe, jumlah, perubahan, saldo_setelah}.
 */
export function saldoBerjalan(daftar) {
  pastikanDaftar(daftar, 'saldoBerjalan');

  const terurut = daftar.map((transaksi, indeks) => {
    const nilai = nilaiTransaksi(transaksi, indeks, 'saldoBerjalan');
    if (parseTanggal(transaksi.tanggal) === null) {
      throw new ErrorSaldoTidakValid(
        `saldoBerjalan: tanggal ${labelTransaksi(transaksi, indeks)} ` +
          `tidak terbaca ("${transaksi.tanggal}").`,
      );
    }
    return { transaksi, indeks, ...nilai };
  });

  terurut.sort(
    (a, b) =>
      a.transaksi.tanggal.localeCompare(b.transaksi.tanggal) ||
      bandingkanId(a.transaksi.id, b.transaksi.id) ||
      a.indeks - b.indeks,
  );

  let saldo = 0;
  return terurut.map(({ transaksi, tipe, jumlah }) => {
    const perubahan = tipe === TIPE_PEMASUKAN ? jumlah : -jumlah;
    saldo = bulatkanNominal(saldo + perubahan);
    return {
      transaksi_id: transaksi.id ?? null,
      tanggal: transaksi.tanggal,
      deskripsi: transaksi.deskripsi ?? '',
      tipe,
      jumlah: bulatkanNominal(jumlah),
      perubahan: bulatkanNominal(perubahan),
      saldo_setelah: saldo,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Format & model kartu saldo                                           */
/* ------------------------------------------------------------------ */

/**
 * Format nominal agregat menjadi Rupiah, mis. 3926500 ->
 * "Rp3.926.500". Berbeda dengan formatRupiah() (format.js),
 * fungsi ini tidak menolak nilai di atas MAKSIMAL_JUMLAH:
 * batas itu berlaku untuk satu transaksi, sedangkan total
 * saldo adalah jumlah banyak transaksi.
 *
 * @param {number} nilai nominal >= 0.
 * @returns {string}
 */
export function formatNominalSaldo(nilai) {
  if (typeof nilai !== 'number' || !Number.isFinite(nilai) || nilai < 0) {
    throw new TypeError('formatNominalSaldo: nilai harus berupa angka >= 0.');
  }
  const dibulatkan = bulatkanNominal(nilai);
  const adaSen = dibulatkan % 1 !== 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: adaSen ? 2 : 0,
    maximumFractionDigits: adaSen ? 2 : 0,
  }).format(dibulatkan);
}

/**
 * Format saldo yang bisa negatif, mis. -25000 -> "-Rp25.000"
 * dan 3926500 -> "Rp3.926.500".
 *
 * @param {number} saldo
 * @returns {string}
 */
export function formatSaldo(saldo) {
  if (typeof saldo !== 'number' || !Number.isFinite(saldo)) {
    throw new TypeError('formatSaldo: saldo harus berupa angka.');
  }
  const nilai = bulatkanNominal(saldo);
  return nilai < 0 ? `-${formatNominalSaldo(-nilai)}` : formatNominalSaldo(nilai);
}

/** Format saldo singkat untuk kartu kecil, mis. -25000 -> "-Rp25 rb". */
function formatSaldoSingkat(saldo) {
  const nilai = bulatkanNominal(saldo);
  return nilai < 0
    ? `-${formatRupiahSingkat(-nilai)}`
    : formatRupiahSingkat(nilai);
}

/**
 * Model tampilan kartu ringkasan saldo (Day 16): angka mentah
 * plus teks siap tampil untuk pemasukan, pengeluaran, dan
 * saldo — termasuk status dan labelnya untuk warna kartu.
 *
 * @param {Array<object>} daftar
 * @returns {object}
 *
 * @example
 *   modelKartuSaldo(TRANSAKSI_CONTOH).saldo.teks; // "Rp3.926.500"
 */
export function modelKartuSaldo(daftar) {
  const ringkasan = hitungRingkasanSaldo(daftar);
  return {
    pemasukan: {
      nilai: ringkasan.total_pemasukan,
      teks: formatNominalSaldo(ringkasan.total_pemasukan),
      teks_singkat: formatRupiahSingkat(ringkasan.total_pemasukan),
      jumlah_transaksi: ringkasan.jumlah_pemasukan,
    },
    pengeluaran: {
      nilai: ringkasan.total_pengeluaran,
      teks: formatNominalSaldo(ringkasan.total_pengeluaran),
      teks_singkat: formatRupiahSingkat(ringkasan.total_pengeluaran),
      jumlah_transaksi: ringkasan.jumlah_pengeluaran,
    },
    saldo: {
      nilai: ringkasan.saldo,
      teks: formatSaldo(ringkasan.saldo),
      teks_singkat: formatSaldoSingkat(ringkasan.saldo),
      status: ringkasan.status,
      label_status: LABEL_STATUS_SALDO[ringkasan.status],
    },
    persentase_pengeluaran: ringkasan.persentase_pengeluaran,
    jumlah_transaksi: ringkasan.jumlah_transaksi,
  };
}

export default {
  URUTAN_PERIODE_SALDO_VALID,
  LABEL_STATUS_SALDO,
  ErrorSaldoTidakValid,
  bulatkanNominal,
  hitungTotalPerTipe,
  hitungTotalPemasukan,
  hitungTotalPengeluaran,
  statusSaldo,
  hitungSaldo,
  hitungRingkasanSaldo,
  hitungSaldoTersaring,
  hitungSaldoPerKategori,
  hitungSaldoPerPeriode,
  saldoBerjalan,
  formatNominalSaldo,
  formatSaldo,
  modelKartuSaldo,
};
