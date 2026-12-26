# Fase Pengerjaan KasMawa (8 Fase @ 2 Minggu)

| Identitas | Isi |
|---|---|
| Produk / lini produk | KasMawa — Lini Produk Pengelolaan Kas Organisasi Mahasiswa (BEM, HMJ, UKM) |
| Jenis dokumen | Rencana pelaksanaan operasional 8 fase (penjabaran SRS 9.3) |
| Sumber kebenaran | `docs/srs-kas-organisasi-mahasiswa.pdf` (khususnya 4, 5, 6, 8, 9.3) |
| Dokumen terkait | `docs/arsitektur-dokumen-kasmawa.md` (§3, §4–§11), `docs/api-design-kasmawa.md` (§2–§8) |
| Durasi | 8 fase × 2 minggu = **16 minggu** (satu semester) |
| Rilis | **P1 Kas HMTI** (Fase 3), **P2 Kas HMIF** (Fase 5, dilengkapi CSV di Fase 6), **P3 Kas BEM** (Fase 6) |
| Status | Draft lengkap — siap tinjauan dosen PO (2026-12-26) |

---

## 1. Pendahuluan

### 1.1 Tujuan
Menjabarkan 8 iterasi pada SRS 9.3 menjadi **8 fase pengerjaan yang dapat dieksekusi**, lengkap dengan cakupan kerja, artefak, endpoint/layar yang selesai, kriteria kelulusan yang terukur, serta pemetaan kebutuhan. Dokumen ini menjadi acuan harian tim dan dasar penilaian progres oleh dosen sebagai *product owner*. Ringkasan iterasi tetap tersedia di §11.1 `docs/arsitektur-dokumen-kasmawa.md`.

### 1.2 Prinsip pelaksanaan
1. **Inti lebih dulu, variabel kemudian** (SRS 9): Fase 1–3 menghasilkan produk valid terkecil P1 Kas HMTI; Fase 4–6 menambahkan kelompok fitur opsional satu per satu hingga P2 dan P3.
2. **Konfigurasi adalah gerbang** (FR-CFG-01): tidak ada fase yang menganggap fitur selesai bila produk belum tervalidasi terhadap grup OR, C1, dan C2 saat startup.
3. **Keterlacakan dijaga tiap fase**: setiap FR yang diselesaikan wajib memiliki uji otomatis sebelum fase dinyatakan selesai (NFR-10).
4. **Satu basis kode, tiga produk**: seluruh perubahan diuji pada konfigurasi yang relevan; Fase 8 menguji ketiganya secara menyeluruh.

---

## 2. Ringkasan 8 Fase

| Fase | Minggu | Nama | Fokus utama | Rilis | Gerbang kelulusan ringkas |
|---|---|---|---|---|---|
| 1 | 1–2 | Persiapan, Domain & Konfigurasi | Repo, CI/CD, skema inti, validator konfigurasi | — | `docker compose up` & CI hijau; config invalid ⇒ `exit 1` |
| 2 | 3–4 | Autentikasi, Peran & Data Anggota | Login, sesi 12 jam, otorisasi, CRUD anggota, shell UI | — | 401/403 teruji; FR-USR-01–04 & FR-AGT-01–03 lolos |
| 3 | 5–6 | Transaksi, Aturan Saldo & Laporan Dasar | Pemasukan, pengeluaran, saldo atomik, laporan dasar | **P1 Kas HMTI** | Saldo & rollback atomik; penolakan saldo negatif teruji |
| 4 | 7–8 | Laporan Kas Lengkap & Kartu Ringkasan | Rekap per sumber, saldo berjalan, filter, kartu ringkasan | — | FR-LAP-01–04 & FR-DSH-01 lolos |
| 5 | 9–10 | Grafik & Anggaran Bulanan | Arus kas 6 bulan, batas anggaran, `BudgetPolicy` | **P2 Kas HMIF** | C2 terpenuhi; penolakan `BUDGET_EXCEEDED` + sisa anggaran |
| 6 | 11–12 | Ekspor CSV & LPJ PDF | CSV, PDFKit + tanda tangan, *feature gating* ekspor | **P3 Kas BEM** (+ CSV untuk P2) | C1 terpenuhi; format nonaktif `404` |
| 7 | 13–14 | Keamanan, Aksesibilitas & Kegunaan | Pengerasan API, WCAG AA, uji kegunaan & beban k6 | — | ≤ 60 detik; p95 < 1 s / < 3 s / < 5 s |
| 8 | 15–16 | Pengujian Lini Produk & Demo Akhir | Eksekusi P1–P3, cakupan ≥ 70%, backup/restore, demo | Final | 31 skenario & seluruh FR Must teruji; coverage ≥ 70% |

```mermaid
gantt
    title Fase Pengerjaan KasMawa (16 minggu)
    dateFormat YYYY-MM-DD
    axisFormat %d %b
    section Inti
    F1 Persiapan & Konfigurasi   :f1, 2027-01-04, 14d
    F2 Auth & Anggota            :f2, after f1, 14d
    F3 Transaksi & P1 Kas HMTI   :f3, after f2, 14d, milestone
    section Variabel
    F4 Laporan & Kartu Ringkasan :f4, after f3, 14d
    F5 Grafik & P2 Kas HMIF      :f5, after f4, 14d, milestone
    F6 Ekspor & P3 Kas BEM       :f6, after f5, 14d, milestone
    section Kualitas
    F7 Keamanan & Kegunaan       :f7, after f6, 14d
    F8 Uji Lini & Demo           :f8, after f7, 14d, milestone
```
> Tanggal pada diagram adalah ilustrasi kalender 16 minggu; tim dapat menggeser tanggal mulai sesuai jadwal semester tanpa mengubah urutan dan durasi fase.

---

## 3. Rincian per Fase

### Fase 1 — Persiapan, Domain & Konfigurasi (Minggu 1–2)
- **Tujuan:** fondasi repositori, pipeline, skema basis data inti, dan mekanisme variabilitas yang menjadi syarat semua produk (SRS 9.3(1)).
- **Cakupan kerja:**
  - Inisialisasi repositori (TypeScript strict, ESLint, Prettier, *conventional commits*, branch `main` + `feature/<id-fr>`), `docker compose` (`app` Node 20 + `db` `postgres:15-alpine`), GitHub Actions `main` → `npm ci` → Vitest → build image → deploy staging.
  - Migrasi Prisma untuk `Organisasi`, `Akun`, `Sesi`, `Anggota`, `Pemasukan`, `Pengeluaran` beserta constraint & indeks (§6.2 dokumen arsitektur): `BIGINT`, `UNIQUE(nim/email/nomor*)`, `CHECK(jumlah > 0)`, `CHECK(saldoAwal ≥ 0)`, `CHECK(sumber <> 'IURAN' OR anggotaId IS NOT NULL)`, sequence `MSK-0001`/`KLR-0001`.
  - `ConfigLoader` + `FeatureValidator` (Zod) membaca `config/product.json`: fitur wajib → grup OR → C1/C2 → validasi `organisasi` & `monthlyBudget.limit > 0`; kegagalan ⇒ log `FATAL` + `exit 1` (FR-CFG-01, FR-CFG-03).
  - Skeleton Express: `requireAuth`, `requireRole`, `requireFeature`, error handler `{"error","message"}`, dan `GET /api/config` sebagai health check.
- **Artefak:** skema & migrasi, file konfigurasi P1/P2/P3 (P2 belum mengaktifkan `CSV`), pipeline CI, `docs/arsitektur-dokumen-kasmawa.md` §3–§6 & §9, `docs/api-design-kasmawa.md` §2 & §7.
- **Kriteria kelulusan:**
  1. `docker compose up` menghasilkan aplikasi & DB siap; `GET /api/config` menjawab `200`.
  2. Menjalankan aplikasi dengan `PDF` tanpa `Kartu Ringkasan` berhenti dengan pesan `"PDF membutuhkan Kartu Ringkasan"` (`TC-CFG-01-01`) dan dengan `Anggaran Bulanan` tanpa `Grafik` berhenti dengan pesan C2.
  3. CI menjalankan unit test & coverage gate tanpa gagal.

### Fase 2 — Autentikasi, Peran & Data Anggota (Minggu 3–4)
- **Tujuan:** tiga peran dengan hak akses tegas dan pengelolaan data anggota (SRS 9.3(2)).
- **Cakupan kerja:**
  - Backend: `POST /api/auth/login`, `POST /api/auth/logout`, `PATCH /api/auth/password` (ganti sendiri & reset Ketua/Anggota oleh Bendahara); hash `argon2id` (19 MiB/2/1), cookie `kasmawa_session` `HttpOnly; Secure; SameSite=Lax` 12 jam, pencabutan sesi saat logout/reset, CSRF `Origin` check; `/api/members` (`GET`, `POST`, `PATCH`).
  - Frontend: shell responsif (sidebar 240 px / drawer 360 px), router + guard peran, menu dari `/api/config`, layar **Login**, **Data Anggota** (cari NIM/nama, filter aktif/nonaktif, tambah/ubah, aktifkan/nonaktifkan), **Pengaturan akun**; label form, `aria-invalid`, fokus keyboard (NFR-12).
- **Artefak:** 7 operasi API (§4.1–§4.2 dokumen API), 3 layar, uji `TC-USR-01..04`, `TC-AGT-01..03`.
- **Kriteria kelulusan:**
  1. Login tiga akun (Bendahara/Ketua/Anggota) berhasil; sesi kedaluwarsa setelah 12 jam ditolak `401 UNAUTHENTICATED`.
  2. Ketua/Anggota menerima `403 FORBIDDEN` pada `POST /api/members`; tanpa sesi menerima `401` (NFR-07).
  3. NIM duplikat ditolak `409 CONFLICT`; anggota yang sudah bertransaksi tidak dihapus permanen, hanya dinonaktifkan (FR-AGT-03).
  4. Reset password oleh Bendahara menghapus seluruh sesi akun target.

### Fase 3 — Transaksi, Aturan Saldo & Rilis P1 Kas HMTI (Minggu 5–6)
- **Tujuan:** produk valid terkecil yang dapat mencatat kas dan menampilkan laporan dasar (SRS 9.3(3), SRS 4.3 P1).
- **Cakupan kerja:**
  - Backend: `/api/incomes` & `/api/incomes/{id}`, `/api/expenses` & `/api/expenses/{id}`, `/api/reports/monthly` dasar; transaksi atomik `BEGIN` + `SELECT id FROM "Organisasi" FOR UPDATE` + `COMMIT`/`ROLLBACK`; AB-1, AB-3, AB-5, AB-6, AB-7; `INSUFFICIENT_BALANCE`; nomor `MSK-`/`KLR-` dari sequence.
  - Frontend: layar **Pemasukan** & **Pengeluaran** (daftar, filter bulan/sumber/anggota, cari keterangan/keperluan, form Bendahara, `ConfirmDialog` hapus), layar **Laporan Kas** dasar (rekap & tabel kronologis).
  - Rilis **P1 Kas HMTI**: konfigurasi hanya fitur wajib; verifikasi `/api/dashboard/*`, `/api/budgets/monthly`, `/api/reports/monthly.csv`, `.pdf` menjawab `404` (FR-CFG-02).
- **Artefak:** 9 operasi API, 4 layar, rilis P1, uji `TC-MSK-01..04`, `TC-KLR-01/02-01/03/04`, `TC-LAP-01-01`.
- **Kriteria kelulusan:**
  1. Skenario FR-KLR-02 (SRS 5.10): saldo `Rp300.000`, pengeluaran `Rp350.000` ditolak `"Saldo kas tidak cukup"` dan saldo tetap `Rp300.000`.
  2. `IURAN` tanpa anggota dan pengeluaran tanpa penanggung jawab ditolak `400 VALIDATION_ERROR`.
  3. Ubah/hapus pemasukan yang membuat saldo negatif ditolak; rollback terbukti tidak mengubah saldo maupun laporan (NFR-05).
  4. Dua permintaan tulis bersamaan tidak melampaui saldo (uji konkurensi `FOR UPDATE`).

### Fase 4 — Laporan Kas Lengkap & Kartu Ringkasan (Minggu 7–8)
- **Tujuan:** laporan pertanggungjawaban yang lengkap dan ringkasan angka di layar (SRS 9.3(4)).
- **Cakupan kerja:**
  - Backend: lengkapi `GET /api/reports/monthly` dengan `saldoAwal` turunan AB-6, `rincianPemasukanPerSumber` (`IURAN`, `SPONSOR`, `DANUS`, `LAINNYA`), `saldoBerjalan`, serta filter `q`/`jenis`/`sumber`/`anggotaId` tanpa mengubah rekap (FR-LAP-01–04); tambah `GET /api/dashboard/summary` (FR-DSH-01: saldo kas, pemasukan & pengeluaran bulan ini, jumlah anggota aktif).
  - Frontend: layar **Laporan Kas** (pemilih bulan, rekap, rincian per sumber, filter transaksi) dan layar **Dashboard** dengan kartu ringkasan; tombol ekspor belum tampil (menunggu Fase 6).
- **Artefak:** 2 operasi API, penyempurnaan 2 layar, uji `TC-LAP-01-01`, `TC-LAP-02..04`, `TC-DSH-01`.
- **Kriteria kelulusan:**
  1. Skenario FR-LAP-01 (SRS 5.10): saldo awal `200000` + masuk `750000` − keluar `400000` ⇒ `saldoAkhir = 550000`.
  2. Saldo awal bulan kedua sama dengan saldo akhir bulan pertama (AB-6); rincian per sumber jumlahnya sama dengan `totalPemasukan`.
  3. Kartu ringkasan menampilkan angka yang konsisten dengan laporan bulan berjalan.

### Fase 5 — Grafik & Anggaran Bulanan + Rilis P2 Kas HMIF (Minggu 9–10)
- **Tujuan:** pemantauan arus kas dan pembatasan pengeluaran bulanan (SRS 9.3(5), SRS 4.3 P2).
- **Cakupan kerja:**
  - Backend: modul `modules/dashboard` (`GET /api/dashboard/cashflow?months=6`) dan `modules/monthly-budget` (`GET /api/budgets/monthly?month=YYYY-MM`, `BudgetPolicy` yang dipanggil layanan `Pengeluaran` bila aktif); AB-4 ⇒ `400 BUDGET_EXCEEDED` dengan pesan sisa anggaran; `anggaran` muncul di respons `cashflow` bila `Anggaran Bulanan` + `Grafik` aktif (FR-DSH-03).
  - Frontend: **Grafik** arus kas 6 bulan (Recharts), **grafik pemakaian anggaran** terhadap batas, layar **Anggaran Bulanan** (batas, terpakai, sisa).
  - Rilis **P2 Kas HMIF**: `monthlyBudget: true`, `dashboard: ["SUMMARY_CARDS","CHARTS"]`, `export` masih kosong pada rilis awal fase ini (CSV ditambahkan di Fase 6). Konfigurasi **valid terhadap C2** dan tidak melanggar C1.
- **Artefak:** 2 modul opsional, 2 operasi API, 2 layar/komponen, rilis P2, uji `TC-DSH-02`, `TC-DSH-03`, `TC-ANG-01`, `TC-ANG-02-01`, `TC-ANG-03`.
- **Kriteria kelulusan:**
  1. Skenario FR-ANG-02 (SRS 5.10): batas `Rp500.000`, terpakai `Rp450.000`, pengeluaran `Rp100.000` ditolak dengan sisa anggaran `Rp50.000`, terpakai tetap `Rp450.000`.
  2. `Anggaran Bulanan` tanpa `Grafik` ditolak saat startup (C2); endpoint `/api/budgets/monthly` pada P1/P3 menjawab `404`.
  3. Grafik arus kas menampilkan 6 bulan terakhir dan grafik anggaran muncul hanya bila kedua fitur aktif.

### Fase 6 — Ekspor CSV & LPJ PDF + Rilis P3 Kas BEM (Minggu 11–12)
- **Tujuan:** unduhan laporan bulanan dan LPJ sesuai format yang dipilih produk (SRS 9.3(6), SRS 4.3 P3).
- **Cakupan kerja:**
  - Backend: modul `modules/export` — `GET /api/reports/monthly.csv` (6 kolom: Tanggal; Jenis; Sumber/Keperluan; Anggota; Jumlah; Saldo Berjalan; UTF-8 BOM, delimiter `;`) dan `GET /api/reports/monthly.pdf` (PDFKit streaming: nama organisasi, periode, rekap, tabel transaksi, tanggal dibuat, ruang tanda tangan Bendahara & Ketua); *feature gating*: format nonaktif menjawab `404` (FR-EKS-03).
  - Frontend: tombol `Unduh CSV` dan/atau `Unduh PDF` di layar **Laporan Kas** hanya untuk format yang ada di `/api/config`.
  - Rilis: lengkapi **P2** dengan `export: ["CSV"]`; rilis **P3 Kas BEM** dengan `dashboard: ["SUMMARY_CARDS"]`, `export: ["PDF"]` (valid terhadap C1 karena `Kartu Ringkasan` aktif; tidak mengaktifkan `CSV`).
- **Artefak:** modul `export`, 2 operasi API, rilis P3 + pembaruan P2, uji `TC-EKS-01`, `TC-EKS-02`, `TC-EKS-03`.
- **Kriteria kelulusan:**
  1. CSV berisi satu baris per transaksi dengan saldo berjalan yang sama dengan laporan; selesai < 3 s untuk 500 transaksi (NFR-02).
  2. LPJ PDF memuat seluruh field wajib FR-EKS-02 termasuk dua ruang tanda tangan; selesai < 5 s untuk 500 transaksi.
  3. `PDF` tanpa `Kartu Ringkasan` tetap ditolak saat startup (C1); endpoint ekspor nonaktif menjawab `404` pada P1/P2 (PDF) dan P1/P3 (CSV).

### Fase 7 — Pengerasan Keamanan, Aksesibilitas & Kegunaan (Minggu 13–14)
- **Tujuan:** memenuhi target NFR yang belum terverifikasi penuh (SRS 9.3(7)).
- **Cakupan kerja:**
  - Keamanan: audit matriks 401/403 di seluruh 22 operasi, CSRF `Origin`, TLS/HSTS, pencabutan sesi saat ganti/reset password, tinjauan `argon2id` & tidaknya password/token di log.
  - Aksesibilitas & UI: label `<label htmlFor>`, `aria-invalid`, fokus keyboard terlihat, kontras WCAG AA, cek 360 px & 1280 px tanpa gulir samping (Playwright).
  - Kegunaan: uji dengan 3 mahasiswa — Bendahara baru setelah pengenalan 10 menit mencatat 1 pemasukan + 1 pengeluaran ≤ 60 detik (NFR-03).
  - Beban: skrip **k6** dengan fixture 200 anggota + 500 transaksi/bulan; ukur p95 buka layar & simpan transaksi < 1000 ms, laporan & CSV < 3000 ms, PDF < 5000 ms (NFR-01, NFR-02); optimasi indeks bila ambang terlampaui.
- **Artefak:** laporan audit keamanan, laporan uji kegunaan, laporan uji beban k6, perbaikan UI/API.
- **Kriteria kelulusan:** seluruh target NFR-01, 02, 03, 04, 06, 07, 12 terpenuhi dan terukur; tidak ada temuan keamanan tinggi.

### Fase 8 — Pengujian Lini Produk P1–P3, Perbaikan & Demo Akhir (Minggu 15–16)
- **Tujuan:** memastikan satu basis kode menghasilkan tiga produk yang semuanya valid dan siap demo (SRS 9.3(8)).
- **Cakupan kerja:**
  - Eksekusi seluruh 31 skenario Gherkin `# language: id` (§8.3 dokumen arsitektur) dan uji otomatis Vitest/Playwright pada **P1, P2, P3**; verifikasi matriks keterlacakan §11.2 dan 7 kode error (§2.6 dokumen API).
  - Verifikasi CI: cakupan baris logika inti ≥ 70%, seluruh FR `Must` memiliki ≥ 1 uji otomatis (NFR-10); deploy staging per produk (NFR-11).
  - Uji operasi: `pg_dump` harian + restore ke staging; health check `GET /api/config` & alert (NFR-05, §9 dokumen arsitektur).
  - Perbaikan defek, finalisasi `docs/arsitektur-dokumen-kasmawa.md` §11.3 log perubahan, dan demo akhir ke dosen PO.
- **Artefak:** laporan pengujian lintas-konfigurasi, laporan cakupan, laporan restore, dokumentasi final, demo.
- **Kriteria kelulusan:**
  1. P1/P2/P3 berjalan dengan konfigurasi masing-masing, valid terhadap C1/C2 dan grup OR.
  2. Seluruh 31 FR memiliki skenario uji; seluruh FR Must otomatis; cakupan baris inti ≥ 70%.
  3. Backup/restore terverifikasi; pipeline CI/CD berhasil deploy ke staging; demo diterima dosen PO.

---

## 4. Pemetaan Kebutuhan ke Fase

### 4.1 31 kebutuhan fungsional
| Area | ID | Fitur | Fase selesai |
|---|---|---|---|
| Pengguna & akses (Inti) | FR-USR-01, 02, 03, 04 | Inti | Fase 2 |
| Konfigurasi (Inti) | FR-CFG-01, 03 | Inti | Fase 1 |
| Konfigurasi (Inti) | FR-CFG-02 | Inti | Fase 3 (diverifikasi penuh di Fase 8) |
| Data Anggota | FR-AGT-01, 02, 03 | Data Anggota | Fase 2 |
| Pemasukan | FR-MSK-01, 02, 03, 04 | Pemasukan | Fase 3 |
| Pengeluaran | FR-KLR-01, 02, 03, 04 | Pengeluaran | Fase 3 (validasi anggaran ditambah Fase 5) |
| Laporan Kas | FR-LAP-01, 02 | Laporan Kas | Fase 3 (dasar) → Fase 4 (lengkap) |
| Laporan Kas | FR-LAP-03, 04 | Laporan Kas | Fase 4 |
| Kartu Ringkasan | FR-DSH-01 | Kartu Ringkasan | Fase 4 |
| Grafik | FR-DSH-02, 03 | Grafik | Fase 5 |
| Anggaran Bulanan | FR-ANG-01, 02, 03 | Anggaran Bulanan | Fase 5 |
| Ekspor | FR-EKS-01, 02, 03 | CSV, PDF, Ekspor | Fase 6 |

### 4.2 12 kebutuhan non-fungsional
| NFR | Fase pemenuhan utama | Fase verifikasi |
|---|---|---|
| NFR-01 (p95 < 1 s) | Fase 1 (indeks), Fase 3 (query agregasi) | Fase 7, 8 |
| NFR-02 (CSV < 3 s, PDF < 5 s) | Fase 6 | Fase 7, 8 |
| NFR-03 (≤ 60 detik) | Fase 2–4 (alur form), Fase 7 (perbaikan) | Fase 7 |
| NFR-04 (360/1280 px) | Fase 2 (shell responsif) | Fase 7 |
| NFR-05 (atomik & backup) | Fase 1 (DB), Fase 3 (`FOR UPDATE`), Fase 8 (backup) | Fase 3, 8 |
| NFR-06 (`argon2id`, 12 jam, HTTPS) | Fase 1 (TLS), Fase 2 (auth) | Fase 7 |
| NFR-07 (401/403) | Fase 2 | Fase 2, 7, 8 |
| NFR-08 (`Int`, NIM unik, server-side) | Fase 1 (constraint), Fase 3 (layanan) | Fase 3, 8 |
| NFR-09 (modul opsional) | Fase 1 (`FeatureModule`), Fase 5–6 (modul) | Fase 8 |
| NFR-10 (uji & cakupan ≥ 70%) | Fase 1 (CI), tiap fase (uji) | Fase 8 |
| NFR-11 (CI/CD & lokal) | Fase 1 | Fase 8 |
| NFR-12 (WCAG AA & aksesibilitas) | Fase 2 | Fase 7 |

---

## 5. Evolusi Konfigurasi Produk per Fase

| Fase | P1 Kas HMTI | P2 Kas HMIF | P3 Kas BEM | Status C1 / C2 |
|---|---|---|---|---|
| 1–3 | Inti | Inti | Inti | P1 valid (terkecil); P2/P3 belum dirilis |
| 4 | Inti | + `SUMMARY_CARDS` | + `SUMMARY_CARDS` | Belum ada PDF/Anggaran ⇒ C1/C2 tidak terpicu |
| 5 | Inti | + `monthlyBudget`, `CHARTS`, `SUMMARY_CARDS` (**Rilis P2**) | + `SUMMARY_CARDS` | P2 memenuhi C2; belum ada PDF ⇒ C1 tidak terpicu |
| 6 | Inti | + `export: ["CSV"]` (P2 lengkap) | + `export: ["PDF"]` (**Rilis P3**) | P3 memenuhi C1 (`PDF ⇒ Kartu Ringkasan`); P2 memenuhi C2 |
| 7–8 | Tidak berubah | Tidak berubah | Tidak berubah | Ketiganya tervalidasi saat startup & diuji penuh |

---

## 6. Definition of Done & Gerbang Fase
Sebuah fase dinyatakan selesai bila seluruh syarat berikut terpenuhi:
1. **Fungsi:** seluruh FR yang menjadi cakupan fase terimplementasi sesuai `docs/api-design-kasmawa.md` dan tabel §4 di atas.
2. **Uji:** minimal satu uji otomatis per FR cakupan fase; `TC-*` terkait lulus; tidak ada regresi pada fase sebelumnya.
3. **Kualitas:** `npm run lint`, `vitest run --coverage` (gate ≥ 70% untuk logika inti sejak Fase 3), dan build Docker sukses di CI.
4. **Konfigurasi:** setiap produk yang dirilis pada fase tersebut berhasil startup dan memenuhi grup OR, C1, C2; endpoint nonaktif menjawab `404`.
5. **Dokumentasi:** §11.3 log perubahan pada `docs/arsitektur-dokumen-kasmawa.md` diperbarui dan artefak fase ditinjau dosen PO sebelum fase berikutnya dimulai.

---

## 7. Pembagian Peran Tim (Usulan)
Anggota Kelompok 6 sesuai SRS: Adha Fadhil Muhammad (10223020), Muhammad Jimlie Athoilah (10223033), Asep Mulyanuddin (10223005), Revany Raodotussaadah (10223028). Usulan peran di bawah disepakati bersama pada Fase 1 dan dapat ditukar:

| Peran | Tanggung jawab utama | Fokus per fase |
|---|---|---|
| Koordinator / Arsitek | Konfigurasi produk, validator, review arsitektur, koordinasi dosen PO | Fase 1, 5, 8 |
| Backend | Express, Prisma/PostgreSQL, layanan domain atomik, modul API | Fase 1–6 |
| Frontend | SPA React, 8 layar, aksesibilitas & responsif | Fase 2–6, 7 |
| QA / Dokumentasi | Skenario Gherkin, Vitest/Playwright/k6, laporan cakupan & dokumentasi | Fase 2–8 |

---

## 8. Risiko & Mitigasi
| Risiko | Dampak | Mitigasi |
|---|---|---|
| Konfigurasi produk melanggar C1/C2 saat rilis | Aplikasi gagal startup (FR-CFG-01) | Validator dijalankan di CI untuk P1/P2/P3 setiap push; lihat §5 |
| Konkurensi tulis transaksi melewati batas saldo | Saldo negatif / selisih kas (NFR-05) | `FOR UPDATE Organisasi` + uji konkurensi di Fase 3 |
| P2 dirilis sebelum ekspor CSV siap | Fitur `export` kosong sementara | Sengaja menunggu Fase 6; konfigurasi P2 tetap valid C1/C2 tanpa `export` |
| Target kinerja NFR-01/02 terlampaui pada 500 transaksi | Gagal verifikasi | Uji k6 di Fase 7 + indeks & agregasi satu query sejak Fase 1/3 |
| Estimasi 16 minggu terdesak | Fase 7–8 terpotong | Prioritas `Must` diselesaikan di Fase 1–6; `Should` diselesaikan sebelum Fase 7 |

---

## 9. Log Perubahan
| Tanggal | Perubahan | Rujukan |
|---|---|---|
| 2026-12-26 | Inisialisasi rencana 8 fase pengerjaan dari SRS 9.3, diselaraskan dengan `docs/arsitektur-dokumen-kasmawa.md` dan `docs/api-design-kasmawa.md` | SRS 9.3, arsitektur §11.1 |
