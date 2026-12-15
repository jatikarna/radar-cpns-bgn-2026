/**
 * Aturan Resmi Seleksi CPNS Badan Gizi Nasional Tahun Anggaran 2026
 * Berdasarkan Pengumuman Nomor: 001/PANSELNAS.BGN/XI/2026
 */

export const JENIS_KEBUTUHAN = {
  umum: {
    key: 'umum',
    label: 'Kebutuhan Umum',
    shortLabel: 'Umum',
    twkMin: 65,
    tiuMin: 80,
    tkpMin: 166,
    totalMin: null,
    pgDesc: 'TWK ≥ 65, TIU ≥ 80, TKP ≥ 166',
  },
  disabilitas: {
    key: 'disabilitas',
    label: 'Penyandang Disabilitas',
    shortLabel: 'Disabilitas',
    twkMin: null,
    tiuMin: 60,
    tkpMin: null,
    totalMin: 286,
    pgDesc: 'Total SKD ≥ 286 dan TIU ≥ 60',
  },
  papua: {
    key: 'papua',
    label: 'Putra/Putri Papua',
    shortLabel: 'Putra/Putri Papua',
    twkMin: null,
    tiuMin: 60,
    tkpMin: null,
    totalMin: 286,
    pgDesc: 'Total SKD ≥ 286 dan TIU ≥ 60',
  },
  cum_laude: {
    key: 'cum_laude',
    label: 'Lulusan Terbaik (Cum Laude)',
    shortLabel: 'Cum Laude',
    twkMin: null,
    tiuMin: 85,
    tkpMin: null,
    totalMin: 311,
    pgDesc: 'Total SKD ≥ 311 dan TIU ≥ 85',
  },
};

export const STATUS_DAFTAR_OPTIONS = [
  { value: 'sudah_submit_sebelum_13', label: 'Sudah Submit s.d. 13 Des 2026 (sudah di data SSCASN)' },
  { value: 'sudah_submit_setelah_13', label: 'Sudah Submit setelah 13 Des 2026 (tambahan baru)' },
  { value: 'rencana', label: 'Baru Minat / Rencana Melamar' },
];

export const STATUS_DAFTAR_META = {
  sudah_submit_sebelum_13: {
    key: 'sudah_submit_sebelum_13',
    label: 'Sudah Submit s.d. 13 Des 2026',
    shortLabel: 'Submit s.d. 13 Des',
    badgeClass: 'badge-slate',
    hint: 'Sudah termasuk dalam baseline 21.660 SSCASN per 13 Des 2026, sehingga tidak dihitung ganda.',
  },
  sudah_submit_setelah_13: {
    key: 'sudah_submit_setelah_13',
    label: 'Sudah Submit setelah 13 Des 2026',
    shortLabel: 'Submit > 13 Des',
    badgeClass: 'badge-accent',
    hint: 'Belum masuk baseline 13 Des 2026, sehingga dihitung sebagai +1 pelamar baru pada estimasi total.',
  },
  rencana: {
    key: 'rencana',
    label: 'Baru Minat / Rencana Melamar',
    shortLabel: 'Rencana',
    badgeClass: 'badge-amber',
    hint: 'Belum dihitung sebagai submit resmi hingga Anda melakukan final resume SSCASN.',
  },
};

/**
 * Menormalkan status_daftar lama ('sudah_submit') agar kompatibel dengan
 * pemisahan sebelum/setelah baseline 13 Desember 2026 tanpa double count.
 */
export function normalizeStatusDaftar(value) {
  if (value === 'sudah_submit' || value === 'sudah_submit_sebelum_13') {
    return 'sudah_submit_sebelum_13';
  }
  if (value === 'sudah_submit_setelah_13' || value === 'rencana') {
    return value;
  }
  return '';
}

/**
 * Menghitung estimasi submit dan rasio keketatan efektif tanpa double count.
 * Hanya submit setelah 13 Des 2026 yang ditambahkan ke baseline resmi 13 Des.
 */
export function calculateEffectiveSubmission(submitResmi, alokasi, submitSetelah13 = 0) {
  const base = Number(submitResmi) || 0;
  const extra = Math.max(0, Number(submitSetelah13) || 0);
  const kursi = Number(alokasi) || 0;
  const submitEstimasi = base + extra;
  const rasioEstimasi = kursi > 0 ? Number((submitEstimasi / kursi).toFixed(2)) : 0;
  return {
    submitResmi: base,
    submitSetelah13: extra,
    submitEstimasi,
    rasioEstimasi,
  };
}

export const SUMBER_SKD_OPTIONS = [
  { value: 'skd_2026', label: 'Ikut Ujian SKD 2026' },
  { value: 'skd_2024', label: 'Pakai Nilai SKD TA 2024' },
];

export const STATUS_ADMIN_META = {
  BELUM: {
    key: 'BELUM',
    label: 'Menunggu Pengumuman (Jan 2027)',
    shortLabel: 'Belum',
    badgeClass: 'badge-slate',
  },
  MS: {
    key: 'MS',
    label: 'Memenuhi Syarat (MS)',
    shortLabel: 'MS',
    badgeClass: 'badge-emerald',
  },
  SANGGAH: {
    key: 'SANGGAH',
    label: 'Sedang Masa Sanggah',
    shortLabel: 'Sanggah',
    badgeClass: 'badge-amber',
  },
  TMS: {
    key: 'TMS',
    label: 'Tidak Memenuhi Syarat (TMS)',
    shortLabel: 'TMS',
    badgeClass: 'badge-rose',
  },
};

/**
 * Validasi nilai SKD sesuai ketentuan BKN (TWK 0-150 kelipatan 5, TIU 0-175 kelipatan 5, TKP 0-225).
 */
export function validateSkdScores(twk, tiu, tkp) {
  const errors = [];
  const t1 = Number(twk);
  const t2 = Number(tiu);
  const t3 = Number(tkp);

  if (!Number.isInteger(t1) || t1 < 0 || t1 > 150 || t1 % 5 !== 0) {
    errors.push('Nilai TWK harus bilangan bulat 0–150 kelipatan 5.');
  }
  if (!Number.isInteger(t2) || t2 < 0 || t2 > 175 || t2 % 5 !== 0) {
    errors.push('Nilai TIU harus bilangan bulat 0–175 kelipatan 5.');
  }
  if (!Number.isInteger(t3) || t3 < 0 || t3 > 225) {
    errors.push('Nilai TKP harus bilangan bulat 0–225.');
  }

  return {
    valid: errors.length === 0,
    errors,
    total: errors.length === 0 ? t1 + t2 + t3 : 0,
  };
}

/**
 * Evaluasi kelulusan Ambang Batas (Passing Grade) SKD sesuai Jenis Kebutuhan.
 */
export function evaluatePassingGrade(jenisKebutuhan, twk, tiu, tkp) {
  const rule = JENIS_KEBUTUHAN[jenisKebutuhan] || JENIS_KEBUTUHAN.umum;
  const t1 = Number(twk) || 0;
  const t2 = Number(tiu) || 0;
  const t3 = Number(tkp) || 0;
  const total = t1 + t2 + t3;

  if (jenisKebutuhan === 'umum') {
    const passTwk = t1 >= rule.twkMin;
    const passTiu = t2 >= rule.tiuMin;
    const passTkp = t3 >= rule.tkpMin;
    const passed = passTwk && passTiu && passTkp;
    return {
      passed,
      statusCode: passed ? 'P/L' : 'TL',
      statusLabel: passed ? 'Memenuhi Ambang Batas (PG)' : 'Tidak Memenuhi Ambang Batas (TL)',
      total,
      detail: { passTwk, passTiu, passTkp },
    };
  }

  const passTotal = total >= rule.totalMin;
  const passTiu = t2 >= rule.tiuMin;
  const passed = passTotal && passTiu;
  return {
    passed,
    statusCode: passed ? 'P/L' : 'TL',
    statusLabel: passed ? 'Memenuhi Ambang Batas (PG)' : 'Tidak Memenuhi Ambang Batas (TL)',
    total,
    detail: { passTotal, passTiu },
  };
}

/**
 * Komparator peringkat SKD standar BKN:
 * 1. Lulus PG lebih diutamakan daripada Tidak Lulus PG
 * 2. Total SKD tertinggi
 * 3. Nilai TKP tertinggi
 * 4. Nilai TIU tertinggi
 * 5. Nilai TWK tertinggi
 */
export function compareSkdCandidates(a, b) {
  const aPass = a.pgPassed ? 1 : 0;
  const bPass = b.pgPassed ? 1 : 0;
  if (aPass !== bPass) return bPass - aPass;

  const aTotal = Number(a.total_skd) || 0;
  const bTotal = Number(b.total_skd) || 0;
  if (aTotal !== bTotal) return bTotal - aTotal;

  const aTkp = Number(a.tkp) || 0;
  const bTkp = Number(b.tkp) || 0;
  if (aTkp !== bTkp) return bTkp - aTkp;

  const aTiu = Number(a.tiu) || 0;
  const bTiu = Number(b.tiu) || 0;
  if (aTiu !== bTiu) return bTiu - aTiu;

  const aTwk = Number(a.twk) || 0;
  const bTwk = Number(b.twk) || 0;
  return bTwk - aTwk;
}

/**
 * Validasi nilai SKB CAT dan opsional Non-CAT (Fase 4).
 */
export function validateSkbScores(skbCatRaw, skbSoalCount = 100, skbNonCatScore = null) {
  const errors = [];
  const soalCount = Number(skbSoalCount) === 80 ? 80 : 100;
  const maxSkbCat = soalCount === 80 ? 400 : 500;
  const skbCat = Number(skbCatRaw);

  if (skbCatRaw === '' || skbCatRaw === null || skbCatRaw === undefined || Number.isNaN(skbCat) || skbCat < 0 || skbCat > maxSkbCat) {
    errors.push(`Skor SKB CAT harus antara 0 s.d. ${maxSkbCat} (${soalCount} soal).`);
  }

  let skbNonCat = null;
  if (skbNonCatScore !== null && skbNonCatScore !== '' && skbNonCatScore !== undefined) {
    const nc = Number(skbNonCatScore);
    if (Number.isNaN(nc) || nc < 0 || nc > 100) {
      errors.push('Skor SKB Non-CAT harus antara 0 s.d. 100.');
    } else {
      skbNonCat = nc;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    maxSkbCat,
    skbCat: errors.length === 0 ? skbCat : 0,
    skbNonCat,
  };
}

/**
 * Komparator peringkat akhir integrasi SKD + SKB standar BKN:
 * 1. Lulus PG SKD & memiliki nilai_akhir valid
 * 2. Nilai akhir integrasi tertinggi
 * 3. Total SKD tertinggi
 * 4. TKP tertinggi
 * 5. TIU tertinggi
 * 6. TWK tertinggi
 * 7. Skor SKB (skala 100 / raw CAT) tertinggi
 */
export function compareFinalCandidates(a, b) {
  const aReady = Boolean(a.pgPassed) && a.nilai_akhir !== null && a.nilai_akhir !== undefined && a.nilai_akhir !== '' ? 1 : 0;
  const bReady = Boolean(b.pgPassed) && b.nilai_akhir !== null && b.nilai_akhir !== undefined && b.nilai_akhir !== '' ? 1 : 0;
  if (aReady !== bReady) return bReady - aReady;

  const aFinal = Number(a.nilai_akhir) || 0;
  const bFinal = Number(b.nilai_akhir) || 0;
  if (aFinal !== bFinal) return bFinal - aFinal;

  const aTotal = Number(a.total_skd) || 0;
  const bTotal = Number(b.total_skd) || 0;
  if (aTotal !== bTotal) return bTotal - aTotal;

  const aTkp = Number(a.tkp) || 0;
  const bTkp = Number(b.tkp) || 0;
  if (aTkp !== bTkp) return bTkp - aTkp;

  const aTiu = Number(a.tiu) || 0;
  const bTiu = Number(b.tiu) || 0;
  if (aTiu !== bTiu) return bTiu - aTiu;

  const aTwk = Number(a.twk) || 0;
  const bTwk = Number(b.twk) || 0;
  if (aTwk !== bTwk) return bTwk - aTwk;

  const aSkb = Number(a.skb_scaled_100 ?? a.skb_cat) || 0;
  const bSkb = Number(b.skb_scaled_100 ?? b.skb_cat) || 0;
  return bSkb - aSkb;
}

/**
 * Hitung integrasi nilai akhir SKD (40%) + SKB (60%) dalam skala 100.
 * SKD maksimal = 550.
 * SKB CAT maksimal = jumlahSoal * 5 (80 soal = 400; 100 soal = 500).
 * Jika ada SKB Non-CAT, pengguna dapat memasukkan persentase/skor gabungan SKB (skala 0-100).
 */
export function calculateFinalIntegration({
  twk = 0,
  tiu = 0,
  tkp = 0,
  skbCatRaw = 0,
  skbSoalCount = 100,
  skbNonCatScore = null,
  skbCatWeight = 1.0,
  skdWeight = 0.4,
  skbWeight = 0.6,
}) {
  const totalSkd = (Number(twk) || 0) + (Number(tiu) || 0) + (Number(tkp) || 0);
  const skdScaled100 = (totalSkd / 550) * 100;

  const maxSkbCat = Number(skbSoalCount) === 80 ? 400 : 500;
  const skbCatScaled100 = Math.min(100, Math.max(0, (Number(skbCatRaw) || 0) / maxSkbCat * 100));

  let skbScaled100 = skbCatScaled100;
  if (skbNonCatScore !== null && skbNonCatScore !== '' && !Number.isNaN(Number(skbNonCatScore))) {
    const nonCat = Math.min(100, Math.max(0, Number(skbNonCatScore)));
    const wCat = Math.min(1, Math.max(0, Number(skbCatWeight)));
    skbScaled100 = skbCatScaled100 * wCat + nonCat * (1 - wCat);
  }

  const skdContrib = skdScaled100 * skdWeight;
  const skbContrib = skbScaled100 * skbWeight;
  const finalScore = skdContrib + skbContrib;

  return {
    totalSkd,
    skdScaled100: Number(skdScaled100.toFixed(3)),
    skbCatScaled100: Number(skbCatScaled100.toFixed(3)),
    skbScaled100: Number(skbScaled100.toFixed(3)),
    skdContrib: Number(skdContrib.toFixed(3)),
    skbContrib: Number(skbContrib.toFixed(3)),
    finalScore: Number(finalScore.toFixed(3)),
  };
}

/**
 * Cek kelayakan kuota kebutuhan khusus pada suatu formasi.
 */
export function getFormationQuotaInfo(formasi, jenisKebutuhan) {
  if (!formasi) return { eligible: true, quota: 0, note: '' };
  const k = formasi.kuota_khusus || {};
  if (jenisKebutuhan === 'cum_laude') {
    return {
      eligible: (k.cum_laude || 0) > 0,
      quota: k.cum_laude || 0,
      note: (k.cum_laude || 0) > 0
        ? `Formasi ini memiliki ${k.cum_laude} kuota khusus Cum Laude.`
        : 'Perhatian: Formasi ini tidak membuka kuota khusus Cum Laude (hanya 16 kuota pada 10 unit tertentu di Kantor Pusat).',
    };
  }
  if (jenisKebutuhan === 'disabilitas') {
    const eligible = Boolean(k.disabilitas_eligible);
    return {
      eligible,
      quota: k.disabilitas || (eligible ? 3 : 0),
      note: k.disabilitas > 0
        ? `Formasi ini memiliki ${k.disabilitas} kuota khusus Disabilitas.`
        : (k.disabilitas_note || 'Perhatian: Kuota khusus Disabilitas (33 formasi) hanya dibuka pada Jabatan Penelaah Teknis Kebijakan di unit Eselon II Kantor Pusat.'),
    };
  }
  if (jenisKebutuhan === 'papua') {
    const eligible = Boolean(k.papua_eligible);
    return {
      eligible,
      quota: eligible ? 1 : 0,
      note: eligible
        ? 'Formasi ini berada di wilayah KPPG Kelas I Papua (bagian dari 6 kuota khusus Putra/Putri Papua).'
        : 'Perhatian: Kuota khusus Putra/Putri Papua (6 formasi) hanya ditempatkan pada KPPG Kelas I di wilayah Papua.',
    };
  }
  const khusus = (k.cum_laude || 0) + (k.disabilitas || 0);
  const umumApprox = Math.max(0, formasi.alokasi - khusus);
  return {
    eligible: true,
    quota: umumApprox,
    note: khusus > 0
      ? `Dari total ${formasi.alokasi} alokasi, ${khusus} di antaranya adalah kuota khusus (estimasi Umum: ${umumApprox}).`
      : `Total alokasi formasi ini adalah ${formasi.alokasi} kursi.`,
  };
}
