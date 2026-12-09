<?php

declare(strict_types=1);

/**
 * KasKu — Controller Transaksi
 * Day 23 (9 Desember 2026)
 *
 * Endpoint daftar & tambah transaksi (index/store), jembatan antara
 * permintaan HTTP dan model backend/models/Transaksi.php (Day 7).
 * Koneksi database diambil dari backend/config/database.php
 * (Day 22) — controller tidak membuat PDO sendiri.
 *
 * Endpoint hari ini:
 *   GET  /api/transaksi
 *        Daftar transaksi, terbaru dulu. Filter opsional lewat
 *        query string, mengikuti filter di sisi UI
 *        (assets/js/filter.js, Day 12-13):
 *          ?tipe=pemasukan|pengeluaran
 *          ?kategori_id=6
 *          ?dari=2026-12-01&sampai=2026-12-31
 *          ?tahun=2026&bulan=12        (alternatif dari/sampai)
 *        Respons 200: { "data": [ <transaksi>, ... ],
 *                       "meta": { "total": <jumlah baris> } }
 *
 *   POST /api/transaksi
 *        Tambah transaksi baru. Body JSON, mis.:
 *          {
 *            "kategori_id": 6,
 *            "tipe": "pengeluaran",
 *            "jumlah": 25000,
 *            "tanggal": "2026-12-09",
 *            "deskripsi": "Makan siang di warteg",
 *            "catatan": "Nasi + ayam goreng + es teh"
 *          }
 *        `tanggal` boleh dikosongkan (berarti hari ini) dan
 *        `catatan` opsional — aturan lengkapnya ditegakkan model.
 *        Respons 201: { "data": <transaksi yang baru dibuat> }
 *
 * Bentuk <transaksi> sama dengan Transaksi::toArray() dan contoh
 * JSON di docs/day-02-struktur-data.md: kategori disematkan di
 * dalam tiap transaksi.
 *
 * Error selalu berbentuk { "error": "<pesan>" }:
 *   422  data tidak valid (pesan dari validasi model, aman
 *        ditampilkan ke pengguna, mis. "Jumlah harus lebih dari 0.")
 *   400  body POST bukan JSON yang valid / bukan objek
 *   500  kegagalan server/database — detail internal tidak
 *        dibocorkan ke pengguna
 *
 * Controller sengaja tidak membaca superglobal ($_GET/$_POST)
 * dan tidak mencetak output sendiri: index()/store() menerima
 * array dan mengembalikan [status HTTP, body array]. Router
 * (menyusul bersama dokumentasi API, Day 26) yang menerjemahkan
 * permintaan HTTP menjadi panggilan ini dan mencetak hasilnya
 * lewat respondJson(). Pola ini membuat endpoint mudah diuji
 * tanpa server web (docs/testing.md, Day 28).
 *
 * Endpoint ubah & hapus (update/destroy) menyusul Day 24.
 */

namespace KasKu\Controllers;

use InvalidArgumentException;
use KasKu\Config\Database;
use KasKu\Models\Transaksi;
use RuntimeException;
use Throwable;

class TransaksiController
{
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
     * GET /api/transaksi — daftar transaksi dengan filter opsional.
     *
     * @param array<string, mixed> $query query string yang sudah
     *   diparsing router, mis. $_GET.
     * @return array{0: int, 1: array<string, mixed>}
     *   [status HTTP, body respons]
     */
    public function index(array $query = []): array
    {
        try {
            [$tipe, $kategoriId, $dari, $sampai] =
                $this->parseFilter($query);

            $data = $this->transaksi->all(
                tipe: $tipe,
                kategoriId: $kategoriId,
                dari: $dari,
                sampai: $sampai
            );
        } catch (InvalidArgumentException $e) {
            return $this->error(422, $e->getMessage());
        } catch (Throwable) {
            return $this->error(
                500,
                'Gagal mengambil daftar transaksi. Coba lagi nanti.'
            );
        }

        return [200, [
            'data' => $data,
            'meta' => ['total' => count($data)],
        ]];
    }

    /**
     * POST /api/transaksi — tambah transaksi baru.
     *
     * Validasi isi (jumlah positif, tipe cocok dengan kategori,
     * tanggal tidak di masa depan, dst.) seluruhnya milik model;
     * controller hanya meneruskan field yang dikenal supaya field
     * asing dari body tidak ikut tersimpan.
     *
     * @param array<string, mixed> $input body JSON yang sudah
     *   diparsing router (lihat parseJsonBody()).
     * @return array{0: int, 1: array<string, mixed>}
     *   [status HTTP, body respons]
     */
    public function store(array $input): array
    {
        $data = array_intersect_key($input, array_flip([
            'kategori_id', 'tipe', 'jumlah',
            'tanggal', 'deskripsi', 'catatan',
        ]));

        // kategori_id dari JSON bisa berupa string ("6") bila
        // dikirim form; model mengharapkan int.
        if (isset($data['kategori_id'])) {
            $data['kategori_id'] = (int) $data['kategori_id'];
        }

        try {
            $id = $this->transaksi->create($data);
            $dibuat = $this->transaksi->findById($id);
        } catch (InvalidArgumentException $e) {
            return $this->error(422, $e->getMessage());
        } catch (RuntimeException) {
            return $this->error(
                500,
                'Gagal menyimpan transaksi. Coba lagi nanti.'
            );
        } catch (Throwable) {
            return $this->error(
                500,
                'Gagal menyimpan transaksi. Coba lagi nanti.'
            );
        }

        return [201, ['data' => $dibuat]];
    }

    /**
     * Parsing body JSON mentah dari permintaan POST.
     *
     * Dipakai router: $input = TransaksiController::parseJsonBody(
     *     file_get_contents('php://input')
     * );
     *
     * @return array<string, mixed>
     * @throws InvalidArgumentException bila body kosong, bukan
     *   JSON valid, atau JSON-nya bukan objek — router
     *   menerjemahkannya menjadi respons 400.
     */
    public static function parseJsonBody(string $raw): array
    {
        if (trim($raw) === '') {
            throw new InvalidArgumentException(
                'Body permintaan kosong; kirim data transaksi '
                . 'sebagai JSON.'
            );
        }

        $parsed = json_decode($raw, true);
        if (!is_array($parsed) || array_is_list($parsed)) {
            throw new InvalidArgumentException(
                'Body permintaan harus berupa objek JSON.'
            );
        }

        return $parsed;
    }

    /**
     * Cetak hasil index()/store() sebagai respons JSON.
     *
     * Satu-satunya tempat controller menyentuh output HTTP;
     * dipanggil router setelah endpoint selesai.
     *
     * @param array{0: int, 1: array<string, mixed>} $hasil
     */
    public static function respondJson(array $hasil): void
    {
        [$status, $body] = $hasil;

        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(
            $body,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
        );
    }

    /**
     * Normalisasi filter query string menjadi argumen
     * Transaksi::all(). Nilai kosong dianggap tidak ada filter.
     *
     * `tahun`+`bulan` diterjemahkan menjadi rentang dari/sampai
     * sebulan penuh (filter per bulan/tahun, Day 13); bila
     * keduanya diberikan bersama dari/sampai, dari/sampai yang
     * dipakai karena lebih spesifik.
     *
     * @param array<string, mixed> $query
     * @return array{0: string|null, 1: int|null, 2: string|null, 3: string|null}
     *   [tipe, kategori_id, dari, sampai]
     * @throws InvalidArgumentException bila filter tidak valid
     *   (tipe asing, kategori_id bukan angka positif, bulan di
     *   luar 1-12, atau dari melewati sampai). Validasi format
     *   tanggalnya sendiri ditegakkan model.
     */
    private function parseFilter(array $query): array
    {
        $tipe = $this->queryString($query, 'tipe');
        if ($tipe !== null) {
            // Melempar InvalidArgumentException bila tidak valid.
            $this->transaksi->validasiTipe($tipe);
        }

        $kategoriId = null;
        $kategoriRaw = $this->queryString($query, 'kategori_id');
        if ($kategoriRaw !== null) {
            if (!ctype_digit($kategoriRaw) || (int) $kategoriRaw <= 0) {
                throw new InvalidArgumentException(
                    "kategori_id harus angka positif, bukan "
                    . "'{$kategoriRaw}'."
                );
            }
            $kategoriId = (int) $kategoriRaw;
        }

        $dari = $this->queryString($query, 'dari');
        $sampai = $this->queryString($query, 'sampai');

        if ($dari === null && $sampai === null) {
            [$dari, $sampai] = $this->parsePeriode($query);
        }

        if ($dari !== null && $sampai !== null && $dari > $sampai) {
            throw new InvalidArgumentException(
                "Tanggal 'dari' ({$dari}) tidak boleh melewati "
                . "'sampai' ({$sampai})."
            );
        }

        return [$tipe, $kategoriId, $dari, $sampai];
    }

    /**
     * Terjemahkan ?tahun=2026&bulan=12 menjadi rentang tanggal
     * sebulan penuh. Keduanya harus diberikan bersamaan.
     *
     * @param array<string, mixed> $query
     * @return array{0: string|null, 1: string|null} [dari, sampai]
     * @throws InvalidArgumentException bila hanya satu yang
     *   diberikan atau nilainya di luar rentang wajar.
     */
    private function parsePeriode(array $query): array
    {
        $tahunRaw = $this->queryString($query, 'tahun');
        $bulanRaw = $this->queryString($query, 'bulan');

        if ($tahunRaw === null && $bulanRaw === null) {
            return [null, null];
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

        $dari = sprintf('%04d-%02d-01', $tahun, $bulan);
        $sampai = date('Y-m-t', strtotime($dari));

        // Bulan berjalan: 'sampai' di masa depan tidak masalah
        // untuk filter (model hanya menolak tanggal transaksi di
        // masa depan, bukan batas filter) — tapi tetap dibatasi
        // hari ini supaya rentangnya masuk akal.
        $hariIni = date('Y-m-d');
        if ($sampai > $hariIni) {
            $sampai = $hariIni;
        }

        return [$dari, $sampai];
    }

    /**
     * Ambil satu nilai query string sebagai string non-kosong,
     * atau null bila tidak ada/kosong.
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
