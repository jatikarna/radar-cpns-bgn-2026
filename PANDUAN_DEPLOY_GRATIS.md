# Panduan Deploy 100% Gratis (Rp0) — Radar CPNS BGN 2026

Panduan ini disusun langkah demi langkah untuk menyalakan **Frontend Web / Telegram Mini App + Google Sheets + Bot Telegram** tanpa biaya server dan tanpa kartu kredit, siap menampung grup Telegram beranggotakan ~5.000 orang.

---

## Langkah 1: Siapkan Database Google Sheets & Apps Script (± 5 Menit)

1. Buka [Google Sheets](https://sheets.google.com) dan buat spreadsheet baru, beri nama misalnya **`DB CPNS BGN 2026`**.
2. Di menu atas, klik **Extensions → Apps Script**.
3. Hapus isi file `Code.gs` bawaan, lalu salin seluruh isi file [`gas/Code.gs`](gas/Code.gs) ke dalamnya.
4. Klik tombol **+** di sebelah kiri menu *Files* → pilih **Script** → beri nama `formasi_ringkas` (menjadi `formasi_ringkas.gs`). Salin seluruh isi [`gas/formasi_ringkas.gs`](gas/formasi_ringkas.gs) ke file tersebut, lalu tekan **Ctrl+S** (Save).
5. Pilih fungsi **`setupSpreadsheet`** pada dropdown fungsi di toolbar atas Apps Script, lalu klik **Run** (izinkan akses saat Google meminta persetujuan *Review permissions* → *Advanced* → *Go to ...*).
   - Cek spreadsheet Anda: otomatis terbentuk 3 tab: **`Pendaftar`**, **`Formasi_Resmi`** (berisi 509 formasi lengkap), dan **`Config`**.
6. Klik tombol biru **Deploy → New deployment**:
   - **Select type:** Web app
   - **Description:** `Radar BGN 2026 v1`
   - **Execute as:** `Me` *(email Anda)*
   - **Who has access:** `Anyone` *(agar anggota grup Telegram bisa mengakses tanpa login Google)*
   - Klik **Deploy**, lalu salin **Web app URL** yang berakhiran `/exec`.

---

## Langkah 2: Hubungkan Frontend ke Google Sheets & Deploy Web Gratis (± 3 Menit)

1. Buka file [`js/config.js`](js/config.js) dan tempel **Web app URL** pada baris `APPS_SCRIPT_URL`:
   ```js
   APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycb.../exec',
   ```
2. Deploy folder proyek ini secara gratis (pilih salah satu):
   - **Opsi A — Cloudflare Pages (Paling Cepat, Drag & Drop):**
     1. Daftar/login gratis di [dash.cloudflare.com](https://dash.cloudflare.com).
     2. Masuk ke **Workers & Pages → Create → Pages → Direct Upload**.
     3. Upload seluruh isi folder proyek (`index.html`, `css/`, `js/`, `data/` — *tanpa* folder `gas/` dan `scripts/` atau boleh ikut, tidak masalah).
     4. Anda langsung mendapat link HTTPS gratis, misal `https://radar-bgn-2026.pages.dev`.
   - **Opsi B — GitHub Pages:**
     1. Buat repository publik di GitHub, upload `index.html`, `css/`, `js/`, `data/`.
     2. Masuk ke **Settings → Pages → Deploy from branch `main`**.

---

## Langkah 3: Pasang Bot & Mini App di Grup Telegram (± 5 Menit)

1. Buka `@BotFather` di Telegram, ketik `/newbot`, beri nama (misal `Radar CPNS BGN 2026`) dan username (misal `RadarBGN2026Bot`). Salin **Bot Token** yang diberikan.
2. Untuk mengaktifkan **Telegram Mini App** (tampilan aplikasi di dalam Telegram + deteksi User ID otomatis):
   - Ketik `/newapp` di `@BotFather` → pilih bot Anda → masukkan judul, deskripsi, foto/ikon, dan tempel **URL Cloudflare/GitHub Pages** Anda → beri *short name* (misal `radar`).
   - Ketik `/setmenubutton` di `@BotFather` → pilih bot Anda → tempel URL Web Anda agar tombol **"Buka Radar"** muncul di chat bot.
   - Link Mini App langsung untuk dibagikan/di-pin di grup akan berbentuk: `https://t.me/RadarBGN2026Bot/radar`.
3. Hubungkan **Webhook Bot** agar perintah `/start`, `/rekap`, dan `/cek <kota>` berjalan di grup **tanpa perlu sewa VPS**:
   - Kembali ke editor Google Apps Script → klik ikon roda gigi **Project Settings** di kiri → gulir ke **Script Properties → Add script property**:
     - `TELEGRAM_BOT_TOKEN` = *(token dari @BotFather)*
     - `WEBAPP_URL` = *(URL Web App Google Apps Script `/exec`)*
     - `FRONTEND_URL` = *(link Mini App `https://t.me/RadarBGN2026Bot/radar` atau URL web Anda)*
   - Kembali ke tab **Editor**, pilih fungsi **`setTelegramWebhook`**, lalu klik **Run**.
4. Masukkan bot ke grup Telegram CPNS BGN 2026, lalu **Pin pesan** berisi link Mini App `https://t.me/RadarBGN2026Bot/radar` dan contoh perintah `/cek` atau `/rekap`.

---

## Langkah 4: Cara Admin Memperbarui Data Submit Resmi SSCASN

Sebelum pendaftaran ditutup pada **21 Desember 2026**, BKN/BGN biasanya merilis pembaruan jumlah pelamar per formasi. Anda **tidak perlu mengubah kode apa pun**:
1. Buka Google Sheet **`DB CPNS BGN 2026`** → tab **`Formasi_Resmi`**.
2. Perbarui kolom `submit_resmi` dan `rasio_keketatan` sesuai rilis resmi terbaru.
3. Ubah tanggal pada tab **`Config`** baris `tanggal_data_resmi` (misal `18 Desember 2026`).
4. Maksimal 60 detik kemudian, seluruh peserta di aplikasi web dan bot `/cek` otomatis melihat angka terbaru!

---

## Tips Keamanan & Ketahanan untuk ~5.000 Anggota

- **Kenapa tidak tembus limit Google?** Pencarian 509 formasi dan filter 72 jurusan berjalan 100% di HP peserta (`data/formasi_bgn_2026.json`). Endpoint `/summary` di-cache 60 detik di server Apps Script (`CacheService`) dan 45 detik di browser (`localStorage`), sehingga 5.000 anggota yang membuka dashboard bersamaan tidak membebani Sheet.
- **Privasi Terjaga:** Email, NIK, atau data sensitif tidak pernah diminta. Yang disimpan hanya Nama Tampilan/Inisial, pilihan formasi, status daftar, dan (opsional) username Telegram jika peserta mencentang izin tampil.
