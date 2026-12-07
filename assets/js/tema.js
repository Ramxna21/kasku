/**
 * KasKu — Toggle tema terang/gelap
 * Day 21 (7 Desember 2026)
 *
 * Cara kerja:
 * - Pilihan pengguna disimpan di localStorage ('kasku-tema':
 *   'terang' | 'gelap') dan diterapkan sebagai atribut data-tema
 *   pada <html>; CSS (assets/css/style.css) menukar palet lewat
 *   atribut itu.
 * - Bila belum ada pilihan tersimpan, tema mengikuti preferensi
 *   sistem (prefers-color-scheme) dan ikut berubah bila preferensi
 *   itu berubah selama halaman dibuka.
 * - Tanpa JavaScript, CSS tetap memberi tema gelap otomatis lewat
 *   media query prefers-color-scheme yang sama.
 * - Tombol #tema-toggle membalik tema dan menyimpan pilihan;
 *   label dan aria-pressed diperbarui supaya pembaca layar tahu
 *   tema yang sedang aktif.
 */

(function () {
  'use strict';

  var KUNCI_PENYIMPANAN = 'kasku-tema';
  var TEMA_TERANG = 'terang';
  var TEMA_GELAP = 'gelap';

  var akar = document.documentElement;
  var tombol = document.getElementById('tema-toggle');
  var mediaGelap = window.matchMedia('(prefers-color-scheme: dark)');

  function temaSistem() {
    return mediaGelap.matches ? TEMA_GELAP : TEMA_TERANG;
  }

  function temaTersimpan() {
    try {
      var tersimpan = window.localStorage.getItem(KUNCI_PENYIMPANAN);
      return tersimpan === TEMA_GELAP || tersimpan === TEMA_TERANG
        ? tersimpan
        : null;
    } catch (e) {
      return null;
    }
  }

  function simpanTema(tema) {
    try {
      window.localStorage.setItem(KUNCI_PENYIMPANAN, tema);
    } catch (e) {
      /* Penyimpanan tidak tersedia (mis. mode privat yang ketat):
         tema tetap berlaku untuk sesi ini. */
    }
  }

  function terapkanTema(tema) {
    akar.setAttribute('data-tema', tema);
    if (!tombol) {
      return;
    }
    var gelap = tema === TEMA_GELAP;
    tombol.setAttribute('aria-pressed', gelap ? 'true' : 'false');
    tombol.setAttribute(
      'aria-label',
      gelap ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'
    );
    tombol.setAttribute(
      'title',
      gelap ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'
    );
  }

  function balikTema() {
    var temaBaru =
      akar.getAttribute('data-tema') === TEMA_GELAP
        ? TEMA_TERANG
        : TEMA_GELAP;
    terapkanTema(temaBaru);
    simpanTema(temaBaru);
  }

  /* Terapkan pilihan tersimpan, atau ikuti sistem bila belum ada. */
  terapkanTema(temaTersimpan() || temaSistem());

  /* Ikuti perubahan preferensi sistem selama belum ada pilihan
     tersimpan; sekali pengguna memilih, pilihannya yang menang. */
  function ikutiSistem(event) {
    if (temaTersimpan() === null) {
      terapkanTema(event.matches ? TEMA_GELAP : TEMA_TERANG);
    }
  }
  if (typeof mediaGelap.addEventListener === 'function') {
    mediaGelap.addEventListener('change', ikutiSistem);
  } else if (typeof mediaGelap.addListener === 'function') {
    mediaGelap.addListener(ikutiSistem);
  }

  if (tombol) {
    tombol.addEventListener('click', balikTema);
  }
})();
