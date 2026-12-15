/**
 * ============================================================================
 * RADAR CPNS BGN 2026 — BACKEND GOOGLE APPS SCRIPT + TELEGRAM BOT WEBHOOK
 * ============================================================================
 * Arsitektur 100% Gratis (Rp0) & Dioptimalkan untuk ~5.000 Anggota Grup Telegram:
 * - Database: Google Sheets (Sheet: Pendaftar, Formasi_Resmi, Config)
 * - Cache Read: CacheService (TTL 60 detik + auto-chunking > 90KB)
 * - Concurrency Write: LockService.getScriptLock()
 * - Anti-CORS: Frontend POST menggunakan Content-Type: text/plain;charset=utf-8
 * - Bot Webhook: Menangani perintah /start, /rekap, dan /cek <kata_kunci>
 *
 * Catatan: Pastikan file gas/formasi_ringkas.gs juga disalin ke proyek Apps
 * Script ini (sebagai file .gs kedua) agar FORMASI_RINGKAS_BGN_2026 tersedia.
 * ============================================================================
 */

const SHEET_PENDAFTAR = 'Pendaftar';
const SHEET_FORMASI = 'Formasi_Resmi';
const SHEET_CONFIG = 'Config';

const CACHE_TTL_SEC = 60;
const CACHE_CHUNK_SIZE = 85000; // Aman di bawah batas 100KB per key CacheService

const PENDAFTAR_HEADERS = [
  'user_key',          // 0: tg_<telegram_id> atau web_<device_id>
  'telegram_id',       // 1
  'username_tg',       // 2 (disimpan internal, hanya tampil jika show_username=true)
  'show_username',     // 3: TRUE / FALSE
  'nama_tampilan',     // 4: Nama/Inisial publik
  'jenis_kebutuhan',   // 5: umum | disabilitas | papua | cum_laude
  'formasi_no',        // 6: 1..509
  'jabatan',           // 7
  'unit_penempatan',   // 8
  'kualifikasi',       // 9
  'domisili_provinsi', // 10
  'status_daftar',     // 11: sudah_submit_sebelum_13 | sudah_submit_setelah_13 | rencana
  'sumber_skd',        // 12: skd_2026 | skd_2024
  'status_admin',      // 13: Fase 2 (BELUM | MS | TMS | SANGGAH)
  'twk',               // 14: Fase 1 (jika 2024) & Fase 3
  'tiu',               // 15
  'tkp',               // 16
  'total_skd',         // 17
  'status_pg_skd',     // 18: LULUS PG | TIDAK LULUS PG | ''
  'skb_cat',           // 19: Fase 4
  'skb_non_cat',       // 20: Fase 4
  'nilai_akhir',       // 21: Fase 4
  'verifikasi_status', // 22: SELF | VERIFIED
  'created_at',        // 23
  'updated_at',        // 24
];

const VALID_KEBUTUHAN = ['umum', 'disabilitas', 'papua', 'cum_laude'];
const VALID_STATUS_DAFTAR = ['sudah_submit_sebelum_13', 'sudah_submit_setelah_13', 'sudah_submit', 'rencana'];
const VALID_SUMBER_SKD = ['skd_2026', 'skd_2024'];
const VALID_STATUS_ADMIN = ['BELUM', 'MS', 'TMS', 'SANGGAH'];

// ============================================================================
// 1. SETUP AWAL SPREADSHEET (JALANKAN SEKALI OLEH ADMIN)
// ============================================================================

/**
 * Jalankan fungsi ini SEKALI dari editor Apps Script untuk membuat seluruh
 * tab Sheet, header terformat, dan data awal 509 Formasi Resmi BGN 2026.
 */
function setupSpreadsheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1) Sheet Pendaftar
  let shPendaftar = ss.getSheetByName(SHEET_PENDAFTAR);
  if (!shPendaftar) {
    shPendaftar = ss.insertSheet(SHEET_PENDAFTAR);
  }
  if (shPendaftar.getLastRow() === 0) {
    shPendaftar.getRange(1, 1, 1, PENDAFTAR_HEADERS.length).setValues([PENDAFTAR_HEADERS]);
    styleHeaderRow_(shPendaftar, PENDAFTAR_HEADERS.length);
  }

  // 2) Sheet Formasi_Resmi (agar admin mudah update angka Submit Resmi dari Sheet)
  let shFormasi = ss.getSheetByName(SHEET_FORMASI);
  if (!shFormasi) {
    shFormasi = ss.insertSheet(SHEET_FORMASI);
  }
  if (shFormasi.getLastRow() === 0) {
    const fHeaders = ['no', 'jabatan', 'unit_penempatan', 'alokasi', 'submit_resmi', 'rasio_keketatan'];
    shFormasi.getRange(1, 1, 1, fHeaders.length).setValues([fHeaders]);
    styleHeaderRow_(shFormasi, fHeaders.length);

    if (typeof FORMASI_RINGKAS_BGN_2026 !== 'undefined' && FORMASI_RINGKAS_BGN_2026.length > 0) {
      shFormasi.getRange(2, 1, FORMASI_RINGKAS_BGN_2026.length, 6).setValues(FORMASI_RINGKAS_BGN_2026);
    }
  }

  // 3) Sheet Config
  let shConfig = ss.getSheetByName(SHEET_CONFIG);
  if (!shConfig) {
    shConfig = ss.insertSheet(SHEET_CONFIG);
  }
  if (shConfig.getLastRow() === 0) {
    const cfgRows = [
      ['key', 'value', 'keterangan'],
      ['tanggal_data_resmi', '13 Desember 2026', 'Tanggal update data submit resmi SSCASN pada tab Formasi_Resmi'],
      ['fase_aktif', 'FASE_1_PENDAFTARAN', 'FASE_1_PENDAFTARAN | FASE_2_ADMIN | FASE_3_SKD | FASE_4_SKB'],
      ['bobot_skd', '0.4', 'Bobot nilai SKD pada integrasi akhir (default 40%)'],
      ['bobot_skb', '0.6', 'Bobot nilai SKB pada integrasi akhir (default 60%)'],
    ];
    shConfig.getRange(1, 1, cfgRows.length, 3).setValues(cfgRows);
    styleHeaderRow_(shConfig, 3);
  }

  invalidateSummaryCache_();
  Logger.log('Setup Spreadsheet CPNS BGN 2026 selesai!');
}

function styleHeaderRow_(sheet, colCount) {
  sheet.setFrozenRows(1);
  const range = sheet.getRange(1, 1, 1, colCount);
  range.setBackground('#0F2C59');
  range.setFontColor('#FFFFFF');
  range.setFontWeight('bold');
}

/**
 * Jalankan fungsi ini SEKALI setelah Anda deploy Web App dan mengisi
 * Script Properties: TELEGRAM_BOT_TOKEN dan WEBAPP_URL.
 */
function setTelegramWebhook() {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('TELEGRAM_BOT_TOKEN');
  const webAppUrl = props.getProperty('WEBAPP_URL');

  if (!token || !webAppUrl) {
    throw new Error('Harap isi Script Properties: TELEGRAM_BOT_TOKEN dan WEBAPP_URL terlebih dahulu.');
  }

  const apiUrl = 'https://api.telegram.org/bot' + token + '/setWebhook';
  const res = UrlFetchApp.fetch(apiUrl, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      url: webAppUrl,
      allowed_updates: ['message'],
    }),
    muteHttpExceptions: true,
  });

  Logger.log('setWebhook response: ' + res.getContentText());
}

// ============================================================================
// 2. HTTP HANDLERS (WEB APP / TELEGRAM MINI APP API + BOT WEBHOOK)
// ============================================================================

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || 'summary';

    if (action === 'ping') {
      return jsonResponse_({ ok: true, status: 'alive', time: new Date().toISOString() });
    }

    if (action === 'me') {
      const userKey = String(params.user_key || '').trim();
      if (!userKey) {
        return jsonResponse_({ ok: false, error: 'user_key wajib diisi' });
      }
      const profile = getUserProfileByKey_(userKey);
      return jsonResponse_({ ok: true, profile: profile });
    }

    if (action === 'summary') {
      const summary = getCachedSummary_();
      return jsonResponse_(summary);
    }

    return jsonResponse_({ ok: false, error: 'Action tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  try {
    const rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(rawBody);

    // A) Jika berasal dari Webhook Telegram Bot
    if (payload && typeof payload.update_id !== 'undefined') {
      handleTelegramWebhook_(payload);
      return ContentService.createTextOutput('OK');
    }

    // B) Request API dari Frontend Web / Telegram Mini App
    const action = String(payload.action || 'submit');

    if (action === 'submit') {
      return handleSubmitPendaftar_(payload);
    }

    if (action === 'delete') {
      return handleDeletePendaftar_(payload);
    }

    return jsonResponse_({ ok: false, error: 'Action POST tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err.message || err) });
  }
}

// ============================================================================
// 3. LOGIKA SUBMIT, EDIT & HAPUS PENDAFTAR (DENGAN LOCKSERVICE)
// ============================================================================

function handleSubmitPendaftar_(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const props = PropertiesService.getScriptProperties();
    const botToken = props.getProperty('TELEGRAM_BOT_TOKEN');

    // Jika dikirim dari Telegram Mini App & botToken tersedia, verifikasi initData
    let verifiedTgUser = null;
    if (payload.tg_init_data && botToken) {
      verifiedTgUser = verifyTelegramInitData_(String(payload.tg_init_data), botToken);
      if (!verifiedTgUser) {
        return jsonResponse_({ ok: false, error: 'Verifikasi Telegram initData gagal. Buka ulang dari Telegram.' });
      }
    }

    const userKey = verifiedTgUser
      ? ('tg_' + verifiedTgUser.id)
      : sanitizeShortText_(payload.user_key, 64);

    if (!userKey) {
      return jsonResponse_({ ok: false, error: 'Identitas pengguna (user_key) tidak valid.' });
    }

    const formasiNo = parseInt(payload.formasi_no, 10);
    if (isNaN(formasiNo) || formasiNo < 1 || formasiNo > 509) {
      return jsonResponse_({ ok: false, error: 'Nomor formasi harus antara 1 sampai 509.' });
    }

    const jenisKebutuhan = VALID_KEBUTUHAN.indexOf(payload.jenis_kebutuhan) >= 0
      ? payload.jenis_kebutuhan
      : 'umum';
    const statusDaftar = normalizeStatusDaftar_(payload.status_daftar) || 'rencana';
    const sumberSkd = VALID_SUMBER_SKD.indexOf(payload.sumber_skd) >= 0
      ? payload.sumber_skd
      : 'skd_2026';
    const statusAdmin = VALID_STATUS_ADMIN.indexOf(payload.status_admin) >= 0
      ? payload.status_admin
      : 'BELUM';

    const namaTampilan = sanitizeShortText_(payload.nama_tampilan, 40) || 'Peserta BGN';
    const kualifikasi = sanitizeShortText_(payload.kualifikasi, 80);
    const domisili = sanitizeShortText_(payload.domisili_provinsi, 40);
    const showUsername = Boolean(payload.show_username);

    const tgId = verifiedTgUser
      ? String(verifiedTgUser.id)
      : sanitizeShortText_(payload.telegram_id, 32);
    const usernameTg = verifiedTgUser && verifiedTgUser.username
      ? String(verifiedTgUser.username)
      : sanitizeShortText_(payload.username_tg, 40).replace(/^@/, '');

    // Lookup jabatan & unit resmi dari master ringkas agar konsisten
    const masterRow = findFormasiByNo_(formasiNo);
    const jabatan = masterRow ? masterRow[1] : sanitizeShortText_(payload.jabatan, 100);
    const unitPenempatan = masterRow ? masterRow[2] : sanitizeShortText_(payload.unit_penempatan, 180);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const configMap = readConfigMap_(ss);
    const bobotSkd = Number(configMap.bobot_skd) > 0 ? Number(configMap.bobot_skd) : 0.4;
    const bobotSkb = Number(configMap.bobot_skb) > 0 ? Number(configMap.bobot_skb) : 0.6;

    // Validasi & hitung SKD jika diisi
    const skdInfo = parseAndEvaluateSkd_(jenisKebutuhan, payload.twk, payload.tiu, payload.tkp);
    if (skdInfo.error) {
      return jsonResponse_({ ok: false, error: skdInfo.error });
    }

    // Validasi & hitung SKB serta Nilai Akhir (Fase 4)
    const skbInfo = parseAndEvaluateSkb_(
      skdInfo,
      payload.skb_cat,
      payload.skb_soal_count,
      payload.skb_non_cat,
      bobotSkd,
      bobotSkb
    );
    if (skbInfo.error) {
      return jsonResponse_({ ok: false, error: skbInfo.error });
    }

    const skbCat = skbInfo.skbCat;
    const skbNonCat = skbInfo.skbNonCat;
    const nilaiAkhir = skbInfo.nilaiAkhir;

    const sheet = ss.getSheetByName(SHEET_PENDAFTAR) || ss.insertSheet(SHEET_PENDAFTAR);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, PENDAFTAR_HEADERS.length).setValues([PENDAFTAR_HEADERS]);
      styleHeaderRow_(sheet, PENDAFTAR_HEADERS.length);
    }

    const nowIso = new Date().toISOString();
    const existingRowIndex = findRowIndexByUserKey_(sheet, userKey);
    let createdAt = nowIso;
    let verifikasiStatus = 'SELF';

    if (existingRowIndex > 0) {
      createdAt = sheet.getRange(existingRowIndex, 24).getValue() || nowIso;
      verifikasiStatus = sheet.getRange(existingRowIndex, 23).getValue() || 'SELF';
    }

    const rowValues = [
      userKey,
      tgId,
      usernameTg,
      showUsername,
      namaTampilan,
      jenisKebutuhan,
      formasiNo,
      jabatan,
      unitPenempatan,
      kualifikasi,
      domisili,
      statusDaftar,
      sumberSkd,
      statusAdmin,
      skdInfo.twk,
      skdInfo.tiu,
      skdInfo.tkp,
      skdInfo.total,
      skdInfo.statusPg,
      skbCat,
      skbNonCat,
      nilaiAkhir,
      verifikasiStatus,
      createdAt,
      nowIso,
    ];

    if (existingRowIndex > 0) {
      sheet.getRange(existingRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
    } else {
      sheet.appendRow(rowValues);
    }

    invalidateSummaryCache_();

    return jsonResponse_({
      ok: true,
      action: existingRowIndex > 0 ? 'updated' : 'created',
      profile: rowToPublicProfile_(rowValues),
    });
  } finally {
    lock.releaseLock();
  }
}

function handleDeletePendaftar_(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const props = PropertiesService.getScriptProperties();
    const botToken = props.getProperty('TELEGRAM_BOT_TOKEN');

    let verifiedTgUser = null;
    if (payload.tg_init_data && botToken) {
      verifiedTgUser = verifyTelegramInitData_(String(payload.tg_init_data), botToken);
    }

    const userKey = verifiedTgUser
      ? ('tg_' + verifiedTgUser.id)
      : sanitizeShortText_(payload.user_key, 64);

    if (!userKey) {
      return jsonResponse_({ ok: false, error: 'user_key tidak valid.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_PENDAFTAR);
    if (!sheet || sheet.getLastRow() < 2) {
      return jsonResponse_({ ok: true, deleted: false });
    }

    const rowIndex = findRowIndexByUserKey_(sheet, userKey);
    if (rowIndex > 0) {
      sheet.deleteRow(rowIndex);
      invalidateSummaryCache_();
      return jsonResponse_({ ok: true, deleted: true });
    }

    return jsonResponse_({ ok: true, deleted: false });
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// 4. CACHED SUMMARY ENGINE (AMAN UNTUK RIBUAN USER BERSAMAAN)
// ============================================================================

function getCachedSummary_() {
  const cache = CacheService.getScriptCache();
  const metaRaw = cache.get('summary_meta');
  if (metaRaw) {
    try {
      const meta = JSON.parse(metaRaw);
      const parts = [];
      let complete = true;
      for (let i = 0; i < meta.chunks; i++) {
        const part = cache.get('summary_' + i);
        if (!part) {
          complete = false;
          break;
        }
        parts.push(part);
      }
      if (complete) {
        return JSON.parse(parts.join(''));
      }
    } catch (e) {
      // Abaikan cache korup, bangun ulang
    }
  }

  const fresh = buildSummaryPayload_();
  const serialized = JSON.stringify(fresh);
  const totalChunks = Math.ceil(serialized.length / CACHE_CHUNK_SIZE);

  try {
    const cacheMap = {
      summary_meta: JSON.stringify({ chunks: totalChunks, cached_at: new Date().toISOString() }),
    };
    for (let i = 0; i < totalChunks; i++) {
      cacheMap['summary_' + i] = serialized.slice(i * CACHE_CHUNK_SIZE, (i + 1) * CACHE_CHUNK_SIZE);
    }
    cache.putAll(cacheMap, CACHE_TTL_SEC);
  } catch (e) {
    // Jika melebihi kuota cache sementara, tetap kembalikan fresh payload
  }

  return fresh;
}

function invalidateSummaryCache_() {
  const cache = CacheService.getScriptCache();
  const metaRaw = cache.get('summary_meta');
  const keys = ['summary_meta'];
  if (metaRaw) {
    try {
      const meta = JSON.parse(metaRaw);
      for (let i = 0; i < meta.chunks; i++) {
        keys.push('summary_' + i);
      }
    } catch (e) {
      // no-op
    }
  }
  cache.removeAll(keys);
}

function readConfigMap_(ss) {
  const shConfig = ss.getSheetByName(SHEET_CONFIG);
  const configMap = {};
  if (shConfig && shConfig.getLastRow() >= 2) {
    const cfgVals = shConfig.getRange(2, 1, shConfig.getLastRow() - 1, 2).getDisplayValues();
    for (let i = 0; i < cfgVals.length; i++) {
      if (cfgVals[i][0]) configMap[String(cfgVals[i][0]).trim()] = String(cfgVals[i][1] || '').trim();
    }
  }
  return configMap;
}

function buildSummaryPayload_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const shPendaftar = ss.getSheetByName(SHEET_PENDAFTAR);
  const shFormasi = ss.getSheetByName(SHEET_FORMASI);

  // Baca config
  const configMap = readConfigMap_(ss);

  // Baca override angka submit resmi dari Sheet Formasi_Resmi (jika admin melakukan update)
  const officialOverrides = {};
  if (shFormasi && shFormasi.getLastRow() >= 2) {
    const fVals = shFormasi.getRange(2, 1, shFormasi.getLastRow() - 1, 6).getValues();
    for (let i = 0; i < fVals.length; i++) {
      const no = parseInt(fVals[i][0], 10);
      if (!isNaN(no) && no >= 1 && no <= 509) {
        const sub = Number(fVals[i][4]);
        const ras = Number(fVals[i][5]);
        if (!isNaN(sub) && !isNaN(ras)) {
          officialOverrides[no] = { submit_resmi: sub, rasio_keketatan: ras };
        }
      }
    }
  }

  // Baca pendaftar
  const pendaftarPublik = [];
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

  if (shPendaftar && shPendaftar.getLastRow() >= 2) {
    const rows = shPendaftar.getRange(2, 1, shPendaftar.getLastRow() - 1, PENDAFTAR_HEADERS.length).getValues();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r[0] || !r[6]) continue;

      const pub = rowToPublicProfile_(r);
      pendaftarPublik.push(pub);

      const fKey = String(pub.formasi_no);
      if (!agregasi[fKey]) {
        agregasi[fKey] = {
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
      agregasi[fKey].total += 1;
      const normStatus = normalizeStatusDaftar_(pub.status_daftar) || 'rencana';
      if (normStatus === 'sudah_submit_sebelum_13') {
        agregasi[fKey].submit_sebelum_13 += 1;
        agregasi[fKey].sudah_submit += 1;
        statusSummary.submit_sebelum_13 += 1;
      } else if (normStatus === 'sudah_submit_setelah_13') {
        agregasi[fKey].submit_setelah_13 += 1;
        agregasi[fKey].sudah_submit += 1;
        statusSummary.submit_setelah_13 += 1;
      } else {
        agregasi[fKey].rencana += 1;
      }

      if (pub.sumber_skd === 'skd_2024') agregasi[fKey].skd_2024 += 1;

      if (typeof agregasi[fKey].by_kebutuhan[pub.jenis_kebutuhan] === 'number') {
        agregasi[fKey].by_kebutuhan[pub.jenis_kebutuhan] += 1;
      }

      const adminCode = VALID_STATUS_ADMIN.indexOf(pub.status_admin) >= 0 ? pub.status_admin : 'BELUM';
      agregasi[fKey].by_admin[adminCode] += 1;
      if (adminCode === 'MS') statusSummary.ms += 1;
      else if (adminCode === 'SANGGAH') statusSummary.sanggah += 1;
      else if (adminCode === 'TMS') statusSummary.tms += 1;
      else statusSummary.belum += 1;

      if (pub.total_skd !== null && pub.total_skd !== '') {
        agregasi[fKey].with_skd += 1;
        statusSummary.with_skd += 1;
        if (pub.status_pg_skd === 'LULUS PG') {
          agregasi[fKey].lulus_pg += 1;
          statusSummary.lulus_pg += 1;
        }
      }
      if (pub.skb_cat !== null && pub.skb_cat !== '') {
        agregasi[fKey].with_skb += 1;
        statusSummary.with_skb += 1;
      }
    }
  }

  return {
    ok: true,
    mode: 'live',
    generated_at: new Date().toISOString(),
    config: configMap,
    total_terdata: pendaftarPublik.length,
    status_summary: statusSummary,
    agregasi: agregasi,
    pendaftar: pendaftarPublik,
    official_overrides: officialOverrides,
  };
}

// ============================================================================
// 5. TELEGRAM BOT WEBHOOK HANDLER (/start, /rekap, /cek)
// ============================================================================

function handleTelegramWebhook_(update) {
  const msg = update.message;
  if (!msg || !msg.text || !msg.chat) return;

  const props = PropertiesService.getScriptProperties();
  const botToken = props.getProperty('TELEGRAM_BOT_TOKEN');
  const frontendUrl = props.getProperty('FRONTEND_URL') || '';
  if (!botToken) return;

  const chatId = msg.chat.id;
  const text = String(msg.text).trim();
  const cmd = text.split(/\s+/)[0].toLowerCase().split('@')[0];

  if (cmd === '/start' || cmd === '/radar' || cmd === '/formasi') {
    const replyText = [
      '<b>Radar CPNS BGN 2026</b>',
      'Pantau sebaran pendaftar komunitas grup, cek peluang keketatan 509 formasi, dan siapkan peringkat SKD/SKB secara sukarela.',
      '',
      'Perintah cepat di grup:',
      '• /rekap — Ringkasan fase aktif dan pendaftar grup saat ini',
      '• /cek &lt;kata kunci&gt; — Cek alokasi &amp; keketatan (contoh: <code>/cek Sleman</code> atau <code>/cek Auditor</code>)',
      '• /rank &lt;nomor atau kata kunci&gt; — Peringkat SKD/Akhir komunitas (contoh: <code>/rank 473</code> atau <code>/rank Pranata Komputer</code>)',
    ].join('\n');

    const replyMarkup = frontendUrl
      ? {
          inline_keyboard: [[{ text: 'Buka Radar Formasi & Isi Data', url: frontendUrl }]],
        }
      : undefined;

    sendTelegramMessage_(botToken, chatId, replyText, replyMarkup);
    return;
  }

  if (cmd === '/rekap') {
    const summary = getCachedSummary_();
    const st = summary.status_summary || {};
    const faseLabel = (summary.config && summary.config.fase_aktif) || 'FASE_1_PENDAFTARAN';
    const entries = Object.keys(summary.agregasi || {}).map(function (no) {
      return { no: Number(no), count: summary.agregasi[no].total };
    });
    entries.sort(function (a, b) { return b.count - a.count; });

    const topLines = entries.slice(0, 5).map(function (item, idx) {
      const f = findFormasiByNo_(item.no);
      const label = f ? (f[1] + ' — ' + f[2]) : ('Formasi #' + item.no);
      return (idx + 1) + '. <b>' + escapeHtml_(label) + '</b>: ' + item.count + ' anggota';
    });

    const msgLines = [
      '<b>Rekap Komunitas CPNS BGN 2026</b>',
      'Fase aktif: <b>' + escapeHtml_(faseLabel) + '</b>',
      'Total terdata di radar: <b>' + summary.total_terdata + '</b> peserta (Submit pasca-13 Des: <b>+' + (st.submit_setelah_13 || 0) + '</b>)',
      'Status MS: <b>' + (st.ms || 0) + '</b> | Input SKD: <b>' + (st.with_skd || 0) + '</b> | Input SKB: <b>' + (st.with_skb || 0) + '</b>',
      '',
      '<b>Top 5 Formasi Teramai di Grup:</b>',
      topLines.length ? topLines.join('\n') : 'Belum ada peserta yang mengisi data.',
    ];

    const replyMarkup = frontendUrl
      ? { inline_keyboard: [[{ text: 'Lihat Dashboard Lengkap', url: frontendUrl }]] }
      : undefined;

    sendTelegramMessage_(botToken, chatId, msgLines.join('\n'), replyMarkup);
    return;
  }

  if (cmd === '/rank') {
    const keyword = text.replace(/^\/rank(@\w+)?\s*/i, '').trim().toLowerCase();
    if (!keyword) {
      sendTelegramMessage_(botToken, chatId, 'Ketik nomor atau nama formasi. Contoh: <code>/rank 473</code> atau <code>/rank Auditor</code>');
      return;
    }
    if (typeof FORMASI_RINGKAS_BGN_2026 === 'undefined') {
      sendTelegramMessage_(botToken, chatId, 'Master data formasi belum dimuat di Apps Script.');
      return;
    }

    let target = null;
    const exactNo = parseInt(keyword, 10);
    if (!isNaN(exactNo) && String(exactNo) === keyword) {
      target = findFormasiByNo_(exactNo);
    }
    if (!target) {
      for (let i = 0; i < FORMASI_RINGKAS_BGN_2026.length; i++) {
        const f = FORMASI_RINGKAS_BGN_2026[i];
        const hay = (f[0] + ' ' + f[1] + ' ' + f[2]).toLowerCase();
        if (hay.indexOf(keyword) >= 0) {
          target = f;
          break;
        }
      }
    }

    if (!target) {
      sendTelegramMessage_(botToken, chatId, 'Formasi tidak ditemukan untuk: <b>' + escapeHtml_(keyword) + '</b>');
      return;
    }

    const summary = getCachedSummary_();
    const faseAktif = (summary.config && summary.config.fase_aktif) || 'FASE_1_PENDAFTARAN';
    const isFinalMode = faseAktif === 'FASE_4_SKB';
    const formasiNo = target[0];
    const alokasi = Number(target[3]) || 1;
    const zonaSkb = alokasi * 3;

    const candidates = (summary.pendaftar || []).filter(function (p) {
      return Number(p.formasi_no) === formasiNo && p.status_admin !== 'TMS' && p.total_skd !== null && p.total_skd !== '';
    });

    candidates.sort(function (a, b) {
      const aPass = a.status_pg_skd === 'LULUS PG' ? 1 : 0;
      const bPass = b.status_pg_skd === 'LULUS PG' ? 1 : 0;
      if (aPass !== bPass) return bPass - aPass;
      if (isFinalMode) {
        const aFin = Number(a.nilai_akhir) || 0;
        const bFin = Number(b.nilai_akhir) || 0;
        if (aFin !== bFin) return bFin - aFin;
      }
      if ((Number(a.total_skd) || 0) !== (Number(b.total_skd) || 0)) return (Number(b.total_skd) || 0) - (Number(a.total_skd) || 0);
      if ((Number(a.tkp) || 0) !== (Number(b.tkp) || 0)) return (Number(b.tkp) || 0) - (Number(a.tkp) || 0);
      if ((Number(a.tiu) || 0) !== (Number(b.tiu) || 0)) return (Number(b.tiu) || 0) - (Number(a.tiu) || 0);
      return (Number(b.twk) || 0) - (Number(a.twk) || 0);
    });

    const lulusCount = candidates.filter(function (c) { return c.status_pg_skd === 'LULUS PG'; }).length;
    const top5 = candidates.slice(0, 5).map(function (c, idx) {
      const pgText = c.status_pg_skd === 'LULUS PG' ? 'P/L' : 'TL';
      const finText = isFinalMode && c.nilai_akhir !== null && c.nilai_akhir !== '' ? (' | Akhir: <b>' + c.nilai_akhir + '</b>') : '';
      return (idx + 1) + '. <b>' + escapeHtml_(c.nama_tampilan) + '</b> — SKD: <b>' + c.total_skd + '</b> (' + pgText + ')' + finText;
    });

    const msgLines = [
      '<b>Peringkat Komunitas [#' + formasiNo + '] ' + escapeHtml_(target[1]) + '</b>',
      escapeHtml_(target[2]),
      'Alokasi: <b>' + alokasi + '</b> | Batas 3x SKB: <b>Top ' + zonaSkb + '</b> | Lulus PG di grup: <b>' + lulusCount + '</b>',
      '',
      top5.length ? top5.join('\n') : 'Belum ada peserta non-TMS dengan skor SKD pada formasi ini.',
    ];

    const replyMarkup = frontendUrl
      ? { inline_keyboard: [[{ text: 'Buka Papan Peringkat Lengkap', url: frontendUrl }]] }
      : undefined;

    sendTelegramMessage_(botToken, chatId, msgLines.join('\n'), replyMarkup);
    return;
  }

  if (cmd === '/cek') {
    const keyword = text.replace(/^\/cek(@\w+)?\s*/i, '').trim().toLowerCase();
    if (!keyword || keyword.length < 2) {
      sendTelegramMessage_(botToken, chatId, 'Ketik kata kunci pencarian. Contoh: <code>/cek Gorontalo</code> atau <code>/cek Pranata Komputer</code>');
      return;
    }

    if (typeof FORMASI_RINGKAS_BGN_2026 === 'undefined') {
      sendTelegramMessage_(botToken, chatId, 'Master data formasi belum dimuat di Apps Script.');
      return;
    }

    const summary = getCachedSummary_();
    const matches = [];
    for (let i = 0; i < FORMASI_RINGKAS_BGN_2026.length; i++) {
      const f = FORMASI_RINGKAS_BGN_2026[i];
      const hay = (f[0] + ' ' + f[1] + ' ' + f[2]).toLowerCase();
      if (hay.indexOf(keyword) >= 0) {
        matches.push(f);
        if (matches.length >= 5) break;
      }
    }

    if (matches.length === 0) {
      sendTelegramMessage_(botToken, chatId, 'Tidak ditemukan formasi dengan kata kunci: <b>' + escapeHtml_(keyword) + '</b>');
      return;
    }

    const lines = matches.map(function (f) {
      const ov = summary.official_overrides && summary.official_overrides[f[0]];
      const submitResmi = ov ? ov.submit_resmi : f[4];
      const agg = (summary.agregasi && summary.agregasi[String(f[0])]) || {};
      const extraPasca13 = Number(agg.submit_setelah_13 || 0);
      const submitEstimasi = Number(submitResmi) + extraPasca13;
      const alokasi = Number(f[3]) || 1;
      const rasio = extraPasca13 > 0 ? (submitEstimasi / alokasi).toFixed(2) : (ov ? ov.rasio_keketatan : f[5]);
      const grupCount = agg.total || 0;
      const extraNote = extraPasca13 > 0 ? (' (+' + extraPasca13 + ' pasca-13 Des)') : '';
      return [
        '• <b>[#' + f[0] + '] ' + escapeHtml_(f[1]) + '</b>',
        '  Unit: ' + escapeHtml_(f[2]),
        '  Alokasi: <b>' + f[3] + '</b> | Submit SSCASN: <b>' + submitEstimasi + '</b>' + extraNote + ' (1:' + rasio + ') | Grup: <b>' + grupCount + '</b>',
      ].join('\n');
    });

    const header = '<b>Hasil Pencarian "' + escapeHtml_(keyword) + '"</b> (maks. 5 teratas):\n\n';
    const replyMarkup = frontendUrl
      ? { inline_keyboard: [[{ text: 'Buka Pencarian 509 Formasi', url: frontendUrl }]] }
      : undefined;

    sendTelegramMessage_(botToken, chatId, header + lines.join('\n\n'), replyMarkup);
  }
}

function sendTelegramMessage_(token, chatId, htmlText, replyMarkup) {
  const url = 'https://api.telegram.org/bot' + token + '/sendMessage';
  const body = {
    chat_id: chatId,
    text: htmlText,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };
  if (replyMarkup) body.reply_markup = replyMarkup;

  UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(body),
    muteHttpExceptions: true,
  });
}

// ============================================================================
// 6. HELPERS & VALIDATOR
// ============================================================================

function getUserProfileByKey_(userKey) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_PENDAFTAR);
  if (!sheet || sheet.getLastRow() < 2) return null;

  const rowIndex = findRowIndexByUserKey_(sheet, userKey);
  if (rowIndex < 0) return null;

  const row = sheet.getRange(rowIndex, 1, 1, PENDAFTAR_HEADERS.length).getValues()[0];
  return rowToPublicProfile_(row, true);
}

function findRowIndexByUserKey_(sheet, userKey) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  const keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < keys.length; i++) {
    if (String(keys[i][0]).trim() === userKey) {
      return i + 2;
    }
  }
  return -1;
}

function rowToPublicProfile_(row, includePrivateSelf) {
  const showUsername = row[3] === true || String(row[3]).toUpperCase() === 'TRUE';
  const usernamePublic = showUsername && row[2] ? ('@' + String(row[2]).replace(/^@/, '')) : '';

  const profile = {
    nama_tampilan: String(row[4] || ''),
    username_public: usernamePublic,
    jenis_kebutuhan: String(row[5] || 'umum'),
    formasi_no: Number(row[6] || 0),
    jabatan: String(row[7] || ''),
    unit_penempatan: String(row[8] || ''),
    kualifikasi: String(row[9] || ''),
    domisili_provinsi: String(row[10] || ''),
    status_daftar: normalizeStatusDaftar_(String(row[11] || '')) || 'rencana',
    sumber_skd: String(row[12] || 'skd_2026'),
    status_admin: String(row[13] || 'BELUM'),
    twk: row[14] === '' ? null : Number(row[14]),
    tiu: row[15] === '' ? null : Number(row[15]),
    tkp: row[16] === '' ? null : Number(row[16]),
    total_skd: row[17] === '' ? null : Number(row[17]),
    status_pg_skd: String(row[18] || ''),
    skb_cat: row[19] === '' ? null : Number(row[19]),
    skb_non_cat: row[20] === '' ? null : Number(row[20]),
    nilai_akhir: row[21] === '' ? null : Number(row[21]),
    verifikasi_status: String(row[22] || 'SELF'),
    updated_at: String(row[24] || ''),
  };

  if (includePrivateSelf) {
    profile.user_key = String(row[0] || '');
    profile.show_username = showUsername;
    profile.username_tg = String(row[2] || '');
  }
  return profile;
}

function normalizeStatusDaftar_(val) {
  const s = String(val || '').trim();
  if (s === 'sudah_submit' || s === 'sudah_submit_sebelum_13') return 'sudah_submit_sebelum_13';
  if (s === 'sudah_submit_setelah_13' || s === 'rencana') return s;
  return '';
}

function findFormasiByNo_(no) {
  if (typeof FORMASI_RINGKAS_BGN_2026 === 'undefined') return null;
  for (let i = 0; i < FORMASI_RINGKAS_BGN_2026.length; i++) {
    if (FORMASI_RINGKAS_BGN_2026[i][0] === no) return FORMASI_RINGKAS_BGN_2026[i];
  }
  return null;
}

function parseAndEvaluateSkd_(jenisKebutuhan, twkRaw, tiuRaw, tkpRaw) {
  const hasAny = (twkRaw !== undefined && twkRaw !== null && twkRaw !== '') ||
                 (tiuRaw !== undefined && tiuRaw !== null && tiuRaw !== '') ||
                 (tkpRaw !== undefined && tkpRaw !== null && tkpRaw !== '');
  if (!hasAny) {
    return { twk: '', tiu: '', tkp: '', total: '', statusPg: '', error: null };
  }

  const twk = parseInt(twkRaw, 10);
  const tiu = parseInt(tiuRaw, 10);
  const tkp = parseInt(tkpRaw, 10);

  if (isNaN(twk) || twk < 0 || twk > 150 || twk % 5 !== 0) {
    return { error: 'TWK harus bilangan bulat 0–150 kelipatan 5.' };
  }
  if (isNaN(tiu) || tiu < 0 || tiu > 175 || tiu % 5 !== 0) {
    return { error: 'TIU harus bilangan bulat 0–175 kelipatan 5.' };
  }
  if (isNaN(tkp) || tkp < 0 || tkp > 225) {
    return { error: 'TKP harus bilangan bulat 0–225.' };
  }

  const total = twk + tiu + tkp;
  let passed = false;
  if (jenisKebutuhan === 'umum') {
    passed = twk >= 65 && tiu >= 80 && tkp >= 166;
  } else if (jenisKebutuhan === 'cum_laude') {
    passed = total >= 311 && tiu >= 85;
  } else {
    passed = total >= 286 && tiu >= 60;
  }

  return {
    twk: twk,
    tiu: tiu,
    tkp: tkp,
    total: total,
    statusPg: passed ? 'LULUS PG' : 'TIDAK LULUS PG',
    error: null,
  };
}

function parseAndEvaluateSkb_(skdInfo, skbCatRaw, skbSoalCountRaw, skbNonCatRaw, bobotSkd, bobotSkb) {
  const hasCat = skbCatRaw !== undefined && skbCatRaw !== null && skbCatRaw !== '';
  const hasNonCat = skbNonCatRaw !== undefined && skbNonCatRaw !== null && skbNonCatRaw !== '';
  if (!hasCat && !hasNonCat) {
    return { skbCat: '', skbNonCat: '', nilaiAkhir: '', error: null };
  }
  if (!hasCat) {
    return { error: 'Isi skor SKB CAT terlebih dahulu jika mengisi SKB Non-CAT.' };
  }
  if (!skdInfo || skdInfo.total === '' || skdInfo.total === null || skdInfo.total === undefined) {
    return { error: 'Isi nilai SKD (TWK, TIU, TKP) terlebih dahulu sebelum mengisi skor SKB.' };
  }

  const soalCount = Number(skbSoalCountRaw) === 80 ? 80 : 100;
  const maxSkbCat = soalCount === 80 ? 400 : 500;
  const skbCat = Number(skbCatRaw);
  if (isNaN(skbCat) || skbCat < 0 || skbCat > maxSkbCat) {
    return { error: 'Skor SKB CAT harus antara 0 s.d. ' + maxSkbCat + ' (' + soalCount + ' soal).' };
  }

  let skbNonCat = '';
  let skbScaled100 = (skbCat / maxSkbCat) * 100;
  if (hasNonCat) {
    const nc = Number(skbNonCatRaw);
    if (isNaN(nc) || nc < 0 || nc > 100) {
      return { error: 'Skor SKB Non-CAT harus antara 0 s.d. 100.' };
    }
    skbNonCat = nc;
    skbScaled100 = skbScaled100 * 0.7 + nc * 0.3;
  }

  const skdScaled100 = (Number(skdInfo.total) / 550) * 100;
  const finalScore = Number((skdScaled100 * bobotSkd + skbScaled100 * bobotSkb).toFixed(3));

  return {
    skbCat: skbCat,
    skbNonCat: skbNonCat,
    nilaiAkhir: finalScore,
    error: null,
  };
}

function parseOptionalNumber_(val, min, max) {
  if (val === undefined || val === null || val === '') return '';
  const num = Number(val);
  if (isNaN(num) || num < min || num > max) return '';
  return num;
}

/**
 * Verifikasi keaslian Telegram Mini App initData menggunakan HMAC-SHA256.
 */
function verifyTelegramInitData_(initDataStr, botToken) {
  try {
    const pairs = initDataStr.split('&');
    const dataMap = {};
    let hash = '';

    for (let i = 0; i < pairs.length; i++) {
      const idx = pairs[i].indexOf('=');
      if (idx < 0) continue;
      const k = decodeURIComponent(pairs[i].slice(0, idx));
      const v = decodeURIComponent(pairs[i].slice(idx + 1));
      if (k === 'hash') {
        hash = v;
      } else {
        dataMap[k] = v;
      }
    }

    if (!hash || !dataMap.user) return null;

    const keys = Object.keys(dataMap).sort();
    const checkString = keys.map(function (k) { return k + '=' + dataMap[k]; }).join('\n');

    const secretKeyBytes = Utilities.computeHmacSha256Signature(botToken, 'WebAppData');
    const calcBytes = Utilities.computeHmacSha256Signature(
      Utilities.newBlob(checkString).getBytes(),
      secretKeyBytes
    );
    const calcHex = calcBytes.map(function (b) {
      const h = (b < 0 ? b + 256 : b).toString(16);
      return h.length === 1 ? '0' + h : h;
    }).join('');

    if (calcHex.toLowerCase() !== hash.toLowerCase()) {
      return null;
    }

    return JSON.parse(dataMap.user);
  } catch (e) {
    return null;
  }
}

function sanitizeShortText_(val, maxLen) {
  if (val === undefined || val === null) return '';
  return String(val).replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function escapeHtml_(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
