/**
 * Konfigurasi Aplikasi Radar CPNS BGN 2026
 * -------------------------------------------------------------------------
 * Untuk mengaktifkan Mode Live (Google Sheets + Apps Script):
 * 1. Deploy gas/Code.gs sebagai Web App di Google Apps Script.
 * 2. Salin URL Web App (berakhiran /exec) ke APPS_SCRIPT_URL di bawah ini.
 * 3. Selama APPS_SCRIPT_URL kosong (''), aplikasi berjalan dalam Mode Demo
 *    menggunakan data simulasi + localStorage agar mudah dicoba.
 */
export const APP_CONFIG = {
  // Tempel URL Web App Google Apps Script di sini (misal: "https://script.google.com/macros/s/AKfycb.../exec")
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbxHjFtuu6Ju2Oy8oTsmM0f3SjZ4syh_Wn4Jt-R3eW53lB6uMQE8c18qlF43QoNQFaCscQ/exec',

  // Nama komunitas / grup Telegram (ditampilkan di header & petunjuk)
  TELEGRAM_GROUP_NAME: 'Pejuang CPNS BGN 2026',

  // Batas akhir pendaftaran resmi CPNS BGN 2026 (21 Desember 2026 23:59:59 WIB)
  REGISTRATION_DEADLINE: '2026-12-21T23:59:59+07:00',

  // Tanggal baseline data submit resmi SSCASN pada PDF
  OFFICIAL_DATA_DATE: '13 Desember 2026',

  // Durasi cache lokal di browser (detik) sebelum ambil ulang di latar belakang
  LOCAL_CACHE_TTL_SEC: 45,

  // Jumlah item per halaman pada tab Cari 509 Formasi
  PAGE_SIZE: 25,
};

export const PHASE_META = {
  FASE_1_PENDAFTARAN: {
    code: 'FASE_1_PENDAFTARAN',
    shortLabel: 'Fase 1',
    label: 'Pendaftaran dan Pemetaan Formasi',
    deadlineTitle: 'Batas Akhir Pendaftaran CPNS BGN: 21 Desember 2026, 23:59 WIB',
    deadlineIso: '2026-12-21T23:59:59+07:00',
    schedulePhase: 'Fase 1',
    closedText: 'Pendaftaran Ditutup',
  },
  FASE_2_ADMIN: {
    code: 'FASE_2_ADMIN',
    shortLabel: 'Fase 2',
    label: 'Seleksi Administrasi dan Masa Sanggah',
    deadlineTitle: 'Pengumuman Pasca Masa Sanggah Administrasi: 16 Januari 2027',
    deadlineIso: '2027-01-16T23:59:59+07:00',
    schedulePhase: 'Fase 2',
    closedText: 'Tahap Administrasi Selesai',
  },
  FASE_3_SKD: {
    code: 'FASE_3_SKD',
    shortLabel: 'Fase 3',
    label: 'Pelaksanaan dan Pengumuman SKD',
    deadlineTitle: 'Pengumuman Hasil SKD CPNS BGN: 07 Maret 2027',
    deadlineIso: '2027-03-07T23:59:59+07:00',
    schedulePhase: 'Fase 3',
    closedText: 'Tahap SKD Selesai',
  },
  FASE_4_SKB: {
    code: 'FASE_4_SKB',
    shortLabel: 'Fase 4',
    label: 'SKB, Integrasi Nilai Akhir, dan DRH',
    deadlineTitle: 'Pengumuman Hasil Akhir CPNS BGN: 20 April 2027',
    deadlineIso: '2027-04-20T23:59:59+07:00',
    schedulePhase: 'Fase 4',
    closedText: 'Hasil Akhir Diumumkan',
  },
};
