import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PHASE_META } from '../js/config.js';
import {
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
} from '../js/skd-rules.js';

// 1. Validasi skor SKD
assert.equal(validateSkdScores(100, 120, 180).valid, true);
assert.equal(validateSkdScores(100, 120, 180).total, 400);
assert.equal(validateSkdScores(102, 120, 180).valid, false, 'TWK bukan kelipatan 5 harus ditolak');
assert.equal(validateSkdScores(100, 180, 180).valid, false, 'TIU > 175 harus ditolak');
assert.equal(validateSkdScores(100, 120, 226).valid, false, 'TKP > 225 harus ditolak');

// 2. Passing Grade Kebutuhan Umum (TWK >= 65, TIU >= 80, TKP >= 166)
assert.equal(evaluatePassingGrade('umum', 65, 80, 166).passed, true);
assert.equal(evaluatePassingGrade('umum', 60, 170, 200).passed, false);
assert.equal(evaluatePassingGrade('umum', 100, 75, 200).passed, false);
assert.equal(evaluatePassingGrade('umum', 100, 100, 165).passed, false);

// 3. Passing Grade Disabilitas & Putra/Putri Papua (Total >= 286, TIU >= 60)
assert.equal(evaluatePassingGrade('disabilitas', 50, 60, 176).passed, true);
assert.equal(evaluatePassingGrade('disabilitas', 100, 55, 190).passed, false);
assert.equal(evaluatePassingGrade('papua', 50, 60, 175).passed, false);

// 4. Passing Grade Cum Laude (Total >= 311, TIU >= 85)
assert.equal(evaluatePassingGrade('cum_laude', 50, 85, 176).passed, true);
assert.equal(evaluatePassingGrade('cum_laude', 100, 80, 200).passed, false);
assert.equal(evaluatePassingGrade('cum_laude', 50, 85, 175).passed, false);

// 5. Tie-breaker BKN: Lulus PG -> Total -> TKP -> TIU -> TWK
const c1 = { nama: 'A', pgPassed: true, total_skd: 400, tkp: 190, tiu: 120, twk: 90 };
const c2 = { nama: 'B', pgPassed: true, total_skd: 400, tkp: 195, tiu: 115, twk: 90 };
const c3 = { nama: 'C', pgPassed: false, total_skd: 450, tkp: 200, tiu: 190, twk: 60 };
const ranked = [c3, c1, c2].sort(compareSkdCandidates);
assert.deepEqual(ranked.map((x) => x.nama), ['B', 'A', 'C']);

// 6. Integrasi SKD (40%) + SKB (60%)
const sim100 = calculateFinalIntegration({ twk: 110, tiu: 140, tkp: 190, skbCatRaw: 400, skbSoalCount: 100 });
// SKD = 440/550 * 100 = 80; 80*0.4 = 32; SKB = 400/500 * 100 = 80; 80*0.6 = 48; Final = 80
assert.equal(sim100.finalScore, 80);

const sim80 = calculateFinalIntegration({ twk: 110, tiu: 140, tkp: 190, skbCatRaw: 320, skbSoalCount: 80 });
// SKB 80 soal: 320/400 * 100 = 80; Final = 80
assert.equal(sim80.finalScore, 80);

// 7. Cek integritas master JSON & getFormationQuotaInfo
const masterPath = path.resolve(process.cwd(), 'data', 'formasi_bgn_2026.json');
const master = JSON.parse(fs.readFileSync(masterPath, 'utf-8'));
assert.equal(master.formasi.length, 509);
const f1 = master.formasi.find((f) => f.no === 1);
assert.equal(getFormationQuotaInfo(f1, 'cum_laude').eligible, true);
assert.equal(getFormationQuotaInfo(f1, 'cum_laude').quota, 4);
assert.equal(getFormationQuotaInfo(f1, 'umum').quota, 3);

// 8. Validasi skor SKB, komparator final integrasi, serta metadata fase & admin
assert.equal(validateSkbScores(420, 100).valid, true);
assert.equal(validateSkbScores(420, 80).valid, false, '80 soal maksimal skor 400');
assert.equal(validateSkbScores(390, 80, 85).valid, true);
assert.equal(validateSkbScores(390, 80, 105).valid, false, 'SKB Non-CAT > 100 harus ditolak');

const fA = { nama: 'A', pgPassed: true, nilai_akhir: 82.5, total_skd: 440, tkp: 195, tiu: 140, twk: 105, skb_cat: 400 };
const fB = { nama: 'B', pgPassed: true, nilai_akhir: 82.5, total_skd: 445, tkp: 190, tiu: 145, twk: 110, skb_cat: 390 };
const fC = { nama: 'C', pgPassed: false, nilai_akhir: 90.0, total_skd: 450, tkp: 200, tiu: 190, twk: 60, skb_cat: 480 };
assert.deepEqual([fC, fA, fB].sort(compareFinalCandidates).map((x) => x.nama), ['B', 'A', 'C']);

assert.ok(STATUS_ADMIN_META.MS && STATUS_ADMIN_META.TMS && STATUS_ADMIN_META.SANGGAH);
assert.ok(PHASE_META.FASE_1_PENDAFTARAN && PHASE_META.FASE_2_ADMIN && PHASE_META.FASE_3_SKD && PHASE_META.FASE_4_SKB);

// 9. Anti double-count status_daftar & kalkulasi efektif pasca 13 Des 2026
assert.equal(normalizeStatusDaftar('sudah_submit'), 'sudah_submit_sebelum_13');
assert.equal(normalizeStatusDaftar('sudah_submit_sebelum_13'), 'sudah_submit_sebelum_13');
assert.equal(normalizeStatusDaftar('sudah_submit_setelah_13'), 'sudah_submit_setelah_13');
assert.equal(normalizeStatusDaftar('rencana'), 'rencana');
assert.equal(normalizeStatusDaftar(''), '');
assert.ok(STATUS_DAFTAR_META.sudah_submit_sebelum_13 && STATUS_DAFTAR_META.sudah_submit_setelah_13);

const eff = calculateEffectiveSubmission(100, 5, 3);
assert.equal(eff.submitEstimasi, 103);
assert.equal(eff.rasioEstimasi, 20.6);

console.log('SEMUA UNIT TEST skd-rules.js & formasi_bgn_2026.json LULUS!');
