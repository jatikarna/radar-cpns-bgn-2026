# Radar CPNS BGN 2026

Aplikasi web & Telegram Mini App **100% gratis (Rp0)** untuk memetakan sebaran pelamar komunitas grup Telegram pada seleksi **CPNS Badan Gizi Nasional (BGN) Tahun Anggaran 2026** (Pengumuman `001/PANSELNAS.BGN/XI/2026`), lengkap dengan persiapan pemeringkatan **SKD dan SKB** per jenis kebutuhan dan unit penempatan.

## Fitur Utama (Fase 1 & Fondasi Fase 2–4)

1. **Master Data Resmi 509 Formasi BGN 2026 (`data/formasi_bgn_2026.json`):**
   - Diekstrak langsung dari dokumen resmi BGN: **15 Jabatan**, **509 Unit Penempatan**, **1.618 Alokasi**, baseline **21.660 Submit Resmi** (per 13 Desember 2026), dan **72 Kualifikasi Pendidikan**.
   - Pemetaan otomatis kuota khusus: **16 Cum Laude**, **33 Disabilitas**, dan **6 Putra/Putri Papua** (KPPG Kelas I Papua).
2. **Dashboard Ringkasan & Hitung Mundur:**
   - Countdown ke penutupan pendaftaran **21 Desember 2026, 23:59 WIB**.
   - Statistik total alokasi, submit resmi SSCASN, jumlah terdata di grup, grafik sebaran 15 jabatan, Top 10 Paling Ketat, Top 10 Peluang Terlonggar, dan linimasa seleksi 2026–2027.
3. **Pencarian Cerdas 509 Formasi:**
   - Filter instan berdasarkan **Kualifikasi Pendidikan (S-1/D-IV)**, **Jabatan**, **Kategori Unit** (*Kantor Pusat / KPPG Kelas I / KPPG Kelas II*), **Kuota Khusus**, dan urutan rasio keketatan/ramai grup.
   - Modal detail menampilkan seluruh jurusan yang diterima serta daftar anggota grup yang terdata di formasi tersebut.
4. **Input / Update Data Sukarela (< 30 Detik):**
   - Identitas otomatis via Telegram Mini App (`tg_<user_id>`) atau kode lokal browser (`web_<id>`), mencegah spam duplikat (1 akun = 1 profil) dan memudahkan pembaruan di fase berikutnya.
   - Mendukung pilihan **SKD 2026** maupun **SKD TA 2024** (langsung bisa input skor TWK/TIU/TKP).
5. **Peringkat Komunitas & Kalkulator Simulasi SKD/SKB:**
   - Evaluasi Passing Grade otomatis untuk 4 jenis kebutuhan (Umum, Disabilitas, Putra/Putri Papua, Cum Laude).
   - Urutan *tie-breaker* standar BKN (`Lulus PG → Total → TKP → TIU → TWK`) + penanda **Zona Aman 3× Alokasi ke SKB**.
   - Kalkulator simulasi integrasi **SKD (40%) + SKB (60%)** untuk skema 80 maupun 100 soal SKB CAT serta opsi SKB Non-CAT.
6. **Backend Google Sheets + Bot Telegram Tanpa VPS (`gas/Code.gs`):**
   - Menggunakan `CacheService` (TTL 60 detik + auto-chunking) dan `LockService` agar tetap stabil untuk ~5.000 anggota grup.
   - Bot webhook bawaan mendukung `/start`, `/rekap`, dan `/cek <kata_kunci>`.

## Struktur Proyek

```text
cpns-bgn-2026-tracker/
├── index.html                  # Halaman utama (Web App & Telegram Mini App)
├── css/styles.css              # Desain responsif mobile-first
├── js/
│   ├── config.js               # URL Google Apps Script & konfigurasi tanggal
│   ├── skd-rules.js            # Aturan PG, tie-breaker, dan integrasi SKD+SKB
│   ├── api.js                  # Client Apps Script + Mode Demo otomatis
│   └── app.js                  # Logika antarmuka & interaksi pengguna
├── data/
│   └── formasi_bgn_2026.json   # Master 509 formasi resmi hasil ekstraksi PDF
├── gas/
│   ├── Code.gs                 # Backend Google Apps Script + Bot Webhook
│   └── formasi_ringkas.gs      # Data ringkas 509 formasi untuk Apps Script
├── scripts/
│   └── extract_formasi.py      # Script ekstraksi & verifikasi PDF -> JSON/GS
├── tests/
│   └── test_skd_rules.mjs      # Unit test aturan CPNS BGN 2026
└── PANDUAN_DEPLOY_GRATIS.md    # Langkah deploy Rp0 ke Sheets + Cloudflare/GitHub + Telegram
```

## Uji Coba Cepat di Komputer Lokal

Karena memakai ES Modules (`<script type="module">`), jalankan lewat server HTTP lokal (bukan double-click `file://`):

```bash
python -m http.server 8080
```

Lalu buka `http://localhost:8080` di browser. Selama `APPS_SCRIPT_URL` di [`js/config.js`](js/config.js) masih kosong, aplikasi berjalan otomatis dalam **Mode Demo** dengan data simulasi lengkap.
Untuk menghubungkan ke Google Sheets & grup Telegram secara gratis, ikuti [`PANDUAN_DEPLOY_GRATIS.md`](PANDUAN_DEPLOY_GRATIS.md).
