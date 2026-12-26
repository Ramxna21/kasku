/**
 * KasKu — Unit Test Perhitungan Saldo & Ringkasan
 * Day 40 (26 Desember 2026)
 *
 * Menguji fungsi perhitungan di assets/js/saldo.js (Day 14) dan
 * model ringkasan bulanan di assets/js/ringkasan-bulanan.js
 * (Day 35): total per tipe, saldo, ringkasan lengkap, rincian
 * per kategori, rincian per bulan, saldo berjalan, serta
 * perilaku daftar kosong dan transaksi tidak sah.
 *
 * Tanpa dependensi: memakai test runner bawaan Node
 * (node:test + node:assert), jadi tidak perlu `npm install`.
 *
 * Cara menjalankan (dari akar repo, Node 22+):
 *   node --test tests/saldo.test.mjs
 * atau semua test di folder ini:
 *   node --test tests/
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ErrorSaldoTidakValid,
  bulatkanNominal,
  hitungRingkasanSaldo,
  hitungSaldo,
  hitungSaldoPerKategori,
  hitungSaldoPerPeriode,
  hitungTotalPemasukan,
  hitungTotalPengeluaran,
  hitungTotalPerTipe,
  saldoBerjalan,
  statusSaldo,
} from '../assets/js/saldo.js';
import { modelRingkasanBulanan } from '../assets/js/ringkasan-bulanan.js';
import { getTransaksiContoh } from '../assets/js/data.js';

/** Buat transaksi ringkas untuk pengujian. */
function trx(id, tipe, jumlah, tanggal = '2026-12-01', kategori_id = tipe === 'pemasukan' ? 1 : 6) {
  return { id, tipe, jumlah, tanggal, kategori_id, deskripsi: `Transaksi ${id}` };
}

describe('total pemasukan, pengeluaran, dan saldo', () => {
  it('menghitung data contoh Day 5 dengan benar', () => {
    const daftar = getTransaksiContoh();
    assert.equal(hitungTotalPemasukan(daftar), 4_550_000);
    assert.equal(hitungTotalPengeluaran(daftar), 623_500);
    assert.equal(hitungSaldo(daftar), 3_926_500);
    assert.equal(hitungTotalPerTipe(daftar, 'pemasukan'), 4_550_000);
    assert.equal(hitungTotalPerTipe(daftar, 'pengeluaran'), 623_500);
  });

  it('daftar kosong menghasilkan nol, bukan galat', () => {
    assert.equal(hitungTotalPemasukan([]), 0);
    assert.equal(hitungTotalPengeluaran([]), 0);
    assert.equal(hitungSaldo([]), 0);
  });

  it('saldo bisa negatif bila pengeluaran melebihi pemasukan', () => {
    const daftar = [trx(1, 'pemasukan', 100_000), trx(2, 'pengeluaran', 150_000)];
    assert.equal(hitungSaldo(daftar), -50_000);
  });

  it('membulatkan penjumlahan pecahan ke sen', () => {
    const daftar = [
      trx(1, 'pemasukan', 0.1),
      trx(2, 'pemasukan', 0.2),
      trx(3, 'pengeluaran', 0.05),
    ];
    assert.equal(hitungTotalPemasukan(daftar), 0.3);
    assert.equal(hitungSaldo(daftar), 0.25);
    assert.equal(bulatkanNominal(-0.001), 0);
  });

  it('tidak mengubah daftar asal', () => {
    const daftar = [trx(2, 'pengeluaran', 5_000, '2026-12-02'), trx(1, 'pemasukan', 9_000, '2026-12-01')];
    const salinan = JSON.parse(JSON.stringify(daftar));
    hitungSaldo(daftar);
    saldoBerjalan(daftar);
    assert.deepEqual(daftar, salinan);
  });
});

describe('statusSaldo', () => {
  it('membedakan surplus, defisit, dan seimbang', () => {
    assert.equal(statusSaldo(1), 'surplus');
    assert.equal(statusSaldo(-1), 'defisit');
    assert.equal(statusSaldo(0), 'seimbang');
    // Nilai di bawah setengah sen dibulatkan dulu ke nol.
    assert.equal(statusSaldo(0.001), 'seimbang');
  });

  it('menolak nilai bukan angka', () => {
    assert.throws(() => statusSaldo('1000'), TypeError);
    assert.throws(() => statusSaldo(Number.NaN), TypeError);
  });
});

describe('hitungRingkasanSaldo', () => {
  it('meringkas data contoh: total, rata-rata, persentase, terbesar', () => {
    const ringkasan = hitungRingkasanSaldo(getTransaksiContoh());
    assert.equal(ringkasan.total_pemasukan, 4_550_000);
    assert.equal(ringkasan.total_pengeluaran, 623_500);
    assert.equal(ringkasan.saldo, 3_926_500);
    assert.equal(ringkasan.status, 'surplus');
    assert.equal(ringkasan.jumlah_transaksi, 18);
    assert.equal(ringkasan.jumlah_pemasukan, 4);
    assert.equal(ringkasan.jumlah_pengeluaran, 14);
    assert.equal(ringkasan.rata_rata_pemasukan, 1_137_500);
    assert.equal(ringkasan.rata_rata_pengeluaran, 44_535.71);
    assert.equal(ringkasan.persentase_pengeluaran, 13.7);
    assert.equal(ringkasan.pemasukan_terbesar.jumlah, 3_500_000);
    assert.equal(ringkasan.pengeluaran_terbesar.jumlah, 149_000);
  });

  it('daftar kosong: semua nol, persentase null, terbesar null', () => {
    const ringkasan = hitungRingkasanSaldo([]);
    assert.equal(ringkasan.saldo, 0);
    assert.equal(ringkasan.status, 'seimbang');
    assert.equal(ringkasan.rata_rata_pemasukan, 0);
    assert.equal(ringkasan.rata_rata_pengeluaran, 0);
    assert.equal(ringkasan.persentase_pengeluaran, null);
    assert.equal(ringkasan.pemasukan_terbesar, null);
    assert.equal(ringkasan.pengeluaran_terbesar, null);
  });

  it('tanpa pemasukan persentase pengeluaran tidak terdefinisi (null)', () => {
    const ringkasan = hitungRingkasanSaldo([trx(1, 'pengeluaran', 25_000)]);
    assert.equal(ringkasan.saldo, -25_000);
    assert.equal(ringkasan.status, 'defisit');
    assert.equal(ringkasan.persentase_pengeluaran, null);
  });

  it('pengeluaran tepat sebesar pemasukan berarti impas (100%)', () => {
    const ringkasan = hitungRingkasanSaldo([
      trx(1, 'pemasukan', 200_000),
      trx(2, 'pengeluaran', 200_000),
    ]);
    assert.equal(ringkasan.saldo, 0);
    assert.equal(ringkasan.status, 'seimbang');
    assert.equal(ringkasan.persentase_pengeluaran, 100);
  });
});

describe('transaksi tidak sah adalah galat, bukan dilewati', () => {
  it('menolak tipe tidak dikenal', () => {
    assert.throws(() => hitungSaldo([trx(1, 'transfer', 10_000)]), ErrorSaldoTidakValid);
  });

  it('menolak jumlah nol, negatif, dan bukan angka', () => {
    assert.throws(() => hitungSaldo([trx(1, 'pemasukan', 0)]), ErrorSaldoTidakValid);
    assert.throws(() => hitungSaldo([trx(1, 'pemasukan', -5_000)]), ErrorSaldoTidakValid);
    assert.throws(() => hitungSaldo([trx(1, 'pemasukan', 'banyak')]), ErrorSaldoTidakValid);
  });

  it('menolak daftar yang bukan array dan tipe total yang salah', () => {
    assert.throws(() => hitungSaldo(null), TypeError);
    assert.throws(() => hitungTotalPerTipe([], 'transfer'), TypeError);
  });
});

describe('hitungSaldoPerKategori', () => {
  it('mengelompokkan per kategori, terbesar dulu, dengan persentase', () => {
    const hasil = hitungSaldoPerKategori(getTransaksiContoh());
    const makanan = hasil.find((entri) => entri.kategori_id === 6);
    assert.equal(makanan.nama, 'Makanan & Minuman');
    assert.equal(makanan.total, 127_500);
    assert.equal(makanan.jumlah_transaksi, 6);
    // 127.500 dari total pengeluaran 623.500.
    assert.equal(makanan.persentase, 20.45);
    // Entri pertama adalah total terbesar (Gaji Rp3.500.000).
    assert.equal(hasil[0].kategori_id, 1);
    assert.equal(hasil[0].total, 3_500_000);
  });

  it('daftar kosong menghasilkan array kosong', () => {
    assert.deepEqual(hitungSaldoPerKategori([]), []);
  });

  it('menolak kategori yang tipenya bertentangan dengan transaksi', () => {
    // Kategori 6 (Makanan & Minuman) bertipe pengeluaran.
    assert.throws(
      () => hitungSaldoPerKategori([trx(1, 'pemasukan', 10_000, '2026-12-01', 6)]),
      ErrorSaldoTidakValid,
    );
  });
});

describe('hitungSaldoPerPeriode & modelRingkasanBulanan', () => {
  const daftar = [
    trx(1, 'pemasukan', 1_000_000, '2026-11-10'),
    trx(2, 'pengeluaran', 250_000, '2026-11-12'),
    trx(3, 'pemasukan', 1_200_000, '2026-12-05'),
    trx(4, 'pengeluaran', 1_500_000, '2026-12-20'),
  ];

  it('mengelompokkan per bulan dari yang terlama', () => {
    const hasil = hitungSaldoPerPeriode(daftar);
    assert.equal(hasil.length, 2);
    assert.deepEqual(
      hasil.map((entri) => [entri.periode, entri.saldo, entri.status]),
      [
        ['2026-11', 750_000, 'surplus'],
        ['2026-12', -300_000, 'defisit'],
      ],
    );
    assert.equal(hasil[0].jumlah_transaksi, 2);
  });

  it('urutan terbaru membalik urutan bulan', () => {
    const hasil = hitungSaldoPerPeriode(daftar, { urutan: 'terbaru' });
    assert.equal(hasil[0].periode, '2026-12');
    assert.equal(hasil[1].periode, '2026-11');
    assert.throws(() => hitungSaldoPerPeriode(daftar, { urutan: 'acak' }), TypeError);
  });

  it('menolak tanggal yang tidak terbaca', () => {
    assert.throws(
      () => hitungSaldoPerPeriode([trx(1, 'pemasukan', 10_000, 'bukan-tanggal')]),
      ErrorSaldoTidakValid,
    );
  });

  it('model ringkasan bulanan: terbaru dulu + persentase per bulan', () => {
    const model = modelRingkasanBulanan(daftar);
    assert.equal(model[0].periode, '2026-12');
    assert.equal(model[0].saldo, -300_000);
    assert.equal(model[0].label_status, 'Defisit');
    // 1.500.000 / 1.200.000 = 125%.
    assert.equal(model[0].persentase_pengeluaran, 125);
    assert.equal(model[1].persentase_pengeluaran, 25);
    assert.deepEqual(modelRingkasanBulanan([]), []);
  });
});

describe('saldoBerjalan', () => {
  it('mengurutkan kronologis dan mengakumulasi saldo', () => {
    const daftar = [
      trx(3, 'pengeluaran', 30_000, '2026-12-03'),
      trx(1, 'pemasukan', 100_000, '2026-12-01'),
      trx(2, 'pengeluaran', 20_000, '2026-12-01'),
    ];
    const hasil = saldoBerjalan(daftar);
    assert.deepEqual(
      hasil.map((entri) => [entri.transaksi_id, entri.perubahan, entri.saldo_setelah]),
      [
        [1, 100_000, 100_000],
        [2, -20_000, 80_000],
        [3, -30_000, 50_000],
      ],
    );
    // Saldo akhir berjalan selalu sama dengan hitungSaldo().
    assert.equal(hasil.at(-1).saldo_setelah, hitungSaldo(daftar));
  });

  it('daftar kosong menghasilkan array kosong', () => {
    assert.deepEqual(saldoBerjalan([]), []);
  });
});
