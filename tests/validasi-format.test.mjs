/**
 * KasKu — Unit Test Validasi & Formatter Mata Uang
 * Day 41 (27 Desember 2026)
 *
 * Menguji tiga lapis yang menjaga nominal KasKu tetap sah:
 * - formatter Rupiah di assets/js/format.js (Day 4):
 *   formatRupiah, formatRupiahSingkat, formatRupiahDenganTanda,
 *   dan kebalikannya parseRupiah;
 * - validasi transaksi di assets/js/transaksi.js (Day 8, diperketat
 *   Day 32): jumlah, tipe, kategori, tanggal, deskripsi, catatan,
 *   validasiTransaksi menyeluruh, dan normalisasiTransaksi;
 * - validasi field form di assets/js/form.js (Day 18):
 *   validasiJumlahForm, formatJumlahUntukInput, validasiField.
 *
 * Tanpa dependensi: memakai test runner bawaan Node
 * (node:test + node:assert), jadi tidak perlu `npm install`.
 *
 * Cara menjalankan (dari akar repo, Node 22+):
 *   node --test tests/validasi-format.test.mjs
 * atau semua test di folder ini:
 *   node --test "tests/*.test.mjs"
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAKSIMAL_JUMLAH,
  formatRupiah,
  formatRupiahDenganTanda,
  formatRupiahSingkat,
  parseRupiah,
  tanggalHariIni,
} from '../assets/js/format.js';
import {
  MAKSIMAL_CATATAN,
  MAKSIMAL_DESKRIPSI,
  normalisasiTransaksi,
  parseJumlah,
  validasiCatatan,
  validasiDeskripsi,
  validasiJumlah,
  validasiKategoriId,
  validasiKesesuaianTipe,
  validasiTanggal,
  validasiTipe,
  validasiTransaksi,
} from '../assets/js/transaksi.js';
import {
  formatJumlahUntukInput,
  validasiField,
  validasiJumlahForm,
} from '../assets/js/form.js';

/**
 * Intl id-ID menyisipkan spasi non-breaking (U+00A0/U+202F) antara
 * "Rp" dan angka; samakan ke spasi biasa supaya perbandingan teks
 * tidak rapuh antar versi ICU/Node.
 */
function teks(teksRupiah) {
  return teksRupiah.replace(/[\u00a0\u202f]/g, ' ');
}

describe('formatRupiah', () => {
  it('memformat nominal bulat dengan pemisah ribuan titik', () => {
    assert.equal(teks(formatRupiah(0)), 'Rp 0');
    assert.equal(teks(formatRupiah(500)), 'Rp 500');
    assert.equal(teks(formatRupiah(25_000)), 'Rp 25.000');
    assert.equal(teks(formatRupiah(3_500_000)), 'Rp 3.500.000');
  });

  it('menampilkan sen hanya bila ada, atau bila opsi desimal diminta', () => {
    assert.equal(teks(formatRupiah(25_000.5)), 'Rp 25.000,50');
    assert.equal(teks(formatRupiah(25_000, { desimal: true })), 'Rp 25.000,00');
  });

  it('menerima nominal terbesar skema DECIMAL(15,2)', () => {
    assert.equal(MAKSIMAL_JUMLAH, 999_999_999_999.99);
    assert.equal(teks(formatRupiah(MAKSIMAL_JUMLAH)), 'Rp 999.999.999.999,99');
  });

  it('menolak bukan angka dengan TypeError', () => {
    for (const buruk of ['25000', NaN, Infinity, null, undefined, true]) {
      assert.throws(() => formatRupiah(buruk), TypeError, String(buruk));
    }
  });

  it('menolak negatif dan melebihi batas dengan RangeError', () => {
    assert.throws(() => formatRupiah(-1), RangeError);
    assert.throws(() => formatRupiah(MAKSIMAL_JUMLAH + 1), RangeError);
  });
});

describe('formatRupiahSingkat', () => {
  it('memakai akhiran rb/jt/M/T sesuai besaran', () => {
    assert.equal(formatRupiahSingkat(1_000), 'Rp1 rb');
    assert.equal(formatRupiahSingkat(25_000), 'Rp25 rb');
    assert.equal(formatRupiahSingkat(1_500_000), 'Rp1,5 jt');
    assert.equal(formatRupiahSingkat(3_500_000), 'Rp3,5 jt');
    assert.equal(formatRupiahSingkat(1_250_000_000), 'Rp1,25 M');
    assert.equal(formatRupiahSingkat(2_500_000_000_000), 'Rp2,5 T');
  });

  it('nominal di bawah seribu jatuh ke formatRupiah penuh', () => {
    assert.equal(teks(formatRupiahSingkat(0)), 'Rp 0');
    assert.equal(teks(formatRupiahSingkat(999)), 'Rp 999');
    assert.equal(teks(formatRupiahSingkat(999.5)), 'Rp 999,50');
  });

  it('menolak negatif dan bukan angka', () => {
    assert.throws(() => formatRupiahSingkat(-1_000), TypeError);
    assert.throws(() => formatRupiahSingkat('25000'), TypeError);
    assert.throws(() => formatRupiahSingkat(NaN), TypeError);
  });
});

describe('formatRupiahDenganTanda', () => {
  it('pemasukan diawali +, pengeluaran diawali -', () => {
    assert.equal(teks(formatRupiahDenganTanda(25_000, 'pemasukan')), '+Rp 25.000');
    assert.equal(teks(formatRupiahDenganTanda(25_000, 'pengeluaran')), '-Rp 25.000');
  });

  it('menolak tipe selain pemasukan/pengeluaran', () => {
    assert.throws(() => formatRupiahDenganTanda(25_000, 'transfer'), TypeError);
    assert.throws(() => formatRupiahDenganTanda(25_000), TypeError);
  });
});

describe('parseRupiah', () => {
  it('mengurai teks Rupiah Indonesia menjadi angka', () => {
    assert.equal(parseRupiah('Rp25.000'), 25_000);
    assert.equal(parseRupiah('25.000,50'), 25_000.5);
    assert.equal(parseRupiah('25000'), 25_000);
    assert.equal(parseRupiah('Rp 3.500.000,75'), 3_500_000.75);
    assert.equal(parseRupiah('25,5'), 25.5);
  });

  it('mengembalikan null untuk teks kosong/bukan angka/bukan string', () => {
    for (const buruk of ['', 'abc', '-', 'Rp', null, undefined, 25_000]) {
      assert.equal(parseRupiah(buruk), null, String(buruk));
    }
  });

  it('bolak-balik format -> parse mempertahankan nominal', () => {
    for (const nominal of [0, 500, 25_000, 3_500_000, 25_000.5]) {
      assert.equal(parseRupiah(formatRupiah(nominal)), nominal);
    }
  });
});

describe('parseJumlah & validasiJumlah', () => {
  it('parseJumlah menerima angka mentah dan teks form', () => {
    assert.equal(parseJumlah(25_000), 25_000);
    assert.equal(parseJumlah('Rp25.000'), 25_000);
    assert.equal(parseJumlah('abc'), null);
    assert.equal(parseJumlah(NaN), null);
    assert.equal(parseJumlah(true), null);
    assert.equal(parseJumlah(null), null);
  });

  it('jumlah sah: positif, teks Rupiah, sen 2 desimal, tepat batas atas', () => {
    assert.equal(validasiJumlah(25_000), null);
    assert.equal(validasiJumlah('25.000'), null);
    assert.equal(validasiJumlah(25_000.5), null);
    assert.equal(validasiJumlah(0.01), null);
    assert.equal(validasiJumlah(MAKSIMAL_JUMLAH), null);
  });

  it('jumlah kosong/bukan angka dilaporkan wajib diisi', () => {
    for (const buruk of ['', 'abc', null, undefined, NaN]) {
      const galat = validasiJumlah(buruk);
      assert.equal(galat.field, 'jumlah');
      assert.match(galat.pesan, /wajib diisi/);
    }
  });

  it('nol dan negatif ditolak: jumlah KasKu selalu positif', () => {
    assert.match(validasiJumlah(0).pesan, /lebih dari 0/);
    assert.match(validasiJumlah(-5_000).pesan, /lebih dari 0/);
    assert.match(validasiJumlah('-5.000').pesan, /lebih dari 0/);
  });

  it('melebihi DECIMAL(15,2) ditolak', () => {
    assert.match(validasiJumlah(MAKSIMAL_JUMLAH + 1).pesan, /maksimal/);
    assert.match(validasiJumlah('1.000.000.000.000').pesan, /maksimal/);
  });

  it('lebih dari 2 angka di belakang koma ditolak (Day 32)', () => {
    assert.match(validasiJumlah(0.001).pesan, /2 angka di belakang koma/);
    assert.match(validasiJumlah(100.999).pesan, /2 angka di belakang koma/);
  });
});

describe('validasi tipe & kategori', () => {
  it('hanya pemasukan/pengeluaran yang sah', () => {
    assert.equal(validasiTipe('pemasukan'), null);
    assert.equal(validasiTipe('pengeluaran'), null);
    assert.equal(validasiTipe('transfer').field, 'tipe');
    assert.equal(validasiTipe('').field, 'tipe');
    assert.equal(validasiTipe(undefined).field, 'tipe');
  });

  it('kategori_id harus merujuk kategori yang ada (id 1-13)', () => {
    assert.equal(validasiKategoriId(1), null);
    assert.equal(validasiKategoriId(6), null);
    assert.equal(validasiKategoriId('6'), null);
    assert.match(validasiKategoriId(99).pesan, /tidak ditemukan/);
  });

  it('kategori_id bukan bilangan bulat positif ditolak', () => {
    for (const buruk of [0, -1, 1.5, true, '1abc', '', null]) {
      assert.equal(validasiKategoriId(buruk).field, 'kategori_id', String(buruk));
    }
  });

  it('tipe harus cocok dengan tipe kategorinya', () => {
    // Kategori 1 = Gaji (pemasukan), 6 = Makanan & Minuman (pengeluaran).
    assert.equal(validasiKesesuaianTipe(1, 'pemasukan'), null);
    assert.equal(validasiKesesuaianTipe(6, 'pengeluaran'), null);
    const galat = validasiKesesuaianTipe(1, 'pengeluaran');
    assert.equal(galat.field, 'tipe');
    assert.match(galat.pesan, /tidak cocok/);
  });

  it('ketidakcocokan tidak dilaporkan ganda bila kategori/tipe sudah salah', () => {
    assert.equal(validasiKesesuaianTipe(99, 'pengeluaran'), null);
    assert.equal(validasiKesesuaianTipe(1, 'transfer'), null);
  });
});

describe('validasi tanggal, deskripsi, catatan', () => {
  it('tanggal lampau yang ada di kalender sah', () => {
    assert.equal(validasiTanggal('2026-12-01'), null);
    assert.equal(validasiTanggal(tanggalHariIni()), null);
  });

  it('format salah dan tanggal mustahil ditolak', () => {
    for (const buruk of ['01-12-2026', '2026/12/01', '2026-02-30', '2026-13-01', 20261201]) {
      assert.equal(validasiTanggal(buruk).field, 'tanggal', String(buruk));
    }
  });

  it('tanggal masa depan ditolak', () => {
    assert.match(validasiTanggal('2999-01-01').pesan, /masa depan/);
  });

  it('deskripsi wajib diisi, maks. 255 karakter', () => {
    assert.equal(validasiDeskripsi('Makan siang'), null);
    assert.equal(validasiDeskripsi('a'.repeat(MAKSIMAL_DESKRIPSI)), null);
    assert.equal(validasiDeskripsi('').field, 'deskripsi');
    assert.equal(validasiDeskripsi('   ').field, 'deskripsi');
    assert.equal(validasiDeskripsi(null).field, 'deskripsi');
    assert.match(
      validasiDeskripsi('a'.repeat(MAKSIMAL_DESKRIPSI + 1)).pesan,
      /255 karakter/,
    );
  });

  it('catatan opsional, maks. 1000 karakter bila diisi', () => {
    assert.equal(validasiCatatan(undefined), null);
    assert.equal(validasiCatatan(null), null);
    assert.equal(validasiCatatan(''), null);
    assert.equal(validasiCatatan('a'.repeat(MAKSIMAL_CATATAN)), null);
    assert.equal(validasiCatatan(123).field, 'catatan');
    assert.match(
      validasiCatatan('a'.repeat(MAKSIMAL_CATATAN + 1)).pesan,
      /1000 karakter/,
    );
  });
});

describe('validasiTransaksi menyeluruh', () => {
  const sah = {
    kategori_id: 6,
    tipe: 'pengeluaran',
    jumlah: '25.000',
    tanggal: '2026-12-01',
    deskripsi: 'Makan siang',
    catatan: '',
  };

  it('input sah menghasilkan daftar galat kosong', () => {
    assert.deepEqual(validasiTransaksi(sah), []);
  });

  it('tanggal kosong berarti hari ini, bukan galat', () => {
    assert.deepEqual(validasiTransaksi({ ...sah, tanggal: '' }), []);
    const tanpaTanggal = { ...sah };
    delete tanpaTanggal.tanggal;
    assert.deepEqual(validasiTransaksi(tanpaTanggal), []);
  });

  it('mengumpulkan galat semua field sekaligus, bukan berhenti di pertama', () => {
    const errors = validasiTransaksi({
      kategori_id: 99,
      tipe: 'transfer',
      jumlah: 0,
      tanggal: '2999-01-01',
      deskripsi: '',
    });
    assert.deepEqual(
      errors.map((e) => e.field),
      ['kategori_id', 'tipe', 'jumlah', 'tanggal', 'deskripsi'],
    );
  });

  it('tipe yang tidak cocok kategori muncul sebagai galat tipe', () => {
    const errors = validasiTransaksi({ ...sah, tipe: 'pemasukan' });
    assert.deepEqual(errors.map((e) => e.field), ['tipe']);
  });

  it('data bukan objek ditolak sebagai satu galat transaksi', () => {
    for (const buruk of [null, 'teks', [sah], 42]) {
      const errors = validasiTransaksi(buruk);
      assert.equal(errors.length, 1);
      assert.equal(errors[0].field, 'transaksi');
    }
  });
});

describe('normalisasiTransaksi', () => {
  it('mengurai teks jumlah, memangkas teks, catatan kosong jadi null', () => {
    const hasil = normalisasiTransaksi({
      kategori_id: '6',
      tipe: 'pengeluaran',
      jumlah: 'Rp25.000,50',
      tanggal: '2026-12-01',
      deskripsi: '  Makan siang  ',
      catatan: '   ',
    });
    assert.deepEqual(hasil, {
      kategori_id: 6,
      tipe: 'pengeluaran',
      jumlah: 25_000.5,
      tanggal: '2026-12-01',
      deskripsi: 'Makan siang',
      catatan: null,
    });
  });

  it('tanggal kosong menjadi hari ini (WIB)', () => {
    const hasil = normalisasiTransaksi({
      kategori_id: 1,
      tipe: 'pemasukan',
      jumlah: 3_500_000,
      tanggal: '',
      deskripsi: 'Gaji',
    });
    assert.equal(hasil.tanggal, tanggalHariIni());
    assert.equal(hasil.catatan, null);
  });
});

describe('validasi form (form.js)', () => {
  it('validasiJumlahForm menerima format angka Indonesia yang wajar', () => {
    assert.equal(validasiJumlahForm('25.000'), null);
    assert.equal(validasiJumlahForm('25000'), null);
    assert.equal(validasiJumlahForm('25.000,50'), null);
    assert.equal(validasiJumlahForm('Rp25.000'), null);
  });

  it('validasiJumlahForm menolak negatif dan pola angka rusak', () => {
    for (const buruk of ['-5000', 'abc', '25.00.0']) {
      const galat = validasiJumlahForm(buruk);
      assert.equal(galat.field, 'jumlah', buruk);
      assert.match(galat.pesan, /angka positif/);
    }
  });

  it('aturan jumlah Day 8 tetap berlaku lewat form', () => {
    assert.match(validasiJumlahForm('0').pesan, /lebih dari 0/);
    assert.match(validasiJumlahForm('').pesan, /wajib diisi/);
    assert.match(validasiJumlahForm('1.000.000.000.000').pesan, /maksimal/);
  });

  it('formatJumlahUntukInput: tanpa Rp, ribuan titik, sen koma', () => {
    assert.equal(formatJumlahUntukInput(25_000), '25.000');
    assert.equal(formatJumlahUntukInput('25.000'), '25.000');
    assert.equal(formatJumlahUntukInput(25_000.5), '25.000,50');
    assert.equal(formatJumlahUntukInput(0), '0');
    assert.equal(formatJumlahUntukInput(-1), '');
    assert.equal(formatJumlahUntukInput('abc'), '');
  });

  it('validasiField memeriksa satu field dan menolak field asing', () => {
    assert.equal(validasiField('jumlah', { jumlah: '25.000' }), null);
    assert.equal(validasiField('jumlah', { jumlah: '-5' }).field, 'jumlah');
    assert.equal(validasiField('tanggal', { tanggal: '' }), null);
    assert.throws(() => validasiField('ngawur', {}), TypeError);
  });
});
