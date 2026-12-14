import json
import os
import re
from pathlib import Path
import pymupdf

PDF1_PATH = Path(
    r"C:\Users\versa\.gemini\antigravity\brain\9352564e-b88f-4d6c-9439-2ee3fa6327d9\.user_uploaded\media_1797234030293_ad2d2b1e.pdf"
)
PDF2_PATH = Path(
    r"C:\Users\versa\.gemini\antigravity\brain\9352564e-b88f-4d6c-9439-2ee3fa6327d9\.user_uploaded\media_1797234030294_c408cdf3.pdf"
)

BASE_DIR = Path(__file__).resolve().parent.parent
OUT_JSON = BASE_DIR / "data" / "formasi_bgn_2026.json"
OUT_GAS_RINGKAS = BASE_DIR / "gas" / "formasi_ringkas.gs"

CUM_LAUDE_QUOTA = {
    1: 4,
    4: 1,
    5: 1,
    7: 1,
    9: 1,
    10: 1,
    14: 1,
    25: 2,
    26: 2,
    27: 2,
}

DISABILITAS_QUOTA_EXACT = {
    65: 2,
    109: 2,
    119: 2,
    161: 2,
    473: 2,
    33: 1,
    34: 1,
    41: 1,
    47: 1,
    58: 1,
    59: 1,
    62: 1,
    92: 1,
    116: 1,
    132: 1,
    133: 1,
    145: 1,
    247: 1,
    332: 1,
    348: 1,
    363: 1,
    380: 1,
    432: 1,
    453: 1,
    475: 1,
}

DISABILITAS_BIRO_UMUM_NOS = {229, 295, 314, 387}

PAPUA_PREFIXES = (
    "KPPG Kelas I Papua -",
    "KPPG Kelas I Papua Barat -",
    "KPPG Kelas I Papua Barat Daya -",
    "KPPG Kelas I Papua Pegunungan -",
    "KPPG Kelas I Papua Selatan -",
    "KPPG Kelas I Papua Tengah -",
)

JADWAL_SELEKSI = [
    {"no": 1, "kegiatan": "Pengumuman Seleksi", "jadwal": "25 Nov s.d. 09 Des 2026", "fase": "Fase 1"},
    {"no": 2, "kegiatan": "Pendaftaran Seleksi", "jadwal": "27 Nov s.d. 21 Des 2026", "fase": "Fase 1"},
    {"no": 3, "kegiatan": "Seleksi Administrasi", "jadwal": "27 Nov 2026 s.d. 04 Jan 2027", "fase": "Fase 2"},
    {"no": 4, "kegiatan": "Pengumuman Hasil Seleksi Administrasi", "jadwal": "05 s.d. 08 Jan 2027", "fase": "Fase 2"},
    {"no": 5, "kegiatan": "Masa Sanggah & Jawab Sanggah Admin", "jadwal": "09 s.d. 13 Jan 2027", "fase": "Fase 2"},
    {"no": 6, "kegiatan": "Pengumuman Pasca Masa Sanggah Admin", "jadwal": "14 s.d. 16 Jan 2027", "fase": "Fase 2"},
    {"no": 7, "kegiatan": "Pemetaan & Penjadwalan Lokasi SKD", "jadwal": "17 s.d. 26 Jan 2027", "fase": "Fase 3"},
    {"no": 8, "kegiatan": "Pengumuman Peserta, Waktu & Tempat SKD", "jadwal": "27 Jan s.d. 01 Feb 2027", "fase": "Fase 3"},
    {"no": 9, "kegiatan": "Pelaksanaan SKD CPNS", "jadwal": "02 s.d. 21 Feb 2027", "fase": "Fase 3"},
    {"no": 10, "kegiatan": "Pengolahan & Pengumuman Hasil SKD", "jadwal": "17 Feb s.d. 07 Mar 2027", "fase": "Fase 3"},
    {"no": 11, "kegiatan": "Pemetaan & Pemilihan Titik Lokasi SKB CAT", "jadwal": "16 s.d. 20 Mar 2027", "fase": "Fase 4"},
    {"no": 12, "kegiatan": "Pelaksanaan SKB CPNS (CAT & Non-CAT)", "jadwal": "30 Mar s.d. 12 Apr 2027", "fase": "Fase 4"},
    {"no": 13, "kegiatan": "Integrasi Nilai SKD & SKB", "jadwal": "13 s.d. 17 Apr 2027", "fase": "Fase 4"},
    {"no": 14, "kegiatan": "Pengumuman Hasil Akhir CPNS", "jadwal": "15 s.d. 20 Apr 2027", "fase": "Fase 4"},
    {"no": 15, "kegiatan": "Masa Sanggah & Pasca Sanggah Akhir", "jadwal": "21 Apr s.d. 02 Mei 2027", "fase": "Fase 4"},
    {"no": 16, "kegiatan": "Pengisian DRH & Usul Penetapan NIP", "jadwal": "03 s.d. 22 Mei 2027", "fase": "Fase 4"},
]

ATURAN_PG_SKD = {
    "umum": {
        "label": "Kebutuhan Umum",
        "twk_min": 65,
        "tiu_min": 80,
        "tkp_min": 166,
        "total_min": None,
        "keterangan": "TWK ≥ 65, TIU ≥ 80, dan TKP ≥ 166",
    },
    "disabilitas": {
        "label": "Penyandang Disabilitas",
        "twk_min": None,
        "tiu_min": 60,
        "tkp_min": None,
        "total_min": 286,
        "keterangan": "Nilai Kumulatif SKD ≥ 286 dan TIU ≥ 60",
    },
    "papua": {
        "label": "Putra/Putri Papua",
        "twk_min": None,
        "tiu_min": 60,
        "tkp_min": None,
        "total_min": 286,
        "keterangan": "Nilai Kumulatif SKD ≥ 286 dan TIU ≥ 60",
    },
    "cum_laude": {
        "label": "Lulusan Terbaik (Cum Laude)",
        "twk_min": None,
        "tiu_min": 85,
        "tkp_min": None,
        "total_min": 311,
        "keterangan": "Nilai Kumulatif SKD ≥ 311 dan TIU ≥ 85",
    },
}


def clean_text(text: str) -> str:
    if not text:
        return ""
    s = text.replace("\r", " ").replace("\n", " ")
    s = s.replace("\ufffd", "-")
    s = re.sub(r"\s+", " ", s).strip()
    # Perbaiki tanda hubung terpotong akibat word-wrap di PDF
    s = re.sub(r"Perundang-\s*Undangan", "Perundang-Undangan", s, flags=re.IGNORECASE)
    s = re.sub(r"Perundang\s+Undangan", "Perundang-Undangan", s, flags=re.IGNORECASE)
    # Normalisasi S-1 / D-IV yang terpotong spasi atau karakter non-ASCII
    s = re.sub(r"\bS\s*[-–—]?\s*1\b", "S-1", s, flags=re.IGNORECASE)
    s = re.sub(r"\bD\s*[-–—]?\s*IV\b", "D-IV", s, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", s).strip()


def normalize_jurusan(raw_jurusan: str) -> str:
    items = []
    seen = set()
    for part in raw_jurusan.split("|"):
        cleaned = clean_text(part).upper()
        # Pastikan S-1 dan D-IV konsisten
        cleaned = re.sub(r"^S\s*-?\s*1\b", "S-1", cleaned)
        cleaned = re.sub(r"^D\s*-?\s*IV\b", "D-IV", cleaned)
        # Perbaiki double hyphen jika ada
        cleaned = cleaned.replace("--", "-")
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            items.append(cleaned)
    return items


def detect_kategori_unit(unit: str) -> str:
    if unit.startswith("KPPG Kelas I "):
        return "KPPG Kelas I"
    if unit.startswith("KPPG Kelas II "):
        return "KPPG Kelas II"
    return "Kantor Pusat"


def extract_pdf1() -> dict:
    doc = pymupdf.open(PDF1_PATH)
    rows = {}
    for page in doc:
        for tab in page.find_tables().tables:
            for r in tab.extract():
                if not r or not r[0]:
                    continue
                first = clean_text(r[0])
                if not first.isdigit():
                    continue
                no = int(first)
                jabatan = clean_text(r[1])
                unit = clean_text(r[2])
                alokasi = int(clean_text(r[3]).replace(",", "").replace(".", ""))
                submit_resmi = int(clean_text(r[4]).replace(",", "").replace(".", ""))
                rasio = float(clean_text(r[5]).replace(",", "."))
                rows[no] = {
                    "no": no,
                    "jabatan": jabatan,
                    "unit_penempatan": unit,
                    "alokasi": alokasi,
                    "submit_resmi": submit_resmi,
                    "rasio_keketatan": rasio,
                }
    return rows


def extract_pdf2() -> dict:
    doc = pymupdf.open(PDF2_PATH)
    rows = {}
    for idx in range(20, len(doc)):
        for tab in doc[idx].find_tables().tables:
            for r in tab.extract():
                vals = [clean_text(c) for c in r if c is not None and clean_text(c) != ""]
                if not vals or not vals[0].isdigit() or len(vals) < 5:
                    continue
                no = int(vals[0])
                jabatan = vals[1]
                kualifikasi_raw = vals[2]
                unit = vals[3]
                alokasi = int(vals[4].replace(",", "").replace(".", ""))
                rows[no] = {
                    "no": no,
                    "jabatan": jabatan,
                    "kualifikasi_pendidikan": normalize_jurusan(kualifikasi_raw),
                    "unit_penempatan": unit,
                    "alokasi": alokasi,
                }
    return rows


def main():
    pdf1_rows = extract_pdf1()
    pdf2_rows = extract_pdf2()

    assert len(pdf1_rows) == 509, f"PDF1 rows expected 509, got {len(pdf1_rows)}"
    assert len(pdf2_rows) == 509, f"PDF2 rows expected 509, got {len(pdf2_rows)}"

    formasi_list = []
    all_jabatan = set()
    all_jurusan = set()

    for no in range(1, 510):
        r1 = pdf1_rows[no]
        r2 = pdf2_rows[no]

        assert r1["alokasi"] == r2["alokasi"], f"Alokasi mismatch at no={no}: {r1['alokasi']} vs {r2['alokasi']}"
        assert r1["kualifikasi_pendidikan"] if False else len(r2["kualifikasi_pendidikan"]) > 0, f"Empty kualifikasi at {no}"

        unit = r1["unit_penempatan"]
        jabatan = r1["jabatan"]
        kategori_unit = detect_kategori_unit(unit)

        cum_laude = CUM_LAUDE_QUOTA.get(no, 0)
        disabilitas_exact = DISABILITAS_QUOTA_EXACT.get(no, 0)
        disabilitas_biro_umum = no in DISABILITAS_BIRO_UMUM_NOS
        disabilitas_eligible = disabilitas_exact > 0 or disabilitas_biro_umum
        papua_eligible = jabatan == "Penelaah Teknis Kebijakan" and any(unit.startswith(p) for p in PAPUA_PREFIXES)

        catatan_khusus = []
        if cum_laude > 0:
            catatan_khusus.append(f"Termasuk {cum_laude} kuota khusus Cum Laude")
        if disabilitas_exact > 0:
            catatan_khusus.append(f"Termasuk {disabilitas_exact} kuota khusus Disabilitas")
        elif disabilitas_biro_umum:
            catatan_khusus.append("3 kuota khusus Disabilitas pada Biro Umum & Keuangan (tersebar di subbagian)")
        if papua_eligible:
            catatan_khusus.append("Termasuk wilayah alokasi 6 kuota khusus Putra/Putri Papua (KPPG Kelas I Papua)")

        item = {
            "no": no,
            "jabatan": jabatan,
            "unit_penempatan": unit,
            "kategori_unit": kategori_unit,
            "alokasi": r1["alokasi"],
            "submit_resmi": r1["submit_resmi"],
            "rasio_keketatan": r1["rasio_keketatan"],
            "kualifikasi_pendidikan": r2["kualifikasi_pendidikan"],
            "kuota_khusus": {
                "cum_laude": cum_laude,
                "disabilitas": disabilitas_exact,
                "disabilitas_eligible": disabilitas_eligible,
                "disabilitas_note": "3 kuota Disabilitas pada Biro Umum & Keuangan" if disabilitas_biro_umum else "",
                "papua_eligible": papua_eligible,
            },
            "catatan_khusus": catatan_khusus,
        }

        formasi_list.append(item)
        all_jabatan.add(jabatan)
        for j in r2["kualifikasi_pendidikan"]:
            assert "S- 1" not in j and "D- IV" not in j and "\ufffd" not in j, f"Corrupted jurusan at {no}: {j}"
            all_jurusan.add(j)

    total_alokasi = sum(f["alokasi"] for f in formasi_list)
    total_submit = sum(f["submit_resmi"] for f in formasi_list)
    total_cum_laude = sum(f["kuota_khusus"]["cum_laude"] for f in formasi_list)
    total_disabilitas_exact = sum(f["kuota_khusus"]["disabilitas"] for f in formasi_list)
    total_papua_rows = sum(1 for f in formasi_list if f["kuota_khusus"]["papua_eligible"])

    assert len(formasi_list) == 509
    assert total_alokasi == 1618, f"Expected 1618, got {total_alokasi}"
    assert total_submit == 21660, f"Expected 21660, got {total_submit}"
    assert total_cum_laude == 16, f"Expected 16 cum_laude, got {total_cum_laude}"
    assert total_disabilitas_exact == 30, f"Expected 30 exact + 3 Biro Umum = 33, got {total_disabilitas_exact}"
    assert len(all_jabatan) == 15, f"Expected 15 jabatan, got {len(all_jabatan)}: {sorted(all_jabatan)}"

    payload = {
        "meta": {
            "instansi": "Badan Gizi Nasional (BGN)",
            "tahun_anggaran": 2026,
            "nomor_pengumuman": "001/PANSELNAS.BGN/XI/2026",
            "tanggal_data_resmi": "2026-12-13",
            "batas_pendaftaran": "2026-12-21T23:59:59+07:00",
            "total_formasi": len(formasi_list),
            "total_jabatan": len(all_jabatan),
            "total_alokasi": total_alokasi,
            "total_submit_resmi": total_submit,
            "rasio_rata_rata": round(total_submit / total_alokasi, 2),
            "rincian_kebutuhan": {
                "umum": 1563,
                "disabilitas": 33,
                "papua": 6,
                "cum_laude": 16,
            },
            "aturan_pg_skd": ATURAN_PG_SKD,
            "jadwal_seleksi": JADWAL_SELEKSI,
        },
        "daftar_jabatan": sorted(all_jabatan),
        "daftar_jurusan": sorted(all_jurusan),
        "formasi": formasi_list,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    # Buat versi ringkas untuk Google Apps Script agar perintah Bot /cek cepat tanpa Sheets query berat
    ringkas = [
        [f["no"], f["jabatan"], f["unit_penempatan"], f["alokasi"], f["submit_resmi"], f["rasio_keketatan"]]
        for f in formasi_list
    ]
    OUT_GAS_RINGKAS.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT_GAS_RINGKAS, "w", encoding="utf-8") as f:
        f.write("// Auto-generated dari scripts/extract_formasi.py - Data 509 Formasi CPNS BGN 2026\n")
        f.write("// Format per baris: [no, jabatan, unit_penempatan, alokasi, submit_resmi, rasio_keketatan]\n")
        f.write("const FORMASI_RINGKAS_BGN_2026 = ")
        json.dump(ringkas, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    print(f"SUKSES Ekstraksi:")
    print(f"  - Total formasi: {len(formasi_list)}")
    print(f"  - Total jabatan: {len(all_jabatan)}")
    print(f"  - Total jurusan unik: {len(all_jurusan)}")
    print(f"  - Total alokasi: {total_alokasi}")
    print(f"  - Total submit resmi (13 Des 2026): {total_submit}")
    print(f"  - Kuota Cum Laude: {total_cum_laude}")
    print(f"  - Kuota Disabilitas: {total_disabilitas_exact} + 3 (Biro Umum & Keuangan) = {total_disabilitas_exact + 3}")
    print(f"  - Baris KPPG Kelas I Papua eligible: {total_papua_rows}")
    print(f"  - Output JSON: {OUT_JSON} ({OUT_JSON.stat().st_size:,} bytes)")
    print(f"  - Output GAS:  {OUT_GAS_RINGKAS} ({OUT_GAS_RINGKAS.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
