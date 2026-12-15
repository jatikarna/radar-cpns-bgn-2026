import { APP_CONFIG, PHASE_META } from './config.js';
import {
  JENIS_KEBUTUHAN,
  STATUS_ADMIN_META,
  STATUS_DAFTAR_META,
  normalizeStatusDaftar,
  calculateEffectiveSubmission,
  validateSkdScores,
  validateSkbScores,
  evaluatePassingGrade,
  compareSkdCandidates,
  compareFinalCandidates,
  calculateFinalIntegration,
  getFormationQuotaInfo,
} from './skd-rules.js';
import {
  isLiveMode,
  getIdentity,
  getDemoPhase,
  setDemoPhase,
  fetchSummary,
  fetchMyProfile,
  submitProfile,
  deleteProfile,
} from './api.js';

const state = {
  master: null,
  summary: null,
  identity: null,
  myProfile: null,
  activeTab: 'dashboard',
  activePhase: 'FASE_1_PENDAFTARAN',
  rankMode: 'skd',
  rankModeUserPicked: false,
  filteredFormasi: [],
  visibleCount: APP_CONFIG.PAGE_SIZE,
  modalFormasiNo: null,
};

const fmtNum = (n) => new Intl.NumberFormat('id-ID').format(Number(n) || 0);
const fmtRasio = (r) => `1 : ${Number(r || 0).toFixed(2).replace('.', ',')}`;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getEffectiveFormasi(f) {
  const ov = state.summary?.official_overrides?.[f.no];
  const submitResmi = ov ? ov.submit_resmi : f.submit_resmi;
  const grupAgg = state.summary?.agregasi?.[String(f.no)] || {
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
  const eff = calculateEffectiveSubmission(submitResmi, f.alokasi, grupAgg.submit_setelah_13 || 0);
  const rasio = eff.submitSetelah13 > 0 ? eff.rasioEstimasi : (ov ? ov.rasio_keketatan : f.rasio_keketatan);
  return {
    ...f,
    submit_resmi: submitResmi,
    submit_estimasi: eff.submitEstimasi,
    rasio_keketatan: rasio,
    rasio_estimasi: rasio,
    grup: grupAgg,
  };
}

function formatOfficialDateLabel(raw) {
  const str = String(raw || '').trim();
  if (!str) return APP_CONFIG.OFFICIAL_DATA_DATE;
  if (/GMT|^\w{3}\s\w{3}\s\d{2}\s\d{4}/.test(str)) {
    const dt = new Date(str);
    if (!Number.isNaN(dt.getTime())) {
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(dt);
    }
  }
  return str;
}

function getActivePhaseCode() {
  const fromConfig = state.summary?.config?.fase_aktif;
  if (fromConfig && PHASE_META[fromConfig]) return fromConfig;
  if (!isLiveMode()) return getDemoPhase();
  return 'FASE_1_PENDAFTARAN';
}

function getPhaseMeta() {
  return PHASE_META[getActivePhaseCode()] || PHASE_META.FASE_1_PENDAFTARAN;
}

function getConfiguredWeights() {
  const rawSkd = Number(state.summary?.config?.bobot_skd);
  const rawSkb = Number(state.summary?.config?.bobot_skb);
  const skdWeight = rawSkd > 0 && rawSkd < 1 ? rawSkd : 0.4;
  const skbWeight = rawSkb > 0 && rawSkb < 1 ? rawSkb : 0.6;
  return { skdWeight, skbWeight };
}

function initTelegramSdk() {
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) {
    try {
      tg.ready();
      tg.expand();
    } catch {
      // ignore outside Telegram
    }
  }
}

function updateCountdown() {
  const el = document.getElementById('countdown-timer');
  const titleEl = document.getElementById('countdown-title');
  const badgeEl = document.getElementById('active-phase-badge');
  const phaseMeta = getPhaseMeta();

  if (badgeEl) badgeEl.textContent = `${phaseMeta.shortLabel}: ${phaseMeta.label}`;
  if (titleEl) titleEl.textContent = phaseMeta.deadlineTitle;
  if (!el) return;

  const target = new Date(phaseMeta.deadlineIso || APP_CONFIG.REGISTRATION_DEADLINE).getTime();
  const diff = target - Date.now();
  if (diff <= 0) {
    el.textContent = phaseMeta.closedText || 'Tahap Selesai';
    return;
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  el.textContent = `${days}h ${hours}j ${mins}m lagi`;
}

function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
  const targetPanel = document.getElementById(`tab-${tabName}`);
  if (targetPanel) targetPanel.classList.remove('hidden');

  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  if (window.location.hash !== `#${tabName}`) {
    try {
      history.replaceState(null, '', `#${tabName}`);
    } catch {
      // ignore in restricted environments
    }
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderModeIndicator() {
  const pill = document.getElementById('mode-pill');
  const pillText = document.getElementById('mode-pill-text');
  const bannerDemo = document.getElementById('banner-demo');
  const demoPhaseSelect = document.getElementById('demo-phase-select');
  const live = isLiveMode();

  if (live) {
    pill.classList.remove('demo');
    pillText.textContent = 'Live Sheets';
    bannerDemo.classList.add('hidden');
  } else {
    pill.classList.add('demo');
    pillText.textContent = 'Mode Demo';
    bannerDemo.classList.remove('hidden');
  }

  state.activePhase = getActivePhaseCode();
  if (demoPhaseSelect) {
    demoPhaseSelect.value = state.activePhase;
  }
  if (!state.rankModeUserPicked) {
    setRankMode(state.activePhase === 'FASE_4_SKB' ? 'final' : 'skd', false, true);
  }

  const officialDate = formatOfficialDateLabel(state.summary?.config?.tanggal_data_resmi);
  document.getElementById('official-date-label').textContent = officialDate;
  updateCountdown();
}

function renderDashboard() {
  const items = state.master.formasi.map(getEffectiveFormasi);
  const totalAlokasi = items.reduce((s, f) => s + f.alokasi, 0);
  const totalBaseline = items.reduce((s, f) => s + f.submit_resmi, 0);
  const totalExtra = items.reduce((s, f) => s + (f.grup.submit_setelah_13 || 0), 0);
  const totalSubmit = items.reduce((s, f) => s + f.submit_estimasi, 0);
  const totalTerdata = state.summary?.total_terdata || 0;
  const avgRasio = totalAlokasi > 0 ? totalSubmit / totalAlokasi : 0;

  document.getElementById('stat-alokasi').textContent = fmtNum(totalAlokasi);
  document.getElementById('stat-submit-resmi').textContent = fmtNum(totalSubmit);
  document.getElementById('stat-terdata').textContent = fmtNum(totalTerdata);
  document.getElementById('stat-rasio').textContent = fmtRasio(avgRasio);

  const submitNoteEl = document.getElementById('stat-submit-note');
  if (submitNoteEl) {
    submitNoteEl.textContent =
      totalExtra > 0
        ? `Baseline 13 Des: ${fmtNum(totalBaseline)} (+${fmtNum(totalExtra)} pasca-13 Des, tanpa double count)`
        : 'Baseline PDF 13 Des 2026';
  }

  const st = state.summary?.status_summary;
  const noteEl = document.getElementById('stat-terdata-note');
  if (noteEl && st) {
    const parts = [];
    if (st.submit_sebelum_13 > 0) parts.push(`s.d. 13 Des: ${fmtNum(st.submit_sebelum_13)}`);
    if (st.submit_setelah_13 > 0) parts.push(`>13 Des: ${fmtNum(st.submit_setelah_13)}`);
    if (st.ms > 0) parts.push(`MS: ${fmtNum(st.ms)}`);
    if (st.with_skd > 0) parts.push(`SKD: ${fmtNum(st.with_skd)}`);
    if (st.with_skb > 0) parts.push(`SKB: ${fmtNum(st.with_skb)}`);
    noteEl.textContent = parts.length > 0 ? parts.join(', ') : 'Sukarela dari anggota grup';
  }

  // Sebaran per 15 Jabatan
  const byJabatan = new Map();
  for (const f of items) {
    if (!byJabatan.has(f.jabatan)) {
      byJabatan.set(f.jabatan, { jabatan: f.jabatan, alokasi: 0, submit: 0, grup: 0 });
    }
    const agg = byJabatan.get(f.jabatan);
    agg.alokasi += f.alokasi;
    agg.submit += f.submit_estimasi;
    agg.grup += f.grup.total;
  }

  const jabRows = Array.from(byJabatan.values()).sort((a, b) => b.submit - a.submit);
  const maxSubmit = Math.max(1, ...jabRows.map((j) => j.submit));
  const chartEl = document.getElementById('jabatan-chart');
  chartEl.innerHTML = jabRows
    .map((j) => {
      const pct = Math.max(2, Math.round((j.submit / maxSubmit) * 100));
      return `
        <div class="bar-item">
          <div class="bar-top">
            <span class="bar-name">${escapeHtml(j.jabatan)}</span>
            <span class="bar-metrics">
              <span class="metric-pair">Kursi <strong>${fmtNum(j.alokasi)}</strong></span>
              <span class="metric-pair">Submit <strong>${fmtNum(j.submit)}</strong></span>
              <span class="metric-pair">Grup <strong>${fmtNum(j.grup)}</strong></span>
            </span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    })
    .join('');

  // Top 10 Ketat & Top 10 Longgar
  const sortedKetat = [...items].sort((a, b) => b.rasio_keketatan - a.rasio_keketatan).slice(0, 10);
  const sortedLonggar = [...items].sort((a, b) => a.rasio_keketatan - b.rasio_keketatan).slice(0, 10);

  const renderMini = (list, badgeClass) =>
    list
      .map(
        (f) => `
      <button type="button" class="ledger-row" data-open-formasi="${f.no}">
        <div class="rank-mini-left">
          <div class="rank-mini-title"><span class="row-no">#${String(f.no).padStart(3, '0')}</span>${escapeHtml(f.jabatan)}</div>
          <div class="rank-mini-sub">${escapeHtml(f.unit_penempatan)}</div>
        </div>
        <div class="rank-mini-right">
          <span class="badge num ${badgeClass}">${fmtRasio(f.rasio_keketatan)}</span>
          <span class="rank-mini-meta">${f.alokasi} kursi, Grup ${f.grup.total}</span>
        </div>
      </button>
    `
      )
      .join('');

  document.getElementById('top-ketat-list').innerHTML = renderMini(sortedKetat, 'badge-rose');
  document.getElementById('top-longgar-list').innerHTML = renderMini(sortedLonggar, 'badge-emerald');

  // Jadwal table
  const activeSchedulePhase = getPhaseMeta().schedulePhase;
  const tbody = document.querySelector('#jadwal-table tbody');
  tbody.innerHTML = state.master.meta.jadwal_seleksi
    .map((j) => {
      const isCurrent = j.fase === activeSchedulePhase;
      return `
    <tr class="${isCurrent ? 'row-fase-aktif' : ''}">
      <td><strong>${escapeHtml(j.kegiatan)}</strong></td>
      <td>${escapeHtml(j.jadwal)}</td>
      <td><span class="badge ${isCurrent ? 'badge-accent' : 'badge-navy'}">${escapeHtml(j.fase)}${isCurrent ? ' (Aktif)' : ''}</span></td>
    </tr>
  `;
    })
    .join('');
}

function populateSelectOptions() {
  const { daftar_jabatan, daftar_jurusan, formasi } = state.master;

  const jurusanOptions = daftar_jurusan
    .map((j) => `<option value="${escapeHtml(j)}">${escapeHtml(j)}</option>`)
    .join('');
  document.getElementById('f-jurusan').insertAdjacentHTML('beforeend', jurusanOptions);
  document.getElementById('inp-picker-jurusan').insertAdjacentHTML('beforeend', jurusanOptions);

  const jabatanOptions = daftar_jabatan
    .map((j) => `<option value="${escapeHtml(j)}">${escapeHtml(j)}</option>`)
    .join('');
  document.getElementById('f-jabatan').insertAdjacentHTML('beforeend', jabatanOptions);

  const rankSelect = document.getElementById('rank-formasi-select');
  rankSelect.innerHTML = formasi
    .map(
      (f) =>
        `<option value="${f.no}">#${f.no} | ${escapeHtml(f.jabatan)} - ${escapeHtml(f.unit_penempatan)} (${f.alokasi} kursi)</option>`
    )
    .join('');
}

function applyFormationFilters() {
  const q = document.getElementById('f-search').value.trim().toLowerCase();
  const jurusan = document.getElementById('f-jurusan').value;
  const jabatan = document.getElementById('f-jabatan').value;
  const kategori = document.getElementById('f-kategori').value;
  const khusus = document.getElementById('f-khusus').value;
  const sortMode = document.getElementById('f-sort').value;

  let list = state.master.formasi.map(getEffectiveFormasi);

  if (q) {
    list = list.filter((f) => {
      const hay = `${f.no} ${f.jabatan} ${f.unit_penempatan} ${f.kualifikasi_pendidikan.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }
  if (jurusan) {
    list = list.filter((f) => f.kualifikasi_pendidikan.includes(jurusan));
  }
  if (jabatan) {
    list = list.filter((f) => f.jabatan === jabatan);
  }
  if (kategori) {
    list = list.filter((f) => f.kategori_unit === kategori);
  }
  if (khusus === 'cum_laude') {
    list = list.filter((f) => (f.kuota_khusus?.cum_laude || 0) > 0);
  } else if (khusus === 'disabilitas') {
    list = list.filter((f) => f.kuota_khusus?.disabilitas_eligible);
  } else if (khusus === 'papua') {
    list = list.filter((f) => f.kuota_khusus?.papua_eligible);
  }

  list.sort((a, b) => {
    if (sortMode === 'rasio_asc') return a.rasio_keketatan - b.rasio_keketatan;
    if (sortMode === 'rasio_desc') return b.rasio_keketatan - a.rasio_keketatan;
    if (sortMode === 'grup_desc') return b.grup.total - a.grup.total || a.rasio_keketatan - b.rasio_keketatan;
    if (sortMode === 'alokasi_desc') return b.alokasi - a.alokasi;
    return a.no - b.no;
  });

  state.filteredFormasi = list;
  state.visibleCount = APP_CONFIG.PAGE_SIZE;
  renderFormationList();
}

function renderFormationList() {
  const list = state.filteredFormasi;
  const visible = list.slice(0, state.visibleCount);
  const countEl = document.getElementById('f-result-count');
  countEl.textContent = `Menampilkan ${visible.length} dari ${list.length} formasi`;

  const container = document.getElementById('formation-list');
  if (visible.length === 0) {
    container.innerHTML = `<div class="alert alert-info">Tidak ada formasi yang cocok dengan filter pencarian Anda. Coba reset filter atau ubah kata kunci.</div>`;
  } else {
    container.innerHTML = visible
      .map((f) => {
        const rasioBadge =
          f.rasio_keketatan >= 30
            ? 'badge-rose'
            : f.rasio_keketatan <= 5
            ? 'badge-emerald'
            : 'badge-amber';

        const khususBadges = [];
        if (f.kuota_khusus?.cum_laude > 0) {
          khususBadges.push(`<span class="badge badge-blue">Cum Laude: ${f.kuota_khusus.cum_laude}</span>`);
        }
        if (f.kuota_khusus?.disabilitas_eligible) {
          khususBadges.push(
            `<span class="badge badge-slate">Disabilitas${f.kuota_khusus.disabilitas ? `: ${f.kuota_khusus.disabilitas}` : ''}</span>`
          );
        }
        if (f.kuota_khusus?.papua_eligible) {
          khususBadges.push(`<span class="badge badge-slate">Wilayah Papua</span>`);
        }

        return `
          <article class="formation-row" data-open-formasi="${f.no}" tabindex="0" role="button">
            <div class="formation-top">
              <div>
                <div class="formation-no">#${String(f.no).padStart(3, '0')} (${escapeHtml(f.kategori_unit)})</div>
                <div class="formation-jabatan">${escapeHtml(f.jabatan)}</div>
                <div class="formation-unit">${escapeHtml(f.unit_penempatan)}</div>
              </div>
              <span class="badge num ${rasioBadge}">${fmtRasio(f.rasio_keketatan)}</span>
            </div>
            <div class="formation-metrics">
              <div class="metric-group">
                <span class="badge badge-navy num">Alokasi: ${f.alokasi}</span>
                <span class="badge badge-slate num">Submit: ${fmtNum(f.submit_estimasi)}</span>
                ${(f.grup.submit_setelah_13 || 0) > 0 ? `<span class="badge badge-accent num">+${f.grup.submit_setelah_13} pasca-13 Des</span>` : ''}
                <span class="badge badge-emerald num">Terdata Grup: ${f.grup.total}</span>
                ${(f.grup.by_admin?.MS || 0) > 0 ? `<span class="badge badge-emerald num">MS: ${f.grup.by_admin.MS}</span>` : ''}
                ${(f.grup.with_skd || 0) > 0 ? `<span class="badge badge-blue num">SKD: ${f.grup.with_skd}</span>` : ''}
                ${khususBadges.join('')}
              </div>
              <span class="formation-action-link">Rincian</span>
            </div>
          </article>
        `;
      })
      .join('');
  }

  const loadMoreBtn = document.getElementById('btn-load-more');
  loadMoreBtn.classList.toggle('hidden', visible.length >= list.length);
}

function openFormasiModal(no) {
  const base = state.master.formasi.find((x) => x.no === Number(no));
  if (!base) return;
  const f = getEffectiveFormasi(base);
  state.modalFormasiNo = f.no;

  document.getElementById('modal-no').textContent = `Formasi #${String(f.no).padStart(3, '0')} (${f.kategori_unit})`;
  document.getElementById('modal-jabatan').textContent = f.jabatan;
  document.getElementById('modal-unit').textContent = f.unit_penempatan;
  document.getElementById('modal-alokasi').textContent = fmtNum(f.alokasi);
  document.getElementById('modal-submit').textContent = fmtNum(f.submit_estimasi);
  document.getElementById('modal-grup').textContent = fmtNum(f.grup.total);

  const notesEl = document.getElementById('modal-khusus-notes');
  if (f.catatan_khusus && f.catatan_khusus.length > 0) {
    notesEl.innerHTML = `<div class="alert alert-info">${f.catatan_khusus.map(escapeHtml).join('<br>')}</div>`;
  } else {
    notesEl.innerHTML = '';
  }

  document.getElementById('modal-jurusan-tags').innerHTML = f.kualifikasi_pendidikan
    .map((j) => `<span class="tag-jurusan">${escapeHtml(j)}</span>`)
    .join('');

  renderModalParticipants(f.no);
  document.getElementById('modal-formasi').classList.remove('hidden');
}

function renderModalParticipants(no) {
  const onlyMs = Boolean(document.getElementById('modal-filter-ms')?.checked);
  let pendaftarDiFormasi = (state.summary?.pendaftar || []).filter(
    (p) => Number(p.formasi_no) === Number(no)
  );
  if (onlyMs) {
    pendaftarDiFormasi = pendaftarDiFormasi.filter((p) => p.status_admin === 'MS');
  }

  const pListEl = document.getElementById('modal-pendaftar-list');
  if (pendaftarDiFormasi.length === 0) {
    pListEl.innerHTML = onlyMs
      ? `<div class="rank-mini-sub">Belum ada peserta berstatus MS yang terdata pada formasi ini.</div>`
      : `<div class="rank-mini-sub">Belum ada anggota grup yang mengisi data untuk formasi ini. Jadilah yang pertama!</div>`;
    return;
  }

  pListEl.innerHTML = pendaftarDiFormasi
    .map((p) => {
      const kebLabel = JENIS_KEBUTUHAN[p.jenis_kebutuhan]?.shortLabel || 'Umum';
      const normStatus = normalizeStatusDaftar(p.status_daftar) || 'rencana';
      const statusMeta = STATUS_DAFTAR_META[normStatus] || STATUS_DAFTAR_META.rencana;
      const statusBadge = `<span class="badge ${statusMeta.badgeClass}">${escapeHtml(statusMeta.shortLabel)}</span>`;
      const adminMeta = STATUS_ADMIN_META[p.status_admin];
      const adminBadge =
        adminMeta && p.status_admin !== 'BELUM'
          ? `<span class="badge ${adminMeta.badgeClass}">${escapeHtml(adminMeta.shortLabel)}</span>`
          : '';
      const verifiedBadge =
        p.verifikasi_status === 'VERIFIED'
          ? '<span class="badge badge-accent">Terverifikasi</span>'
          : '';
      const skdBadge =
        p.total_skd !== null && p.total_skd !== '' && p.total_skd !== undefined
          ? `<span class="badge badge-blue num">SKD: ${p.total_skd}</span>`
          : '';
      const finalBadge =
        p.nilai_akhir !== null && p.nilai_akhir !== '' && p.nilai_akhir !== undefined
          ? `<span class="badge badge-navy num">Akhir: ${p.nilai_akhir}</span>`
          : '';

      return `
        <div class="ledger-row ledger-row-static">
          <div class="rank-mini-left">
            <div class="rank-mini-title">
              ${escapeHtml(p.nama_tampilan)}
              ${p.username_public ? `<span class="participant-username-inline">(${escapeHtml(p.username_public)})</span>` : ''}
            </div>
            <div class="rank-mini-sub">
              ${escapeHtml(kebLabel)}${p.kualifikasi ? `, ${escapeHtml(p.kualifikasi)}` : ''}${p.domisili_provinsi ? `, ${escapeHtml(p.domisili_provinsi)}` : ''}
            </div>
          </div>
          <div class="participant-badges">
            ${statusBadge}
            ${adminBadge}
            ${verifiedBadge}
            ${skdBadge}
            ${finalBadge}
          </div>
        </div>
      `;
    })
    .join('');
}

function closeFormasiModal() {
  document.getElementById('modal-formasi').classList.add('hidden');
}

/* ==================== TAB 3: FORM PICKER & SUBMIT ==================== */
function renderFormIdentity() {
  const id = state.identity;
  const badge = document.getElementById('identity-badge');
  const wrapPrivacy = document.getElementById('wrap-tg-privacy');
  const tgPreview = document.getElementById('tg-username-preview');

  if (id.source === 'telegram') {
    badge.textContent = `Telegram: ${id.default_name}`;
    badge.className = 'badge badge-emerald';
    if (id.username_tg) {
      wrapPrivacy.classList.remove('hidden');
      tgPreview.textContent = `@${id.username_tg}`;
    } else {
      wrapPrivacy.classList.add('hidden');
    }
    if (!document.getElementById('inp-nama').value && id.default_name) {
      document.getElementById('inp-nama').value = id.default_name;
    }
  } else {
    badge.textContent = `Kode Browser: ${id.user_key.slice(0, 10)}`;
    badge.className = 'badge badge-blue';
    wrapPrivacy.classList.add('hidden');
  }
}

function renderPickerDropdown() {
  const q = document.getElementById('inp-formasi-search').value.trim().toLowerCase();
  const jurusan = document.getElementById('inp-picker-jurusan').value;
  const selectedNo = Number(document.getElementById('inp-formasi-no').value || 0);

  let list = state.master.formasi;
  if (jurusan) {
    list = list.filter((f) => f.kualifikasi_pendidikan.includes(jurusan));
  }
  if (q) {
    list = list.filter((f) => `${f.no} ${f.jabatan} ${f.unit_penempatan}`.toLowerCase().includes(q));
  }

  const sliced = list.slice(0, 40);
  const dd = document.getElementById('picker-dropdown');
  if (sliced.length === 0) {
    dd.innerHTML = `<div class="picker-option picker-empty">Tidak ada formasi cocok. Coba ubah filter jurusan atau kata kunci.</div>`;
    return;
  }

  dd.innerHTML = sliced
    .map(
      (f) => `
      <div class="picker-option ${f.no === selectedNo ? 'selected' : ''}" data-pick-formasi="${f.no}" tabindex="0" role="button">
        <div class="picker-title">#${f.no} ${escapeHtml(f.jabatan)}</div>
        <div class="picker-meta">${escapeHtml(f.unit_penempatan)} (${f.alokasi} kursi, rasio 1:${f.rasio_keketatan})</div>
      </div>
    `
    )
    .join('');
}

function selectFormasiInForm(no, preferredKualifikasi = '') {
  const f = state.master.formasi.find((x) => x.no === Number(no));
  if (!f) return;

  document.getElementById('inp-formasi-no').value = String(f.no);
  document.getElementById('selected-formasi-box').classList.remove('hidden');
  document.getElementById('selected-formasi-title').textContent = `#${f.no} ${f.jabatan} (${f.alokasi} kursi)`;
  document.getElementById('selected-formasi-unit').textContent = f.unit_penempatan;

  const kualSelect = document.getElementById('inp-kualifikasi');
  kualSelect.innerHTML =
    '<option value="">Pilih jurusan sesuai ijazah</option>' +
    f.kualifikasi_pendidikan.map((j) => `<option value="${escapeHtml(j)}">${escapeHtml(j)}</option>`).join('');

  const pickerJur = document.getElementById('inp-picker-jurusan').value;
  if (preferredKualifikasi && f.kualifikasi_pendidikan.includes(preferredKualifikasi)) {
    kualSelect.value = preferredKualifikasi;
  } else if (pickerJur && f.kualifikasi_pendidikan.includes(pickerJur)) {
    kualSelect.value = pickerJur;
  }

  updateQuotaAlertInForm();
  renderPickerDropdown();
}

function updateQuotaAlertInForm() {
  const no = Number(document.getElementById('inp-formasi-no').value || 0);
  const keb = document.getElementById('inp-kebutuhan').value;
  const alertEl = document.getElementById('selected-formasi-quota-alert');
  if (!no) {
    alertEl.classList.add('hidden');
    return;
  }
  const f = state.master.formasi.find((x) => x.no === no);
  const info = getFormationQuotaInfo(f, keb);
  alertEl.textContent = info.note;
  alertEl.classList.remove('hidden');
  alertEl.className = info.eligible ? 'alert alert-info' : 'alert alert-warn';
}

function updateSkdVisibilityAndEval() {
  const sumber = document.getElementById('inp-sumber-skd').value;
  const keb = document.getElementById('inp-kebutuhan').value;
  const wrap = document.getElementById('wrap-skd-inputs');
  const toggleSkd = document.getElementById('inp-toggle-skd');
  const phase = getActivePhaseCode();
  const hasExistingScore =
    document.getElementById('inp-twk').value !== '' ||
    document.getElementById('inp-tiu').value !== '' ||
    document.getElementById('inp-tkp').value !== '';

  const showSkd =
    sumber === 'skd_2024' ||
    hasExistingScore ||
    phase === 'FASE_3_SKD' ||
    phase === 'FASE_4_SKB' ||
    Boolean(toggleSkd?.checked);

  wrap.classList.toggle('hidden', !showSkd);

  const rule = JENIS_KEBUTUHAN[keb] || JENIS_KEBUTUHAN.umum;
  document.getElementById('pg-rule-hint').textContent = `Ambang Batas ${rule.label}: ${rule.pgDesc}`;

  const twk = document.getElementById('inp-twk').value;
  const tiu = document.getElementById('inp-tiu').value;
  const tkp = document.getElementById('inp-tkp').value;
  const evalEl = document.getElementById('skd-live-eval');

  if (twk === '' && tiu === '' && tkp === '') {
    evalEl.textContent = '';
    updateSkbVisibilityAndEval();
    return;
  }
  if (twk === '' || tiu === '' || tkp === '') {
    evalEl.innerHTML = `<span class="eval-warn">Lengkapi ketiga nilai TWK, TIU, dan TKP.</span>`;
    updateSkbVisibilityAndEval();
    return;
  }
  const v = validateSkdScores(twk, tiu, tkp);
  if (!v.valid) {
    evalEl.innerHTML = `<span class="eval-error">${escapeHtml(v.errors[0])}</span>`;
    updateSkbVisibilityAndEval();
    return;
  }
  const pg = evaluatePassingGrade(keb, twk, tiu, tkp);
  evalEl.innerHTML = pg.passed
    ? `<span class="eval-ok">Total: ${pg.total} (${pg.statusLabel}, P/L)</span>`
    : `<span class="eval-error">Total: ${pg.total} (${pg.statusLabel}, TL)</span>`;

  updateSkbVisibilityAndEval();
}

function updateSkbVisibilityAndEval() {
  const wrap = document.getElementById('wrap-skb-inputs');
  if (!wrap) return;

  const toggleSkb = document.getElementById('inp-toggle-skb');
  const phase = getActivePhaseCode();
  const skbSoal = document.getElementById('inp-skb-soal').value;
  const skbCatInput = document.getElementById('inp-skb-cat');
  const skbNonCatInput = document.getElementById('inp-skb-noncat');
  const skbCat = skbCatInput.value;
  const skbNonCat = skbNonCatInput.value;
  const evalEl = document.getElementById('skb-live-eval');

  const maxCat = Number(skbSoal) === 80 ? 400 : 500;
  skbCatInput.max = String(maxCat);
  skbCatInput.placeholder = `0 s.d. ${maxCat}`;

  const hasExistingSkb = skbCat !== '' || skbNonCat !== '';
  const showSkb = hasExistingSkb || phase === 'FASE_4_SKB' || Boolean(toggleSkb?.checked);
  wrap.classList.toggle('hidden', !showSkb);

  if (skbCat === '' && skbNonCat === '') {
    evalEl.textContent = '';
    return;
  }
  if (skbCat === '' && skbNonCat !== '') {
    evalEl.innerHTML = `<span class="eval-warn">Isi skor SKB CAT terlebih dahulu jika mengisi SKB Non-CAT.</span>`;
    return;
  }

  const vSkb = validateSkbScores(skbCat, skbSoal, skbNonCat);
  if (!vSkb.valid) {
    evalEl.innerHTML = `<span class="eval-error">${escapeHtml(vSkb.errors[0])}</span>`;
    return;
  }

  const twk = document.getElementById('inp-twk').value;
  const tiu = document.getElementById('inp-tiu').value;
  const tkp = document.getElementById('inp-tkp').value;
  if (twk === '' || tiu === '' || tkp === '' || !validateSkdScores(twk, tiu, tkp).valid) {
    evalEl.innerHTML = `<span class="eval-warn">Skor SKB valid. Lengkapi nilai TWK, TIU, dan TKP di atas untuk menghitung Nilai Akhir.</span>`;
    return;
  }

  const weights = getConfiguredWeights();
  const res = calculateFinalIntegration({
    twk,
    tiu,
    tkp,
    skbCatRaw: skbCat,
    skbSoalCount: skbSoal,
    skbNonCatScore: skbNonCat === '' ? null : skbNonCat,
    skbCatWeight: skbNonCat === '' ? 1.0 : 0.7,
    skdWeight: weights.skdWeight,
    skbWeight: weights.skbWeight,
  });

  evalEl.innerHTML = `<span class="eval-ok">SKD (${Math.round(weights.skdWeight * 100)}%): ${res.skdContrib} + SKB (${Math.round(weights.skbWeight * 100)}%): ${res.skbContrib} = Nilai Akhir: ${res.finalScore}</span>`;
}

function updateStatusDaftarHint() {
  const val = normalizeStatusDaftar(document.getElementById('inp-status-daftar')?.value || '');
  const hintEl = document.getElementById('status-daftar-hint');
  if (!hintEl) return;
  hintEl.textContent =
    STATUS_DAFTAR_META[val]?.hint ||
    'Pilih apakah Anda sudah submit s.d. 13 Des, setelah 13 Des, atau baru rencana agar tidak terjadi double count.';
}

function hydrateMyForm(profile) {
  if (!profile) return;
  state.myProfile = profile;
  document.getElementById('form-title').textContent = 'Update Data Pendaftar Saya';
  document.getElementById('btn-submit-form').textContent = 'Update Data Saya';
  document.getElementById('btn-delete-form').classList.remove('hidden');

  document.getElementById('inp-nama').value = profile.nama_tampilan || '';
  document.getElementById('inp-show-username').checked = Boolean(profile.show_username);
  document.getElementById('inp-kebutuhan').value = profile.jenis_kebutuhan || 'umum';
  document.getElementById('inp-status-daftar').value = normalizeStatusDaftar(profile.status_daftar) || 'rencana';
  updateStatusDaftarHint();
  document.getElementById('inp-domisili').value = profile.domisili_provinsi || '';
  document.getElementById('inp-sumber-skd').value = profile.sumber_skd || 'skd_2026';
  document.getElementById('inp-status-admin').value = profile.status_admin || 'BELUM';

  document.getElementById('inp-twk').value = profile.twk ?? '';
  document.getElementById('inp-tiu').value = profile.tiu ?? '';
  document.getElementById('inp-tkp').value = profile.tkp ?? '';

  document.getElementById('inp-skb-soal').value = String(profile.skb_soal_count || 100);
  document.getElementById('inp-skb-cat').value = profile.skb_cat ?? '';
  document.getElementById('inp-skb-noncat').value = profile.skb_non_cat ?? '';

  if (profile.formasi_no) {
    selectFormasiInForm(profile.formasi_no, profile.kualifikasi || '');
  }
  updateSkdVisibilityAndEval();
}

/* ==================== TAB 4: LEADERBOARD & KALKULATOR ==================== */
function filterRankFormasiDropdown() {
  const q = document.getElementById('rank-formasi-search').value.trim().toLowerCase();
  const select = document.getElementById('rank-formasi-select');
  const prev = select.value;

  const list = q
    ? state.master.formasi.filter((f) => `${f.no} ${f.jabatan} ${f.unit_penempatan}`.toLowerCase().includes(q))
    : state.master.formasi;

  select.innerHTML = list
    .map(
      (f) =>
        `<option value="${f.no}">#${f.no} | ${escapeHtml(f.jabatan)} - ${escapeHtml(f.unit_penempatan)} (${f.alokasi} kursi)</option>`
    )
    .join('');

  if (list.some((f) => String(f.no) === prev)) {
    select.value = prev;
  }
  renderRankingTable();
}

function setRankMode(mode, byUser = false, skipRender = false) {
  state.rankMode = mode === 'final' ? 'final' : 'skd';
  if (byUser) state.rankModeUserPicked = true;

  const btnSkd = document.getElementById('btn-rank-mode-skd');
  const btnFinal = document.getElementById('btn-rank-mode-final');
  const subEl = document.getElementById('rank-mode-sub');
  if (btnSkd) {
    btnSkd.classList.toggle('active', state.rankMode === 'skd');
    btnSkd.setAttribute('aria-pressed', String(state.rankMode === 'skd'));
  }
  if (btnFinal) {
    btnFinal.classList.toggle('active', state.rankMode === 'final');
    btnFinal.setAttribute('aria-pressed', String(state.rankMode === 'final'));
  }
  if (subEl) {
    subEl.textContent =
      state.rankMode === 'final'
        ? 'Integrasi akhir standar BKN (SKD 40% + SKB 60%) dengan batas Zona Lulus Final (1x Alokasi)'
        : 'Urutan otomatis standar BKN (Lulus PG, Total, TKP, TIU, TWK) dengan batas Zona Lolos SKB (3x Alokasi)';
  }

  if (!skipRender && state.master) {
    renderRankingTable();
  }
}

function renderRankingTable() {
  const formasiNo = Number(document.getElementById('rank-formasi-select').value || 0);
  const keb = document.getElementById('rank-kebutuhan-select').value;
  const adminFilter = document.getElementById('rank-filter-admin')?.value || 'exclude_tms';
  const formasi = state.master.formasi.find((f) => f.no === formasiNo);
  const quotaInfo = getFormationQuotaInfo(formasi, keb);
  const quota = quotaInfo.quota || formasi?.alokasi || 1;
  const skbSlots = Math.max(3, quota * 3);
  const finalSlots = Math.max(1, quota);
  const weights = getConfiguredWeights();

  const thead = document.getElementById('ranking-thead');
  const tbody = document.querySelector('#ranking-table tbody');
  const emptyEl = document.getElementById('ranking-empty');

  const passesAdminFilter = (p) => {
    const st = p.status_admin || 'BELUM';
    if (adminFilter === 'ms_only') return st === 'MS';
    if (adminFilter === 'exclude_tms') return st !== 'TMS';
    return true;
  };

  if (state.rankMode === 'final') {
    document.getElementById('rank-zona-info').textContent =
      `Estimasi kuota kebutuhan ini: ${quotaInfo.quota || 0} kursi. Batas Zona Lulus Final: Top ${finalSlots} (lulus PG SKD + nilai SKB).`;

    if (thead) {
      thead.innerHTML = `
        <tr>
          <th class="num">#</th>
          <th>Nama</th>
          <th class="num">SKD (${Math.round(weights.skdWeight * 100)}%)</th>
          <th class="num">SKB CAT</th>
          <th class="num">SKB (${Math.round(weights.skbWeight * 100)}%)</th>
          <th class="num">Akhir</th>
          <th>Ket</th>
        </tr>
      `;
    }

    const rows = (state.summary?.pendaftar || [])
      .filter(
        (p) =>
          Number(p.formasi_no) === formasiNo &&
          p.jenis_kebutuhan === keb &&
          passesAdminFilter(p) &&
          p.total_skd !== null &&
          p.total_skd !== '' &&
          ((p.skb_cat !== null && p.skb_cat !== '' && p.skb_cat !== undefined) ||
            (p.nilai_akhir !== null && p.nilai_akhir !== '' && p.nilai_akhir !== undefined))
      )
      .map((p) => {
        const pg = evaluatePassingGrade(keb, p.twk, p.tiu, p.tkp);
        const calc = calculateFinalIntegration({
          twk: p.twk,
          tiu: p.tiu,
          tkp: p.tkp,
          skbCatRaw: p.skb_cat ?? 0,
          skbSoalCount: p.skb_soal_count || 100,
          skbNonCatScore: p.skb_non_cat ?? null,
          skbCatWeight: p.skb_non_cat !== null && p.skb_non_cat !== '' && p.skb_non_cat !== undefined ? 0.7 : 1.0,
          skdWeight: weights.skdWeight,
          skbWeight: weights.skbWeight,
        });
        const finalVal =
          p.nilai_akhir !== null && p.nilai_akhir !== '' && p.nilai_akhir !== undefined
            ? Number(p.nilai_akhir)
            : calc.finalScore;
        return {
          ...p,
          pgPassed: pg.passed,
          pgCode: pg.statusCode,
          skdContrib: calc.skdContrib,
          skbContrib: calc.skbContrib,
          skbScaled100: calc.skbScaled100,
          nilai_akhir: finalVal,
        };
      })
      .sort(compareFinalCandidates);

    if (rows.length === 0) {
      tbody.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }

    emptyEl.classList.add('hidden');
    let html = '';
    let cutoffInserted = false;

    rows.forEach((r, idx) => {
      const rank = idx + 1;
      const inZonaLulus = r.pgPassed && rank <= finalSlots;
      if (!cutoffInserted && (!r.pgPassed || rank > finalSlots)) {
        cutoffInserted = true;
        html += `<tr class="row-cutoff"><td colspan="7">Batas Zona Lulus Final 1x Alokasi (${finalSlots} kursi)</td></tr>`;
      }
      const adminMeta = STATUS_ADMIN_META[r.status_admin];
      const adminChip =
        adminMeta && r.status_admin !== 'BELUM'
          ? `<span class="badge ${adminMeta.badgeClass}">${escapeHtml(adminMeta.shortLabel)}</span>`
          : '';
      const verifiedChip = r.verifikasi_status === 'VERIFIED' ? `<span class="badge badge-accent">Terverifikasi</span>` : '';

      html += `
        <tr class="${inZonaLulus ? 'row-zona-aman' : ''}">
          <td class="num"><strong>${rank}</strong></td>
          <td>
            <strong>${escapeHtml(r.nama_tampilan)}</strong>
            ${r.username_public ? `<div class="participant-username">${escapeHtml(r.username_public)}</div>` : ''}
            <div class="participant-badges">${adminChip}${verifiedChip}</div>
          </td>
          <td class="num">${r.skdContrib}</td>
          <td class="num">${r.skb_cat ?? '-'}</td>
          <td class="num">${r.skbContrib}</td>
          <td class="num"><strong>${r.nilai_akhir}</strong></td>
          <td><span class="badge ${inZonaLulus ? 'badge-emerald' : r.pgPassed ? 'badge-navy' : 'badge-rose'}">${inZonaLulus ? 'P/L' : r.pgCode}</span></td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
    return;
  }

  document.getElementById('rank-zona-info').textContent =
    `Estimasi kuota kebutuhan ini: ${quotaInfo.quota || 0} kursi. Batas Zona Lolos SKB: Top ${skbSlots} (yang memenuhi PG).`;

  if (thead) {
    thead.innerHTML = `
      <tr>
        <th class="num">#</th>
        <th>Nama</th>
        <th>Status</th>
        <th class="num">TWK</th>
        <th class="num">TIU</th>
        <th class="num">TKP</th>
        <th class="num">Total</th>
        <th>Ket PG</th>
      </tr>
    `;
  }

  const rows = (state.summary?.pendaftar || [])
    .filter(
      (p) =>
        Number(p.formasi_no) === formasiNo &&
        p.jenis_kebutuhan === keb &&
        passesAdminFilter(p) &&
        p.total_skd !== null &&
        p.total_skd !== ''
    )
    .map((p) => {
      const pg = evaluatePassingGrade(keb, p.twk, p.tiu, p.tkp);
      return { ...p, pgPassed: pg.passed, pgCode: pg.statusCode };
    })
    .sort(compareSkdCandidates);

  if (rows.length === 0) {
    tbody.innerHTML = '';
    emptyEl.classList.remove('hidden');
    return;
  }

  emptyEl.classList.add('hidden');
  let html = '';
  let cutoffInserted = false;

  rows.forEach((r, idx) => {
    const rank = idx + 1;
    const inZonaAman = r.pgPassed && rank <= skbSlots;
    if (!cutoffInserted && (!r.pgPassed || rank > skbSlots)) {
      cutoffInserted = true;
      html += `<tr class="row-cutoff"><td colspan="8">Batas Zona Aman 3x Alokasi ke SKB (${skbSlots} peserta P/L)</td></tr>`;
    }

    const adminMeta = STATUS_ADMIN_META[r.status_admin];
    const adminChip =
      adminMeta && r.status_admin !== 'BELUM'
        ? `<span class="badge ${adminMeta.badgeClass}">${escapeHtml(adminMeta.shortLabel)}</span>`
        : '';
    const verifiedChip = r.verifikasi_status === 'VERIFIED' ? `<span class="badge badge-accent">Terverifikasi</span>` : '';

    html += `
      <tr class="${inZonaAman ? 'row-zona-aman' : ''}">
        <td class="num"><strong>${rank}</strong></td>
        <td>
          <strong>${escapeHtml(r.nama_tampilan)}</strong>
          ${r.username_public ? `<div class="participant-username">${escapeHtml(r.username_public)}</div>` : ''}
        </td>
        <td>
          <div class="participant-badges">
            <span class="badge ${r.sumber_skd === 'skd_2024' ? 'badge-blue' : 'badge-slate'}">${r.sumber_skd === 'skd_2024' ? 'SKD 2024' : 'SKD 2026'}</span>
            ${adminChip}
            ${verifiedChip}
          </div>
        </td>
        <td class="num">${r.twk ?? '-'}</td>
        <td class="num">${r.tiu ?? '-'}</td>
        <td class="num">${r.tkp ?? '-'}</td>
        <td class="num"><strong>${r.total_skd ?? '-'}</strong></td>
        <td><span class="badge ${r.pgPassed ? 'badge-emerald' : 'badge-rose'}">${r.pgCode}</span></td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

function updateSimulator() {
  const keb = document.getElementById('sim-kebutuhan').value;
  const twk = document.getElementById('sim-twk').value;
  const tiu = document.getElementById('sim-tiu').value;
  const tkp = document.getElementById('sim-tkp').value;
  const skbSoal = document.getElementById('sim-skb-soal').value;
  const skbRawEl = document.getElementById('sim-skb-raw');
  skbRawEl.max = Number(skbSoal) === 80 ? '400' : '500';
  const skbRaw = skbRawEl.value;
  const skbNonCat = document.getElementById('sim-skb-noncat').value;
  const weights = getConfiguredWeights();

  const pg = evaluatePassingGrade(keb, twk, tiu, tkp);
  const res = calculateFinalIntegration({
    twk,
    tiu,
    tkp,
    skbCatRaw: skbRaw,
    skbSoalCount: skbSoal,
    skbNonCatScore: skbNonCat === '' ? null : skbNonCat,
    skbCatWeight: skbNonCat === '' ? 1.0 : 0.7,
    skdWeight: weights.skdWeight,
    skbWeight: weights.skbWeight,
  });

  const box = document.getElementById('sim-result-box');
  box.innerHTML = `
    <div class="sim-grid">
      <div class="sim-breakdown">
        <div class="sim-line">
          SKD: <strong class="num">${res.totalSkd} / 550</strong> (<span class="num">${res.skdScaled100}</span>), Bobot ${Math.round(weights.skdWeight * 100)}%: <strong class="num">${res.skdContrib}</strong>
        </div>
        <div class="sim-line">
          SKB: <strong class="num">${res.skbScaled100} / 100</strong>, Bobot ${Math.round(weights.skbWeight * 100)}%: <strong class="num">${res.skbContrib}</strong>
        </div>
      </div>
      <div class="sim-total">
        <span class="badge ${pg.passed ? 'badge-emerald' : 'badge-rose'}">${pg.statusLabel}</span>
        <div class="sim-final-score">
          Nilai Akhir: ${res.finalScore}
        </div>
      </div>
    </div>
  `;
}

async function reloadSummary(forceRefresh = false) {
  const btn = document.getElementById('btn-refresh');
  const btnText = document.getElementById('btn-refresh-text');
  btn.disabled = true;
  if (btnText) btnText.textContent = 'Memuat…';
  try {
    state.summary = await fetchSummary({ forceRefresh });
    renderModeIndicator();
    renderDashboard();
    applyFormationFilters();
    renderRankingTable();
    updateSkdVisibilityAndEval();
    updateSimulator();
  } catch (err) {
    console.error(err);
  } finally {
    btn.disabled = false;
    if (btnText) btnText.textContent = 'Refresh';
  }
}

function bindEvents() {
  // Navigation tabs
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('btn-cta-isi-dari-dash').addEventListener('click', () => switchTab('daftar'));
  document.getElementById('btn-refresh').addEventListener('click', () => reloadSummary(true));

  // Formation filters
  ['f-search', 'f-jurusan', 'f-jabatan', 'f-kategori', 'f-khusus', 'f-sort'].forEach((id) => {
    const evt = id === 'f-search' ? 'input' : 'change';
    document.getElementById(id).addEventListener(evt, applyFormationFilters);
  });

  document.getElementById('btn-reset-filter').addEventListener('click', () => {
    document.getElementById('f-search').value = '';
    document.getElementById('f-jurusan').value = '';
    document.getElementById('f-jabatan').value = '';
    document.getElementById('f-kategori').value = '';
    document.getElementById('f-khusus').value = '';
    document.getElementById('f-sort').value = 'rasio_asc';
    applyFormationFilters();
  });

  document.getElementById('btn-load-more').addEventListener('click', () => {
    state.visibleCount += APP_CONFIG.PAGE_SIZE;
    renderFormationList();
  });

  // Delegated click & keyboard activation for opening formation detail modal
  document.addEventListener('click', (e) => {
    const card = e.target.closest('[data-open-formasi]');
    if (card) {
      openFormasiModal(card.dataset.openFormasi);
      return;
    }
    const pick = e.target.closest('[data-pick-formasi]');
    if (pick) {
      selectFormasiInForm(pick.dataset.pickFormasi);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const modal = document.getElementById('modal-formasi');
      if (modal && !modal.classList.contains('hidden')) {
        closeFormasiModal();
      }
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('.formation-row[data-open-formasi]');
      if (card) {
        e.preventDefault();
        openFormasiModal(card.dataset.openFormasi);
        return;
      }
      const pick = e.target.closest('[data-pick-formasi]');
      if (pick) {
        e.preventDefault();
        selectFormasiInForm(pick.dataset.pickFormasi);
      }
    }
  });

  // Modal actions
  document.getElementById('modal-close').addEventListener('click', closeFormasiModal);
  document.getElementById('modal-formasi').addEventListener('click', (e) => {
    if (e.target.id === 'modal-formasi') closeFormasiModal();
  });
  document.getElementById('modal-btn-pilih').addEventListener('click', () => {
    const no = state.modalFormasiNo;
    closeFormasiModal();
    selectFormasiInForm(no);
    switchTab('daftar');
  });
  document.getElementById('modal-btn-ranking').addEventListener('click', () => {
    const no = state.modalFormasiNo;
    closeFormasiModal();
    document.getElementById('rank-formasi-search').value = '';
    filterRankFormasiDropdown();
    document.getElementById('rank-formasi-select').value = String(no);
    renderRankingTable();
    switchTab('ranking');
  });

  // Form controls
  document.getElementById('demo-phase-select')?.addEventListener('change', (e) => {
    setDemoPhase(e.target.value);
    state.rankModeUserPicked = false;
    reloadSummary(true);
  });
  document.getElementById('modal-filter-ms')?.addEventListener('change', () => {
    if (state.modalFormasiNo) renderModalParticipants(state.modalFormasiNo);
  });
  document.getElementById('inp-formasi-search').addEventListener('input', renderPickerDropdown);
  document.getElementById('inp-picker-jurusan').addEventListener('change', renderPickerDropdown);
  document.getElementById('inp-kebutuhan').addEventListener('change', () => {
    updateQuotaAlertInForm();
    updateSkdVisibilityAndEval();
  });
  document.getElementById('inp-sumber-skd').addEventListener('change', updateSkdVisibilityAndEval);
  document.getElementById('inp-status-daftar').addEventListener('change', updateStatusDaftarHint);
  document.getElementById('inp-toggle-skd')?.addEventListener('change', updateSkdVisibilityAndEval);
  document.getElementById('inp-toggle-skb')?.addEventListener('change', updateSkbVisibilityAndEval);
  ['inp-twk', 'inp-tiu', 'inp-tkp'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateSkdVisibilityAndEval);
  });
  document.getElementById('inp-skb-soal')?.addEventListener('change', updateSkbVisibilityAndEval);
  ['inp-skb-cat', 'inp-skb-noncat'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', updateSkbVisibilityAndEval);
  });

  document.getElementById('pendaftar-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('form-feedback');
    feedback.classList.add('hidden');

    const statusDaftar = normalizeStatusDaftar(document.getElementById('inp-status-daftar').value);
    if (!statusDaftar) {
      feedback.className = 'alert alert-error';
      feedback.textContent = 'Silakan pilih status dan waktu submit Anda (s.d. 13 Des, setelah 13 Des, atau rencana).';
      feedback.classList.remove('hidden');
      return;
    }

    const formasiNo = Number(document.getElementById('inp-formasi-no').value || 0);
    if (!formasiNo) {
      feedback.className = 'alert alert-error';
      feedback.textContent = 'Silakan pilih salah satu dari 509 formasi terlebih dahulu.';
      feedback.classList.remove('hidden');
      return;
    }

    const twk = document.getElementById('inp-twk').value;
    const tiu = document.getElementById('inp-tiu').value;
    const tkp = document.getElementById('inp-tkp').value;
    const hasSkd = twk !== '' || tiu !== '' || tkp !== '';
    if (hasSkd) {
      if (twk === '' || tiu === '' || tkp === '') {
        feedback.className = 'alert alert-error';
        feedback.textContent = 'Jika ingin mengisi nilai SKD, harap lengkapi ketiga komponen: TWK, TIU, dan TKP.';
        feedback.classList.remove('hidden');
        return;
      }
      const v = validateSkdScores(twk, tiu, tkp);
      if (!v.valid) {
        feedback.className = 'alert alert-error';
        feedback.textContent = v.errors.join(' ');
        feedback.classList.remove('hidden');
        return;
      }
    }

    const skbSoalCount = document.getElementById('inp-skb-soal')?.value || '100';
    const skbCat = document.getElementById('inp-skb-cat')?.value ?? '';
    const skbNonCat = document.getElementById('inp-skb-noncat')?.value ?? '';
    const hasSkb = skbCat !== '' || skbNonCat !== '';
    let computedFinalScore = '';
    if (hasSkb) {
      if (!hasSkd) {
        feedback.className = 'alert alert-error';
        feedback.textContent = 'Isi nilai SKD (TWK, TIU, TKP) terlebih dahulu sebelum mengisi skor SKB.';
        feedback.classList.remove('hidden');
        return;
      }
      const vSkb = validateSkbScores(skbCat, skbSoalCount, skbNonCat);
      if (!vSkb.valid) {
        feedback.className = 'alert alert-error';
        feedback.textContent = vSkb.errors.join(' ');
        feedback.classList.remove('hidden');
        return;
      }
      const weights = getConfiguredWeights();
      computedFinalScore = calculateFinalIntegration({
        twk,
        tiu,
        tkp,
        skbCatRaw: skbCat,
        skbSoalCount,
        skbNonCatScore: skbNonCat === '' ? null : skbNonCat,
        skbCatWeight: skbNonCat === '' ? 1.0 : 0.7,
        skdWeight: weights.skdWeight,
        skbWeight: weights.skbWeight,
      }).finalScore;
    }

    const selectedFormasi = state.master.formasi.find((f) => f.no === formasiNo);
    const submitBtn = document.getElementById('btn-submit-form');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Menyimpan…';

    try {
      const payload = {
        user_key: state.identity.user_key,
        telegram_id: state.identity.telegram_id,
        username_tg: state.identity.username_tg,
        tg_init_data: state.identity.tg_init_data,
        show_username: document.getElementById('inp-show-username').checked,
        nama_tampilan: document.getElementById('inp-nama').value.trim(),
        jenis_kebutuhan: document.getElementById('inp-kebutuhan').value,
        formasi_no: formasiNo,
        jabatan: selectedFormasi?.jabatan || '',
        unit_penempatan: selectedFormasi?.unit_penempatan || '',
        kualifikasi: document.getElementById('inp-kualifikasi').value,
        domisili_provinsi: document.getElementById('inp-domisili').value.trim(),
        status_daftar: statusDaftar,
        sumber_skd: document.getElementById('inp-sumber-skd').value,
        status_admin: document.getElementById('inp-status-admin').value,
        twk,
        tiu,
        tkp,
        skb_soal_count: skbSoalCount,
        skb_cat: skbCat,
        skb_non_cat: skbNonCat,
        nilai_akhir: computedFinalScore,
      };

      const res = await submitProfile(payload);
      hydrateMyForm(res.profile);
      await reloadSummary(true);

      feedback.className = 'alert alert-success';
      feedback.textContent = isLiveMode()
        ? 'Berhasil! Data Anda telah tersimpan di Google Sheets komunitas.'
        : 'Berhasil (Mode Demo)! Data Anda tersimpan di browser dan langsung muncul di statistik.';
      feedback.classList.remove('hidden');
    } catch (err) {
      feedback.className = 'alert alert-error';
      feedback.textContent = err.message || 'Terjadi kesalahan saat menyimpan data.';
      feedback.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = state.myProfile ? 'Update Data Saya' : 'Simpan Data Saya';
    }
  });

  document.getElementById('btn-delete-form').addEventListener('click', async () => {
    if (!confirm('Yakin ingin menghapus data Anda dari Radar CPNS BGN 2026?')) return;
    try {
      await deleteProfile(state.identity);
      state.myProfile = null;
      document.getElementById('pendaftar-form').reset();
      document.getElementById('inp-formasi-no').value = '';
      document.getElementById('selected-formasi-box').classList.add('hidden');
      document.getElementById('btn-delete-form').classList.add('hidden');
      document.getElementById('form-title').textContent = 'Isi Data Pendaftar Grup (Sukarela)';
      document.getElementById('btn-submit-form').textContent = 'Simpan Data Saya';
      renderFormIdentity();
      updateStatusDaftarHint();
      updateSkdVisibilityAndEval();
      await reloadSummary(true);
    } catch (err) {
      alert(err.message || 'Gagal menghapus data.');
    }
  });

  // Ranking & Simulator
  document.getElementById('btn-rank-mode-skd')?.addEventListener('click', () => setRankMode('skd', true));
  document.getElementById('btn-rank-mode-final')?.addEventListener('click', () => setRankMode('final', true));
  document.getElementById('rank-formasi-search').addEventListener('input', filterRankFormasiDropdown);
  document.getElementById('rank-formasi-select').addEventListener('change', renderRankingTable);
  document.getElementById('rank-kebutuhan-select').addEventListener('change', renderRankingTable);
  document.getElementById('rank-filter-admin')?.addEventListener('change', renderRankingTable);

  ['sim-kebutuhan', 'sim-twk', 'sim-tiu', 'sim-tkp', 'sim-skb-soal', 'sim-skb-raw', 'sim-skb-noncat'].forEach((id) => {
    const evt = id.includes('kebutuhan') || id.includes('soal') ? 'change' : 'input';
    document.getElementById(id).addEventListener(evt, updateSimulator);
  });
}

async function bootstrap() {
  initTelegramSdk();
  updateCountdown();
  setInterval(updateCountdown, 30000);

  state.identity = getIdentity();
  renderFormIdentity();

  const masterRes = await fetch('./data/formasi_bgn_2026.json');
  if (!masterRes.ok) {
    throw new Error('Gagal memuat master data 509 formasi.');
  }
  state.master = await masterRes.json();

  populateSelectOptions();
  renderPickerDropdown();
  updateSimulator();
  bindEvents();

  const initialHash = window.location.hash.replace('#', '');
  if (['dashboard', 'formasi', 'daftar', 'ranking'].includes(initialHash)) {
    switchTab(initialHash);
  }

  await reloadSummary(false);

  // Muat profil milik user sendiri jika sudah pernah mengisi
  try {
    const existing = state.summary?.demo_self || (await fetchMyProfile(state.identity.user_key));
    if (existing) hydrateMyForm(existing);
  } catch {
    // ignore if offline
  }
}

bootstrap().catch((err) => {
  console.error(err);
  alert('Gagal memulai aplikasi: ' + err.message);
});
