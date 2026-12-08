<?php

declare(strict_types=1);

/**
 * KasKu — Konfigurasi Koneksi Database
 * Day 22 (8 Desember 2026)
 *
 * Satu-satunya tempat yang tahu cara tersambung ke database KasKu.
 * Model (backend/models/Transaksi.php, backend/models/Kategori.php)
 * dan controller (Minggu 4) tidak lagi membuat PDO sendiri — mereka
 * menerima koneksi dari sini:
 *
 *   $pdo = Database::connection();
 *   $transaksi = new Transaksi($pdo);
 *
 * Konfigurasi dibaca dari environment variable supaya kredensial
 * tidak ikut ter-commit ke repo; nilai bawaan di bawah hanya cocok
 * untuk pengembangan lokal (lihat database/schema.sql, Day 3).
 *
 *   DB_HOST      host MySQL/MariaDB            (bawaan: 127.0.0.1)
 *   DB_PORT      port MySQL/MariaDB            (bawaan: 3306)
 *   DB_NAME      nama database                 (bawaan: kasku)
 *   DB_USER      user database                 (bawaan: root)
 *   DB_PASS      password database             (bawaan: kosong)
 *   DB_CHARSET   charset koneksi               (bawaan: utf8mb4)
 *   DB_TIMEZONE  zona waktu sesi SQL           (bawaan: +07:00, WIB)
 *
 * Contoh pemakaian di server:
 *   DB_HOST=localhost DB_NAME=kasku DB_USER=kasku DB_PASS=rahasia \
 *       php -S localhost:8000
 *
 * Dipakai oleh: backend/controllers/TransaksiController.php (Day 23-24)
 * dan backend/controllers/LaporanController.php (Day 25).
 */

namespace KasKu\Config;

use PDO;
use PDOException;
use RuntimeException;

class Database
{
    /** @var PDO|null koneksi yang dipakai ulang selama satu request. */
    private static ?PDO $connection = null;

    /**
     * Ambil koneksi PDO ke database KasKu.
     *
     * Koneksi dibuat sekali lalu dipakai ulang (singleton per request),
     * supaya model dan controller yang berbeda berbagi satu koneksi
     * yang sama — termasuk di dalam transaksi database.
     *
     * @param array<string, mixed> $config override konfigurasi,
     *   kuncinya sama dengan nama environment variable tanpa awalan
     *   "DB_" dan huruf kecil, mis. ['host' => 'localhost'].
     *   Dipakai terutama oleh pengujian (docs/testing.md, Day 28).
     *
     * @throws RuntimeException bila koneksi gagal — pesan error PDO
     *   tidak dibocorkan apa adanya supaya detail server (host, user)
     *   tidak ikut tampil ke pengguna.
     */
    public static function connection(array $config = []): PDO
    {
        if (self::$connection === null) {
            self::$connection = self::createConnection($config);
        }

        return self::$connection;
    }

    /**
     * Buat koneksi PDO baru dari konfigurasi.
     *
     * Selalu koneksi baru — dipakai connection() untuk koneksi yang
     * dipakai ulang, dan oleh pengujian yang butuh koneksi terpisah.
     */
    public static function createConnection(array $config = []): PDO
    {
        $config = array_merge(self::defaultConfig(), $config);

        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=%s',
            $config['host'],
            $config['port'],
            $config['name'],
            $config['charset']
        );

        try {
            $pdo = new PDO($dsn, $config['user'], $config['pass'], [
                // Lempar exception saat query gagal, jangan diam-diam
                // mengembalikan false — model mengandalkan ini.
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                // Baris hasil query berbentuk array asosiatif, sesuai
                // yang dipakai model (PDO::FETCH_ASSOC).
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                // Pakai prepared statement asli dari server, bukan
                // emulasi PHP — lebih aman dari SQL injection.
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);

            // Samakan zona waktu sesi dengan WIB supaya kolom
            // TIMESTAMP (created_at, updated_at) tercatat dalam
            // waktu yang sama dengan tanggal transaksi.
            $pdo->exec(
                "SET time_zone = '" . $config['timezone'] . "'"
            );
        } catch (PDOException $e) {
            throw new RuntimeException(
                'Tidak dapat terhubung ke database KasKu '
                . "({$config['host']}:{$config['port']}/{$config['name']}). "
                . 'Periksa konfigurasi database dan pastikan server '
                . 'MySQL/MariaDB berjalan, lalu jalankan '
                . 'database/schema.sql bila database belum dibuat.',
                0,
                $e
            );
        }

        return $pdo;
    }

    /**
     * Cek cepat apakah database bisa dijangkau.
     *
     * Dipakai halaman status/pengujian (docs/testing.md, Day 28):
     * mengembalikan true bila query sederhana berhasil, dan false
     * bila koneksi gagal — tanpa melempar exception.
     */
    public static function testConnection(array $config = []): bool
    {
        try {
            self::createConnection($config)->query('SELECT 1');
        } catch (RuntimeException | PDOException) {
            return false;
        }

        return true;
    }

    /**
     * Buang koneksi yang dipakai ulang.
     *
     * Dipakai terutama oleh pengujian supaya tiap pengujian mulai
     * dari koneksi baru; di pemakaian normal tidak perlu dipanggil.
     */
    public static function resetConnection(): void
    {
        self::$connection = null;
    }

    /**
     * Konfigurasi dari environment variable, dengan nilai bawaan
     * untuk pengembangan lokal.
     *
     * @return array{host: string, port: int, name: string, user: string, pass: string, charset: string, timezone: string}
     */
    public static function defaultConfig(): array
    {
        return [
            'host'     => self::env('DB_HOST', '127.0.0.1'),
            'port'     => (int) self::env('DB_PORT', '3306'),
            // Nama database mengikuti database/schema.sql (Day 3).
            'name'     => self::env('DB_NAME', 'kasku'),
            'user'     => self::env('DB_USER', 'root'),
            'pass'     => self::env('DB_PASS', ''),
            // utf8mb4 mengikuti skema — perlu untuk emoji ikon kategori.
            'charset'  => self::env('DB_CHARSET', 'utf8mb4'),
            'timezone' => self::env('DB_TIMEZONE', '+07:00'),
        ];
    }

    /**
     * Baca satu environment variable.
     *
     * getenv() dipakai supaya nilai yang diset lewat shell, file
     * .env yang dimuat server, maupun $_ENV semuanya terbaca.
     */
    private static function env(string $key, string $default): string
    {
        $value = getenv($key);
        if ($value === false || $value === '') {
            $value = $_ENV[$key] ?? $_SERVER[$key] ?? null;
        }

        return $value === null || $value === '' ? $default : (string) $value;
    }
}
