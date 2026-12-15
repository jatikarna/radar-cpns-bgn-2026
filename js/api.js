import { APP_CONFIG, PHASE_META } from './config.js';
import { evaluatePassingGrade, calculateFinalIntegration, normalizeStatusDaftar } from './skd-rules.js';

const STORAGE_KEYS = {
  DEVICE_KEY: 'bgn2026_web_user_key_v1',
  SUMMARY_CACHE: 'bgn2026_summary_cache_v1',
  DEMO_SELF: 'bgn2026_demo_self_profile_v1',
  DEMO_PHASE: 'bgn2026_demo_phase_v1',
};

export function getDemoPhase() {
  const saved = localStorage.getItem(STORAGE_KEYS.DEMO_PHASE);
  return saved && PHASE_META[saved] ? saved : 'FASE_1_PENDAFTARAN';
}

export function setDemoPhase(phaseCode) {
  const valid = PHASE_META[phaseCode] ? phaseCode : 'FASE_1_PENDAFTARAN';
  localStorage.setItem(STORAGE_KEYS.DEMO_PHASE, valid);
  return valid;
}

function seedFinalScore(twk, tiu, tkp, skbCat, skbSoalCount = 100, skbNonCat = null) {
  return calculateFinalIntegration({
    twk,
    tiu,
    tkp,
    skbCatRaw: skbCat,
    skbSoalCount,
    skbNonCatScore: skbNonCat,
    skbCatWeight: skbNonCat !== null ? 0.7 : 1.0,
  }).finalScore;
}

const DEMO_SEED_PENDAFTAR = [
  {
    nama_tampilan: 'Rizky A.',
    username_public: '@rizky_asn',
    jenis_kebutuhan: 'umum',
    formasi_no: 473,
    jabatan: 'Penelaah Teknis Kebijakan',
    unit_penempatan: 'Sekretariat Utama - Biro Pengelolaan Barang Milik Negara dan Pengadaan Barang dan Jasa',
    kualifikasi: 'S-1 MANAJEMEN',
    domisili_provinsi: 'DKI Jakarta',
    status_daftar: 'sudah_submit_sebelum_13',
    sumber_skd: 'skd_2024',
    status_admin: 'MS',
    twk: 115,
    tiu: 145,
    tkp: 196,
    total_skd: 456,
    status_pg_skd: 'LULUS PG',
    skb_soal_count: 100,
    skb_cat: 410,
    skb_non_cat: null,
    nilai_akhir: seedFinalScore(115, 145, 196, 410, 100),
    verifikasi_status: 'VERIFIED',
    updated_at: '2026-12-14T06:10:00Z',
  },
  {
    nama_tampilan: 'Nadia K.',
    username_public: '',
    jenis_kebutuhan: 'umum',
    formasi_no: 473,
    jabatan: 'Penelaah Teknis Kebijakan',
    unit_penempatan: 'Sekretariat Utama - Biro Pengelolaan Barang Milik Negara dan Pengadaan Barang dan Jasa',
    kualifikasi: 'S-1 AKUNTANSI',
    domisili_provinsi: 'Jawa Barat',
    status_daftar: 'sudah_submit_setelah_13',
    sumber_skd: 'skd_2026',
    status_admin: 'MS',
    twk: 105,
    tiu: 140,
    tkp: 194,
    total_skd: 439,
    status_pg_skd: 'LULUS PG',
    skb_soal_count: 100,
    skb_cat: 425,
    skb_non_cat: null,
    nilai_akhir: seedFinalScore(105, 140, 194, 425, 100),
    verifikasi_status: 'VERIFIED',
    updated_at: '2026-12-14T05:30:00Z',
  },
  {
    nama_tampilan: 'Pejuang Gizi #08',
    username_public: '',
    jenis_kebutuhan: 'umum',
    formasi_no: 473,
    jabatan: 'Penelaah Teknis Kebijakan',
    unit_penempatan: 'Sekretariat Utama - Biro Pengelolaan Barang Milik Negara dan Pengadaan Barang dan Jasa',
    kualifikasi: 'S-1 TEKNIK SIPIL',
    domisili_provinsi: 'Banten',
    status_daftar: 'rencana',
    sumber_skd: 'skd_2024',
    status_admin: 'SANGGAH',
    twk: 105,
    tiu: 135,
    tkp: 192,
    total_skd: 432,
    status_pg_skd: 'LULUS PG',
    skb_soal_count: 100,
    skb_cat: null,
    skb_non_cat: null,
    nilai_akhir: null,
    verifikasi_status: 'SELF',
    updated_at: '2026-12-14T04:15:00Z',
  },
  {
    nama_tampilan: 'Bagas T.',
    username_public: '',
    jenis_kebutuhan: 'umum',
    formasi_no: 473,
    jabatan: 'Penelaah Teknis Kebijakan',
    unit_penempatan: 'Sekretariat Utama - Biro Pengelolaan Barang Milik Negara dan Pengadaan Barang dan Jasa',
    kualifikasi: 'S-1 EKONOMI',
    domisili_provinsi: 'Jawa Timur',
    status_daftar: 'sudah_submit_sebelum_13',
    sumber_skd: 'skd_2026',
    status_admin: 'TMS',
    twk: 95,
    tiu: 120,
    tkp: 185,
    total_skd: 400,
    status_pg_skd: 'LULUS PG',
    skb_soal_count: 100,
    skb_cat: null,
    skb_non_cat: null,
    nilai_akhir: null,
    verifikasi_status: 'SELF',
    updated_at: '2026-12-14T03:40:00Z',
  },
  {
    nama_tampilan: 'Fajar S.',
    username_public: '@fajar_it',
    jenis_kebutuhan: 'umum',
    formasi_no: 506,
    jabatan: 'Pranata Komputer Ahli Pertama',
    unit_penempatan: 'Pusat Data dan Sistem Informasi',
    kualifikasi: 'S-1 INFORMATIKA',
    domisili_provinsi: 'Jawa Tengah',
    status_daftar: 'sudah_submit_sebelum_13',
    sumber_skd: 'skd_2024',
    status_admin: 'MS',
    twk: 110,
    tiu: 155,
    tkp: 195,
    total_skd: 460,
    status_pg_skd: 'LULUS PG',
    skb_soal_count: 100,
    skb_cat: 430,
    skb_non_cat: 88,
    nilai_akhir: seedFinalScore(110, 155, 195, 430, 100, 88),
    verifikasi_status: 'VERIFIED',
    updated_at: '2026-12-14T03:00:00Z',
  },
  {
    nama_tampilan: 'Siti M.',
    username_public: '',
    jenis_kebutuhan: 'umum',
    formasi_no: 506,
    jabatan: 'Pranata Komputer Ahli Pertama',
    unit_penempatan: 'Pusat Data dan Sistem Informasi',
    kualifikasi: 'S-1 SISTEM INFORMASI',
    domisili_provinsi: 'DI Yogyakarta',
    status_daftar: 'sudah_submit_setelah_13',
    sumber_skd: 'skd_2026',
    status_admin: 'MS',
    twk: null,
    tiu: null,
    tkp: null,
    total_skd: null,
    status_pg_skd: '',
    skb_soal_count: 100,
    skb_cat: null,
    skb_non_cat: null,
    nilai_akhir: null,
    verifikasi_status: 'SELF',
    updated_at: '2026-12-14T02:20:00Z',
  },
  {
    nama_tampilan: 'Andi W.',
    username_public: '@andiw_audit',
    jenis_kebutuhan: 'umum',
    formasi_no: 26,
    jabatan: 'Auditor Ahli Pertama',
    unit_penempatan: 'Inspektorat Utama - Inspektorat III',
    kualifikasi: 'S-1 AKUNTANSI',
    domisili_provinsi: 'Sulawesi Selatan',
    status_daftar: 'sudah_submit_sebelum_13',
    sumber_skd: 'skd_2024',
    status_admin: 'MS',
    twk: 100,
    tiu: 140,
    tkp: 198,
    total_skd: 438,
    status_pg_skd: 'LULUS PG',
    skb_soal_count: 100,
    skb_cat: 395,
    skb_non_cat: null,
    nilai_akhir: seedFinalScore(100, 140, 198, 395, 100),
    verifikasi_status: 'VERIFIED',
    updated_at: '2026-12-14T01:10:00Z',
  },
  {
    nama_tampilan: 'Dina P.',
    username_public: '',
    jenis_kebutuhan: 'cum_laude',
    formasi_no: 1,
    jabatan: 'Analis Hukum Ahli Pertama',
    unit_penempatan: 'Sekretariat Utama - Biro Hukum dan Hubungan Masyarakat',
    kualifikasi: 'S-1 HUKUM',
    domisili_provinsi: 'DKI Jakarta',
    status_daftar: 'sudah_submit_sebelum_13',
    sumber_skd: 'skd_2024',
    status_admin: 'MS',
    twk: 110,
    tiu: 145,
    tkp: 189,
    total_skd: 444,
    status_pg_skd: 'LULUS PG',
    skb_soal_count: 100,
    skb_cat: 405,
    skb_non_cat: null,
    nilai_akhir: seedFinalScore(110, 145, 189, 405, 100),
    verifikasi_status: 'VERIFIED',
    updated_at: '2026-12-13T23:45:00Z',
  },
  {
    nama_tampilan: 'Budi H.',
    username_public: '',
    jenis_kebutuhan: 'umum',
    formasi_no: 40,
    jabatan: 'Penelaah Teknis Kebijakan',
    unit_penempatan: 'KPPG Kelas I Bali - Bidang Pemantauan dan Pelaporan Pelayanan Pemenuhan Gizi',
    kualifikasi: 'S-1 GIZI',
    domisili_provinsi: 'Bali',
    status_daftar: 'rencana',
    sumber_skd: 'skd_2026',
    status_admin: 'BELUM',
    twk: null,
    tiu: null,
    tkp: null,
    total_skd: null,
    status_pg_skd: '',
    skb_soal_count: 100,
    skb_cat: null,
    skb_non_cat: null,
    nilai_akhir: null,
    verifikasi_status: 'SELF',
    updated_at: '2026-12-13T22:10:00Z',
  },
];

export function isLiveMode() {
  return Boolean(APP_CONFIG.APPS_SCRIPT_URL && APP_CONFIG.APPS_SCRIPT_URL.trim().startsWith('http'));
}

/**
 * Mengambil identitas pengguna dari Telegram WebApp jika ada,
 * atau fallback kode unik browser (localStorage).
 */
export function getIdentity() {
  const tg = window.Telegram && window.Telegram.WebApp;
  const tgUser = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;

  if (tgUser && tgUser.id) {
    const fullName = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ').trim();
    return {
      source: 'telegram',
      user_key: `tg_${tgUser.id}`,
      telegram_id: String(tgUser.id),
      username_tg: tgUser.username || '',
      default_name: fullName || tgUser.username || `User #${String(tgUser.id).slice(-4)}`,
      tg_init_data: tg.initData || '',
    };
  }

  let webKey = localStorage.getItem(STORAGE_KEYS.DEVICE_KEY);
  if (!webKey) {
    const rand = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    webKey = `web_${rand}`;
    localStorage.setItem(STORAGE_KEYS.DEVICE_KEY, webKey);
  }

  return {
    source: 'browser',
    user_key: webKey,
    telegram_id: '',
    username_tg: '',
    default_name: '',
    tg_init_data: '',
  };
}

function buildDemoSummary() {
  const savedSelfRaw = localStorage.getItem(STORAGE_KEYS.DEMO_SELF);
  const pendaftar = [...DEMO_SEED_PENDAFTAR];
  let selfProfile = null;

  if (savedSelfRaw) {
    try {
      selfProfile = JSON.parse(savedSelfRaw);
      if (selfProfile && selfProfile.formasi_no) {
        pendaftar.unshift({ ...selfProfile, is_self: true });
      }
    } catch {
      selfProfile = null;
    }
  }

  const agregasi = {};
  const statusSummary = {
    ms: 0,
    sanggah: 0,
    tms: 0,
    belum: 0,
    submit_sebelum_13: 0,
    submit_setelah_13: 0,
    with_skd: 0,
    lulus_pg: 0,
    with_skb: 0,
  };

  for (const p of pendaftar) {
    const key = String(p.formasi_no);
    if (!agregasi[key]) {
      agregasi[key] = {
        total: 0,
        sudah_submit: 0,
        submit_sebelum_13: 0,
        submit_setelah_13: 0,
        rencana: 0,
        skd_2024: 0,
        with_skd: 0,
        lulus_pg: 0,
        with_skb: 0,
        by_kebutuhan: { umum: 0, disabilitas: 0, papua: 0, cum_laude: 0 },
        by_admin: { BELUM: 0, MS: 0, SANGGAH: 0, TMS: 0 },
      };
    }
    agregasi[key].total += 1;
    const normStatus = normalizeStatusDaftar(p.status_daftar) || 'rencana';
    if (normStatus === 'sudah_submit_sebelum_13') {
      agregasi[key].submit_sebelum_13 += 1;
      agregasi[key].sudah_submit += 1;
      statusSummary.submit_sebelum_13 += 1;
    } else if (normStatus === 'sudah_submit_setelah_13') {
      agregasi[key].submit_setelah_13 += 1;
      agregasi[key].sudah_submit += 1;
      statusSummary.submit_setelah_13 += 1;
    } else {
      agregasi[key].rencana += 1;
    }
    if (p.sumber_skd === 'skd_2024') agregasi[key].skd_2024 += 1;
    if (typeof agregasi[key].by_kebutuhan[p.jenis_kebutuhan] === 'number') {
      agregasi[key].by_kebutuhan[p.jenis_kebutuhan] += 1;
    }

    const adminCode = ['BELUM', 'MS', 'SANGGAH', 'TMS'].includes(p.status_admin) ? p.status_admin : 'BELUM';
    agregasi[key].by_admin[adminCode] += 1;
    if (adminCode === 'MS') statusSummary.ms += 1;
    else if (adminCode === 'SANGGAH') statusSummary.sanggah += 1;
    else if (adminCode === 'TMS') statusSummary.tms += 1;
    else statusSummary.belum += 1;

    if (p.total_skd !== null && p.total_skd !== '' && p.total_skd !== undefined) {
      agregasi[key].with_skd += 1;
      statusSummary.with_skd += 1;
      if (p.status_pg_skd === 'LULUS PG') {
        agregasi[key].lulus_pg += 1;
        statusSummary.lulus_pg += 1;
      }
    }
    if (p.skb_cat !== null && p.skb_cat !== '' && p.skb_cat !== undefined) {
      agregasi[key].with_skb += 1;
      statusSummary.with_skb += 1;
    }
  }

  return {
    ok: true,
    mode: 'demo',
    generated_at: new Date().toISOString(),
    config: {
      tanggal_data_resmi: APP_CONFIG.OFFICIAL_DATA_DATE,
      fase_aktif: getDemoPhase(),
      bobot_skd: '0.4',
      bobot_skb: '0.6',
    },
    total_terdata: pendaftar.length,
    status_summary: statusSummary,
    agregasi,
    pendaftar,
    official_overrides: {},
    demo_self: selfProfile,
  };
}

export async function fetchSummary({ forceRefresh = false } = {}) {
  if (!isLiveMode()) {
    return buildDemoSummary();
  }

  if (!forceRefresh) {
    const cachedRaw = localStorage.getItem(STORAGE_KEYS.SUMMARY_CACHE);
    if (cachedRaw) {
      try {
        const cached = JSON.parse(cachedRaw);
        const ageSec = (Date.now() - cached.savedAt) / 1000;
        if (ageSec < APP_CONFIG.LOCAL_CACHE_TTL_SEC && cached.data) {
          return cached.data;
        }
      } catch {
        // ignore invalid cache
      }
    }
  }

  const url = `${APP_CONFIG.APPS_SCRIPT_URL}?action=summary&_t=${Date.now()}`;
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Gagal memuat data server (HTTP ${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Respons server tidak valid.');
  }

  try {
    localStorage.setItem(
      STORAGE_KEYS.SUMMARY_CACHE,
      JSON.stringify({ savedAt: Date.now(), data })
    );
  } catch {
    // ignore storage quota issue
  }

  return data;
}

export async function fetchMyProfile(userKey) {
  if (!isLiveMode()) {
    const raw = localStorage.getItem(STORAGE_KEYS.DEMO_SELF);
    return raw ? JSON.parse(raw) : null;
  }

  const url = `${APP_CONFIG.APPS_SCRIPT_URL}?action=me&user_key=${encodeURIComponent(userKey)}&_t=${Date.now()}`;
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) return null;
  const data = await res.json();
  return data.ok ? data.profile : null;
}

export async function submitProfile(payload) {
  if (!isLiveMode()) {
    let twk = payload.twk !== '' && payload.twk !== null && payload.twk !== undefined ? Number(payload.twk) : null;
    let tiu = payload.tiu !== '' && payload.tiu !== null && payload.tiu !== undefined ? Number(payload.tiu) : null;
    let tkp = payload.tkp !== '' && payload.tkp !== null && payload.tkp !== undefined ? Number(payload.tkp) : null;
    let totalSkd = null;
    let statusPg = '';

    if (twk !== null && tiu !== null && tkp !== null) {
      const pg = evaluatePassingGrade(payload.jenis_kebutuhan, twk, tiu, tkp);
      totalSkd = pg.total;
      statusPg = pg.passed ? 'LULUS PG' : 'TIDAK LULUS PG';
    }

    const skbSoalCount = Number(payload.skb_soal_count) === 80 ? 80 : 100;
    const skbCat = payload.skb_cat !== '' && payload.skb_cat !== null && payload.skb_cat !== undefined ? Number(payload.skb_cat) : null;
    const skbNonCat = payload.skb_non_cat !== '' && payload.skb_non_cat !== null && payload.skb_non_cat !== undefined ? Number(payload.skb_non_cat) : null;
    let nilaiAkhir = null;

    if (totalSkd !== null && skbCat !== null) {
      nilaiAkhir = calculateFinalIntegration({
        twk,
        tiu,
        tkp,
        skbCatRaw: skbCat,
        skbSoalCount,
        skbNonCatScore: skbNonCat,
        skbCatWeight: skbNonCat !== null ? 0.7 : 1.0,
      }).finalScore;
    }

    const saved = {
      user_key: payload.user_key,
      nama_tampilan: payload.nama_tampilan,
      show_username: Boolean(payload.show_username),
      username_tg: payload.username_tg || '',
      username_public: payload.show_username && payload.username_tg ? `@${payload.username_tg.replace(/^@/, '')}` : '',
      jenis_kebutuhan: payload.jenis_kebutuhan,
      formasi_no: Number(payload.formasi_no),
      jabatan: payload.jabatan,
      unit_penempatan: payload.unit_penempatan,
      kualifikasi: payload.kualifikasi || '',
      domisili_provinsi: payload.domisili_provinsi || '',
      status_daftar: normalizeStatusDaftar(payload.status_daftar) || 'rencana',
      sumber_skd: payload.sumber_skd,
      status_admin: payload.status_admin || 'BELUM',
      twk,
      tiu,
      tkp,
      total_skd: totalSkd,
      status_pg_skd: statusPg,
      skb_soal_count: skbSoalCount,
      skb_cat: skbCat,
      skb_non_cat: skbNonCat,
      nilai_akhir: nilaiAkhir,
      verifikasi_status: 'SELF',
      updated_at: new Date().toISOString(),
    };

    localStorage.setItem(STORAGE_KEYS.DEMO_SELF, JSON.stringify(saved));
    return { ok: true, mode: 'demo', profile: saved };
  }

  // Penting: gunakan Content-Type: text/plain agar tidak memicu preflight CORS OPTIONS di Google Apps Script
  const res = await fetch(APP_CONFIG.APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'submit', ...payload }),
  });

  if (!res.ok) {
    throw new Error(`Gagal mengirim data (HTTP ${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Gagal menyimpan data.');
  }

  localStorage.removeItem(STORAGE_KEYS.SUMMARY_CACHE);
  return data;
}

export async function deleteProfile(identity) {
  if (!isLiveMode()) {
    localStorage.removeItem(STORAGE_KEYS.DEMO_SELF);
    return { ok: true, deleted: true };
  }

  const res = await fetch(APP_CONFIG.APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'delete',
      user_key: identity.user_key,
      tg_init_data: identity.tg_init_data || '',
    }),
  });

  if (!res.ok) {
    throw new Error(`Gagal menghapus data (HTTP ${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Gagal menghapus data.');
  }

  localStorage.removeItem(STORAGE_KEYS.SUMMARY_CACHE);
  return data;
}
