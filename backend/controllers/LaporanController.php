<?php

declare(strict_types=1);

/**
 * KasKu — Controller Laporan
 * Day 25 (11 Desember 2026)
 *
 * Endpoint ringkasan bulanan (GET /api/laporan/bulanan),
 * jembatan antara permintaan HTTP dan model
 * backend/models/Transaksi.php (Day 7). Koneksi database
 * diambil dari backend/config/database.php (Day 22) —
 * controller tidak membuat PDO sendiri.
 *
 * Endpoint:
 *   GET  /api/laporan/bulanan?tahun=2026&bulan=12
 *        Ringkasan satu bulan kalender. `tahun` dan `bulan`
 *        boleh dikosongkan — berarti bulan berjalan.
 *        Respons 200: { "data": {
 *          "periode": {
 *            "tahun": 2026, "bulan": 12,
 *            "label": "Desember 2026",
 *            "dari": "2026-12-01", "sampai": "2026-12-11"
 *          },
 *          "total_pemasukan": 3500000,
 *          "total_pengeluaran": 80000,
 *          "saldo": 3420000,
 *          "jumlah_transaksi": 4,
 *          "jumlah_pemasukan": 1,
 *          "jumlah_pengeluaran": 3,
 *          "per_kategori": [
 *            { "kategori_id": 6,
 *              "nama": "Makanan & Minuman",
 *              "tipe": "pengeluaran",
 *              "ikon": "🍜", "warna": "#f59e0b",
 *              "total": 65000, "jumlah_transaksi": 2 }, ...
 *          ],
 *          "pengeluaran_terbesar": { <kategori yang sama> },
 *          "rata_rata_harian_pengeluaran": 7272.73,
 *          "bulan_lalu": {
 *            "periode": {
 *              "tahun": 2026, "bulan": 11,
 *              "label": "November 2026"
 *            },
 *            "total_pemasukan": 3500000,
 *            "total_pengeluaran": 350000,
 *            "saldo": 3150000,
 *            "selisih_pemasukan": 0,
 *            "selisih_pengeluaran": -270000,
 *            "selisih_saldo": 270000
 *          }
 *        } }
 *
 * `per_kategori` diurutkan dari total terbesar, mencakup
 * pemasukan dan pengeluaran; `pengeluaran_terbesar` adalah
 * entri pertama bertipe pengeluaran di daftar itu, atau
 * null bila bulan itu belum ada pengeluaran. `sampai`
 * dibatasi hari ini untuk bulan berjalan, jadi ringkasan
 * tidak menghitung hari yang belum terjadi; `bulan_lalu`
 * membandingkan total bulan ini dengan bulan sebelumnya
 * (selisih = bulan ini − bulan lalu; negatif berarti turun).
 *
 * Bentuk <transaksi> tidak dikembalikan di sini — yang
 * dikembalikan hanya angka ringkasannya. Daftar transaksi
 * bulan itu tetap lewat GET /api/transaksi?tahun=&bulan=
 * (TransaksiController, Day 23), dan kartu ringkasan di
 * dashboard memakai perhitungan yang sama di sisi UI
 * (assets/js/saldo.js, Day 14): saldo = total pemasukan −
 * total pengeluaran.
 *
 * Error selalu berbentuk { "error": "<pesan>" }:
 *   422  filter tidak valid (bulan di luar 1-12, tahun di
 *        luar 2000-2100, hanya salah satu dari `tahun`/
 *        `bulan` yang diberikan, atau bulan yang diminta
 *        belum dimulai)
 *   500  kegagalan server/database — detail internal tidak
 *        dibocorkan ke pengguna
 *
 * Seperti TransaksiController, controller ini sengaja tidak
 * membaca superglobal ($_GET/$_POST) dan tidak mencetak
 * output sendiri: endpoint menerima array dan mengembalikan
 * [status HTTP, body array]. Router (menyusul bersama
 * dokumentasi API, Day 26) yang menerjemahkan permintaan
 * HTTP menjadi panggilan ini dan mencetak hasilnya lewat
 * respondJson() di TransaksiController. Pola ini membuat
 * endpoint mudah diuji tanpa server web (docs/testing.md,
 * Day 28).
 *
 */

namespace KasKu\Controllers;

use DateTimeImmutable;
use InvalidArgumentException;
use KasKu\Config\Database;
use KasKu\Models\Transaksi;
use Throwable;

class LaporanController
{
    /** Nama bulan Indonesia untuk label periode. */
    private const NAMA_BULAN = [
        1 => 'Januari', 2 => 'Februari', 3 => 'Maret',
        4 => 'April', 5 => 'Mei', 6 => 'Juni',
        7 => 'Juli', 8 => 'Agustus', 9 => 'September',
        10 => 'Oktober', 11 => 'November', 12 => 'Desember',
    ];

    private Transaksi $transaksi;

    /**
     * Model boleh disuntikkan (untuk pengujian); bila kosong,
     * dibuat dari koneksi bersama Database::connection().
     */
    public function __construct(?Transaksi $transaksi = null)
    {
        $this->transaksi = $transaksi
            ?? new Transaksi(Database::connection());
    }

    /**
     * GET /api/laporan/bulanan — ringkasan satu bulan kalender.
     *
     * @param array<string, mixed> $query query string yang sudah
     *   diparsing router, mis. $_GET.
     * @return array{0: int, 1: array<string, mixed>}
     *   [status HTTP, body respons]
     */
    public function bulanan(array $query = []): array
    {
        try {
            [$tahun, $bulan] = $this->parsePeriode($query);
            $data = $this->ringkasan($tahun, $bulan);
        } catch (InvalidArgumentException $e) {
            return $this->error(422, $e->getMessage());
        } catch (Throwable) {
            return $this->error(
                500,
                'Gagal menghitung ringkasan bulanan. Coba lagi nanti.'
            );
        }

        return [200, ['data' => $data]];
    }

    /**
     * Hitung ringkasan satu bulan: total per tipe, saldo,
     * jumlah transaksi, rincian per kategori, pengeluaran
     * terbesar, rata-rata harian pengeluaran, dan perbandingan
     * dengan bulan sebelumnya.
     *
     * Semua angka diambil lewat model (Transaksi::totalByTipe
     * dan Transaksi::all, Day 7) — controller tidak menulis
     * SQL sendiri, supaya aturan validasi tanggal dan batas
     * periode tetap satu tempat. Rentang yang dipakai adalah
     * hasil rentangBulan() (bulan berjalan dibatasi hari ini),
     * bukan findByPeriode() — yang terakhir memakai akhir
     * bulan penuh dan ditolak model bila bulan masih berjalan.
     *
     * @return array<string, mixed>
     */
    private function ringkasan(int $tahun, int $bulan): array
    {
        [$dari, $sampai] = $this->rentangBulan($tahun, $bulan);

        $totalPemasukan = $this->transaksi->totalByTipe(
            Transaksi::TIPE_PEMASUKAN,
            $dari,
            $sampai
        );
        $totalPengeluaran = $this->transaksi->totalByTipe(
            Transaksi::TIPE_PENGELUARAN,
            $dari,
            $sampai
        );

        // all() sudah membatasi rentang dengan $dari/$sampai
        // dari rentangBulan() (bulan berjalan dibatasi hari
        // ini), jadi tidak ada transaksi di luar periode.
        $transaksiBulan = $this->transaksi->all(
            dari: $dari,
            sampai: $sampai
        );

        $jumlahPemasukan = 0;
        $jumlahPengeluaran = 0;
        foreach ($transaksiBulan as $t) {
            if ($t['tipe'] === Transaksi::TIPE_PEMASUKAN) {
                $jumlahPemasukan++;
            } else {
                $jumlahPengeluaran++;
            }
        }

        $perKategori = $this->rincianPerKategori($transaksiBulan);

        $pengeluaranTerbesar = null;
        foreach ($perKategori as $kategori) {
            if ($kategori['tipe'] === Transaksi::TIPE_PENGELUARAN) {
                $pengeluaranTerbesar = $kategori;
                break;
            }
        }

        // Rata-rata harian dihitung dari hari yang sudah
        // berjalan di bulan ini (dari tanggal 1 sampai `sampai`),
        // bukan dari sebulan penuh, supaya angka untuk bulan
        // berjalan tidak mengecil karena hari yang belum tiba.
        $hariBerjalan = (new DateTimeImmutable($sampai))
            ->diff(new DateTimeImmutable($dari))->days + 1;

        [$tahunLalu, $bulanLalu] = $this->bulanSebelumnya($tahun, $bulan);
        $lalu = $this->ringkasanBulanLalu($tahunLalu, $bulanLalu);

        return [
            'periode' => [
                'tahun'  => $tahun,
                'bulan'  => $bulan,
                'label'  => self::NAMA_BULAN[$bulan] . ' ' . $tahun,
                'dari'   => $dari,
                'sampai' => $sampai,
            ],
            'total_pemasukan'   => $totalPemasukan,
            'total_pengeluaran' => $totalPengeluaran,
            'saldo'             => $totalPemasukan - $totalPengeluaran,
            'jumlah_transaksi'  => count($transaksiBulan),
            'jumlah_pemasukan'  => $jumlahPemasukan,
            'jumlah_pengeluaran' => $jumlahPengeluaran,
            'per_kategori'      => $perKategori,
            'pengeluaran_terbesar' => $pengeluaranTerbesar,
            'rata_rata_harian_pengeluaran' => $hariBerjalan > 0
                ? round($totalPengeluaran / $hariBerjalan, 2)
                : 0.0,
            'bulan_lalu' => [
                'periode' => [
                    'tahun' => $tahunLalu,
                    'bulan' => $bulanLalu,
                    'label' => self::NAMA_BULAN[$bulanLalu] . ' ' . $tahunLalu,
                ],
                'total_pemasukan'   => $lalu['total_pemasukan'],
                'total_pengeluaran' => $lalu['total_pengeluaran'],
                'saldo'             => $lalu['saldo'],
                'selisih_pemasukan'   => $totalPemasukan - $lalu['total_pemasukan'],
                'selisih_pengeluaran' => $totalPengeluaran - $lalu['total_pengeluaran'],
                'selisih_saldo'       => ($totalPemasukan - $totalPengeluaran) - $lalu['saldo'],
            ],
        ];
    }

    /**
     * Total bulan sebelumnya saja (tanpa rincian per kategori
     * dan tanpa perbandingan berantai) — dipakai `bulan_lalu`
     * di ringkasan().
     *
     * @return array{total_pemasukan: float, total_pengeluaran: float, saldo: float}
     */
    private function ringkasanBulanLalu(int $tahun, int $bulan): array
    {
        [$dari, $sampai] = $this->rentangBulan($tahun, $bulan);

        $pemasukan = $this->transaksi->totalByTipe(
            Transaksi::TIPE_PEMASUKAN,
            $dari,
            $sampai
        );
        $pengeluaran = $this->transaksi->totalByTipe(
            Transaksi::TIPE_PENGELUARAN,
            $dari,
            $sampai
        );

        return [
            'total_pemasukan'   => $pemasukan,
            'total_pengeluaran' => $pengeluaran,
            'saldo'             => $pemasukan - $pengeluaran,
        ];
    }

    /**
     * Kelompokkan transaksi bulan ini per kategori: total dan
     * jumlah transaksi tiap kategori, diurutkan dari total
     * terbesar. Nama, tipe, ikon dan warna kategori diambil
     * dari kategori yang sudah disematkan model di tiap
     * transaksi (Transaksi::toArray, Day 7).
     *
     * @param array<int, array<string, mixed>> $transaksi
     * @return array<int, array<string, mixed>>
     */
    private function rincianPerKategori(array $transaksi): array
    {
        $kelompok = [];
        foreach ($transaksi as $t) {
            $id = (int) $t['kategori_id'];
            if (!isset($kelompok[$id])) {
                $kelompok[$id] = [
                    'kategori_id'      => $id,
                    'nama'             => (string) $t['kategori']['nama'],
                    'tipe'             => (string) $t['kategori']['tipe'],
                    'ikon'             => $t['kategori']['ikon'],
                    'warna'            => $t['kategori']['warna'],
                    'total'            => 0.0,
                    'jumlah_transaksi' => 0,
                ];
            }
            $kelompok[$id]['total'] += (float) $t['jumlah'];
            $kelompok[$id]['jumlah_transaksi']++;
        }

        $perKategori = array_values($kelompok);
        usort(
            $perKategori,
            static fn (array $a, array $b): int =>
                $b['total'] <=> $a['total']
                ?: $a['nama'] <=> $b['nama']
        );

        return $perKategori;
    }

    /**
     * Rentang tanggal sebulan penuh. Bulan berjalan dibatasi
     * hari ini — sama seperti parsePeriode() di
     * TransaksiController (Day 23), supaya ringkasan tidak
     * menghitung hari yang belum terjadi.
     *
     * @return array{0: string, 1: string} [dari, sampai] 'Y-m-d'
     */
    private function rentangBulan(int $tahun, int $bulan): array
    {
        $dari = sprintf('%04d-%02d-01', $tahun, $bulan);
        $sampai = (new DateTimeImmutable($dari))
            ->modify('last day of this month')
            ->format('Y-m-d');

        $hariIni = date('Y-m-d');
        if ($sampai > $hariIni) {
            $sampai = $hariIni;
        }

        return [$dari, $sampai];
    }

    /**
     * Bulan sebelumnya, dengan pergantian tahun di Januari
     * (Januari 2026 → Desember 2025).
     *
     * @return array{0: int, 1: int} [tahun, bulan]
     */
    private function bulanSebelumnya(int $tahun, int $bulan): array
    {
        if ($bulan === 1) {
            return [$tahun - 1, 12];
        }

        return [$tahun, $bulan - 1];
    }

    /**
     * Normalisasi filter query string menjadi tahun dan bulan.
     * Keduanya harus diberikan bersamaan, atau dikosongkan
     * keduanya (berarti bulan berjalan).
     *
     * @param array<string, mixed> $query
     * @return array{0: int, 1: int} [tahun, bulan]
     * @throws InvalidArgumentException bila hanya satu yang
     *   diberikan atau nilainya di luar rentang wajar.
     */
    private function parsePeriode(array $query): array
    {
        $tahunRaw = $this->queryString($query, 'tahun');
        $bulanRaw = $this->queryString($query, 'bulan');

        if ($tahunRaw === null && $bulanRaw === null) {
            return [(int) date('Y'), (int) date('n')];
        }
        if ($tahunRaw === null || $bulanRaw === null) {
            throw new InvalidArgumentException(
                "Filter 'tahun' dan 'bulan' harus diberikan "
                . 'bersamaan.'
            );
        }
        if (!ctype_digit($tahunRaw) || !ctype_digit($bulanRaw)) {
            throw new InvalidArgumentException(
                "Filter 'tahun' dan 'bulan' harus berupa angka."
            );
        }

        $tahun = (int) $tahunRaw;
        $bulan = (int) $bulanRaw;
        if ($bulan < 1 || $bulan > 12) {
            throw new InvalidArgumentException(
                "Bulan harus 1-12, bukan '{$bulan}'."
            );
        }
        if ($tahun < 2000 || $tahun > 2100) {
            throw new InvalidArgumentException(
                "Tahun harus 2000-2100, bukan '{$tahun}'."
            );
        }

        // Bulan yang belum dimulai tidak punya ringkasan —
        // ditolak dengan pesan yang jelas, bukan dibiarkan
        // jatuh ke validasi tanggal model ("tidak boleh di
        // masa depan") yang membingungkan untuk laporan.
        $label = self::NAMA_BULAN[$bulan] . ' ' . $tahun;
        $tahunBerjalan = (int) date('Y');
        $bulanBerjalan = (int) date('n');
        if ($tahun > $tahunBerjalan
            || ($tahun === $tahunBerjalan && $bulan > $bulanBerjalan)
        ) {
            throw new InvalidArgumentException(
                "Bulan {$label} belum dimulai; ringkasan hanya "
                . 'tersedia sampai bulan berjalan.'
            );
        }

        return [$tahun, $bulan];
    }

    /**
     * Ambil satu nilai query string sebagai string non-kosong,
     * atau null bila tidak ada/kosong. Sama seperti helper di
     * TransaksiController (Day 23).
     *
     * @param array<string, mixed> $query
     */
    private function queryString(array $query, string $key): ?string
    {
        $value = $query[$key] ?? null;
        if ($value === null) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }

    /**
     * Bentuk error yang seragam untuk semua endpoint:
     * { "error": "<pesan>" }.
     *
     * @return array{0: int, 1: array{error: string}}
     */
    private function error(int $status, string $pesan): array
    {
        return [$status, ['error' => $pesan]];
    }
}
