# Arsitektur Dokumen Proyek KasMawa

| Identitas | Isi |
|---|---|
| Produk / lini produk | KasMawa — Lini Produk Pengelolaan Kas Organisasi Mahasiswa (BEM, HMJ, UKM) |
| Jenis dokumen | Kerangka dokumentasi proyek (*documentation architecture*) — satu file indeks + blueprint lengkap |
| Sumber kebenaran | `docs/srs-kas-organisasi-mahasiswa.pdf` (21 halaman, SRS KasMawa, Kelompok 6) |
| Pembaca | Anggota tim mahasiswa, dosen sebagai *product owner*, pengembang yang merancang/membangun/menguji |
| Bahasa | Bahasa Indonesia; nilai uang dalam rupiah bulat (IDR, `Int`) |
| Status | Draft lengkap — seluruh keputusan teknis ditetapkan, siap tinjauan dosen PO (2026-12-26) |

> **Cara membaca:** Dokumen ini adalah *peta dan kerangka* seluruh dokumentasi proyek, bukan salinan SRS. Setiap bab (§4–§10) mendefinisikan **dokumen logis** yang tertaut pada ID SRS dan sudah memuat keputusan teknis yang disepakati. Semua rujukan ke SRS memakai ID (`FR-*`, `NFR-*`, `C1`/`C2`, nomor bab SRS), sehingga tidak ada duplikasi teks kebutuhan.

---

## 1. Pendahuluan

### 1.1 Tujuan
Menetapkan struktur dokumentasi KasMawa: artefak apa saja yang perlu ada, isi tiap artefak, konvensi penulisan, hubungan antar artefak, keputusan arsitektur/teknis, dan cara melacak setiap kebutuhan SRS hingga ke desain dan pengujian. Dengan satu file ini, tim bekerja dengan acuan yang sama dan dosen dapat meninjau konsistensi lini produk tanpa membuka banyak berkas.

### 1.2 Ruang lingkup kerangka
- **Termasuk:** peta dokumentasi, konvensi, arsitektur sistem, model variabilitas & konfigurasi produk, desain data, antarmuka (layar & REST API), pengujian, deployment, panduan pengguna/pengembang, manajemen iterasi, dan matriks keterlacakan.
- **Tidak termasuk:** implementasi kode, pengulangan spesifikasi kebutuhan yang sudah ada di SRS, serta dokumen ADR/OpenAPI terpisah (keduanya tertanam di §4.8 dan §7.2).
- **Batasan dari SRS yang melekat pada dokumentasi:** satu organisasi per instalasi, arsitektur monolit sederhana (SRS 2.4), antarmuka Bahasa Indonesia, uang `Int` rupiah tanpa desimal, dan konfigurasi produk wajib tervalidasi sebelum aplikasi berjalan (FR-CFG-01).

### 1.3 Peran pembaca terhadap dokumen
| Pembaca | Fokus bab |
|---|---|
| Dosen (*product owner*) | §2 peta dokumen, §5 variabilitas, §8 pengujian, §11 keterlacakan & iterasi |
| Mahasiswa anggota tim | §1–§3, §11 manajemen iterasi, §12 templat |
| Pengembang | §4 arsitektur, §5 konfigurasi, §6 data, §7 antarmuka, §9 deployment, §10 panduan pengembang |

### 1.4 Sumber kebenaran dan aturan perubahan
1. `docs/srs-kas-organisasi-mahasiswa.pdf` adalah satu-satunya sumber kebenaran untuk **apa** yang dibangun (31 FR, 12 NFR, 6 kelas domain, 11 fitur, C1–C2).
2. Dokumen ini mengatur **bagaimana dokumentasi disusun** dan **keputusan teknis pelaksanaannya**. Jika terjadi benturan dengan SRS, SRS yang menang dan dokumen ini diperbarui.
3. Setiap perubahan SRS wajib diikuti pembaruan §11 matriks keterlacakan pada iterasi yang sama.

---

## 2. Peta Dokumentasi

### 2.1 Daftar dokumen logis
Dalam satu file ini, "dokumen" adalah **bagian/bab logis** yang kelak dapat dipisah menjadi berkas tersendiri bila tim membutuhkannya.

| # | Dokumen logis | Bab | Pembaca utama | Rujukan SRS | Status isi |
|---|---|---|---|---|---|
| D0 | Indeks & peta dokumentasi | §2 | Semua | 1.1, 1.4 | Terisi |
| D1 | Konvensi & tata kelola | §3 | Tim & pengembang | 1.4, 5.10, 7.2 | Terisi |
| D2 | Dokumen Arsitektur Sistem (SAD) + ADR | §4 | Pengembang, dosen | 2, 6 (NFR), 9.1 | Terisi |
| D3 | Model Variabilitas & Konfigurasi Produk | §5 | Semua | 4, 5.9, 9.2 | Terisi |
| D4 | Desain Detail & Skema Data | §6 | Pengembang | 3, 5.1–5.4, NFR-08 | Terisi |
| D5 | Spesifikasi Antarmuka (layar & API) | §7 | Pengembang, penguji | 5, 7.1, 7.2 | Terisi |
| D6 | Rencana & Skenario Pengujian | §8 | Penguji, dosen | 5.10, 6 (NFR-10), 9.3 | Terisi |
| D7 | Deployment & Operasi | §9 | Pengembang | NFR-05, NFR-11, 9.1 | Terisi |
| D8 | Panduan Pengguna & Pengembang | §10 | Pengguna akhir, tim | 2.2, 7.1, 9.2 | Terisi |
| D9 | Manajemen Iterasi & Keterlacakan | §11 | Tim, dosen | 8, 9.3 | Terisi |
| D10 | Templat Dokumen | §12 | Tim | 5.10, 9.2 | Terisi |

### 2.2 Ketergantungan antar dokumen
```mermaid
flowchart LR
    SRS["SRS PDF<br/>(sumber kebenaran)"] --> D1["§3 Konvensi"]
    SRS --> D2["§4 Arsitektur (SAD/ADR)"]
    SRS --> D3["§5 Variabilitas & Konfigurasi"]
    SRS --> D4["§6 Desain Data & Aturan Bisnis"]
    D2 --> D4
    D3 --> D4
    D3 --> D5["§7 Layar & REST API"]
    D4 --> D5
    D2 --> D7["§9 Deployment & Operasi"]
    D5 --> D6["§8 Pengujian"]
    D3 --> D6
    D5 --> D8["§10 Panduan"]
    D7 --> D8
    D1 --> D9["§11 Iterasi & Keterlacakan"]
    D2 --> D9
    D3 --> D9
    D4 --> D9
    D5 --> D9
    D6 --> D9
    D7 --> D9
```

### 2.3 Urutan pembacaan & urutan pengerjaan
- **Pembacaan (dosen/PO):** §1 → §2 → §5 → §8 → §11.
- **Pengerjaan tim (mengikuti SRS 9.3):** §3 → §4 & §5 (iterasi 1) → §6 (iterasi 1–3) → §7 (iterasi 2–6) → §8 (mulai iterasi 2, lengkap iterasi 8) → §9 (iterasi 1, verifikasi iterasi 8) → §10 (iterasi 3 & 8).

---

## 3. Konvensi & Tata Kelola Dokumentasi

### 3.1 Pengenal (ID) wajib
| Jenis | Format | Contoh | Aturan |
|---|---|---|---|
| Kebutuhan fungsional | `FR-<area>-<nomor>` | `FR-KLR-02` | Area: `AGT`, `MSK`, `KLR`, `ANG`, `LAP`, `DSH`, `EKS`, `USR`, `CFG`; 31 FR total |
| Kebutuhan non-fungsional | `NFR-<nomor>` | `NFR-10` | `NFR-01` sampai `NFR-12`, berlaku untuk semua produk |
| Fitur | Nama persis SRS 4 | `Kartu Ringkasan`, `Anggaran Bulanan` | Dipakai langsung sebagai nama modul/konfigurasi |
| Batasan lintas-pohon | `C1`, `C2` | `C1: PDF ⇒ Kartu Ringkasan` | Formula logika diperiksa FR-CFG-01 |
| Konfigurasi produk | `P1`, `P2`, `P3` | `P1 Kas HMTI` | Satu file konfigurasi per produk/lingkungan (NFR-11) |
| Keputusan arsitektur | `ADR-001`…`ADR-005` | `ADR-003` | Tertanam di §4.8, mengikuti templat §12.1 |
| Skenario uji | `TC-<area>-<nomor>` | `TC-KLR-02-01` | Minimal satu per FR (SRS 5.10); semua FR Must otomatis (NFR-10); Gherkin |

### 3.2 Konvensi penulisan
- **Prioritas:** MoSCoW — `Must`, `Should`, `Could` (SRS 1.4). Setiap FR menyebut fitur pemiliknya; `Inti` berlaku di semua produk. Prioritas per FR mengikuti tabel SRS 5.1–5.9.
- **Bahasa:** Indonesia; istilah domain mengikuti SRS 1.3 (`Ormawa`, `Bendahara`, `Iuran kas`, `Danus`, `Sponsor`, `Saldo akhir`, `LPJ`).
- **Uang:** bilangan bulat rupiah (`Int`), tanpa desimal, tanpa pemisah ribuan di JSON/API; format `Rp` di tampilan UI dan laporan.
- **Gherkin:** memakai `# language: id` dengan `Fitur`, `Skenario`, `Dengan`, `Ketika`, `Maka`, `Dan` (SRS 5.10).
- **Error API:** satu bentuk `{"error": "<KODE>", "message": "<pesan Bahasa Indonesia>"}` dengan status `400`, `401`, `403`, `404`, atau `409` (SRS 7.2). Daftar kode final ada di §6.4.
- **Status dokumen:** `Draft` → `Review` → `Approved`; perubahan dicatat di §11.3 dengan tanggal, bab yang berubah, dan ID SRS terkait.

### 3.3 Definition of Done untuk dokumentasi
Sebuah bab dinyatakan selesai bila: (1) seluruh keputusan teknis yang menjadi cakupan iterasi tertulis eksplisit; (2) semua ID FR/NFR yang relevan muncul di bab tersebut atau di §11; (3) rujukan silang (§n, `FR-*`) valid; (4) telah ditinjau dosen PO dan ditandai `Approved`.

---

## 4. Dokumen Arsitektur Sistem (SAD)

> Berbasis SRS 2 (deskripsi umum), 6 (NFR), dan 9.1 (rekomendasi teknologi). Keputusan teknis pada bab ini mengikat seluruh iterasi.

### 4.1 Konteks dan batasan sistem
- **Konteks:** satu aplikasi web untuk satu Ormawa; klien browser (Chrome/Edge/Firefox/Safari terbaru, lebar ≥ 360 px) ↔ HTTPS ↔ server cloud (backend monolit + PostgreSQL terkelola). Tidak ada integrasi bank/payment gateway, portal anggota per-orang, unggah bukti, tagihan iuran, pengelolaan danus, atau multi-organisasi (SRS 1.2, 2.1, 2.3).
- **Pemicu eksternal:** login/logout, CRUD anggota, pencatatan/perubahan/hapus pemasukan & pengeluaran, permintaan laporan bulanan, dashboard, ekspor CSV/PDF, ganti/reset kata sandi, dan pemuatan konfigurasi saat startup.

```mermaid
flowchart LR
    B["Bendahara<br/>(baca + tulis)"] -->|"HTTPS / browser"| SPA
    K["Ketua & Anggota<br/>(read-only)"] -->|"HTTPS / browser"| SPA
    subgraph Sistem["Satu instalasi = satu Ormawa"]
        SPA["Frontend SPA<br/>(React, TS, Vite, Tailwind)"]
        API["Backend Monolit<br/>(Node 20, TS, Express)<br/>Auth · Domain · Modul Fitur"]
        DB[("PostgreSQL 15<br/>Organisasi, Akun, Sesi,<br/>Anggota, Pemasukan, Pengeluaran")]
        CFG["File konfigurasi produk<br/>+ Validator startup"]
        SPA -->|"REST JSON"| API
        API --> DB
        CFG -->|"dibaca saat startup;<br/>invalid ⇒ exit 1"| API
        CFG -->|"GET /api/config"| SPA
    end
```

### 4.2 View logika & komponen
```mermaid
flowchart TB
    subgraph Klien["Browser (SPA, React + TS + Vite + Tailwind)"]
        UI["Shell / Router / Guards Peran<br/>(menu dari /api/config)"]
        CORE["Modul Inti: Login, Anggota, Pemasukan,<br/>Pengeluaran, Laporan Kas, Pengaturan Akun"]
        OPT["Modul Opsional (dimuat hanya bila aktif):<br/>modules/monthly-budget · modules/dashboard · modules/export"]
        UI --> CORE
        UI --> OPT
    end
    subgraph Server["Backend Monolit (Node.js 20 + TS + Express)"]
        MW["Middleware: requireAuth → requireRole → requireFeature<br/>validasi input (Zod) · error handler"]
        CFG["ConfigLoader + FeatureValidator (FR-CFG-01, C1/C2)"]
        DOM["Layanan Domain: Saldo & LaporanKas<br/>(dihitung server, atomik)"]
        MOD["Modul Fitur Opsional (NFR-09)"]
        MW --> DOM
        MW --> MOD
        CFG -.->|"menolak startup bila tidak valid"| MW
        CFG -.-> MOD
    end
    DB[("PostgreSQL 15 + Prisma")]
    UI -->|"REST JSON / HTTPS"| MW
    DOM --> DB
    MOD --> DB
```

**Kontrak antar-modul (NFR-09):** setiap modul opsional mengekspor satu objek `FeatureModule { key, routes, menu, migrations?, budgetPolicy? }` yang didaftarkan ke aplikasi hanya bila fiturnya aktif pada konfigurasi. Modul inti **tidak mengimpor** modul opsional. Satu-satunya titik integrasi lintas modul: `app.ts` menyuntikkan `budgetPolicy` dari `modules/monthly-budget` ke router `Pengeluaran` sehingga layanan `Pengeluaran` memanggil `BudgetPolicy` sebelum menulis transaksi bila `Anggaran Bulanan` aktif; `modules/dashboard` dan `modules/export` hanya membaca layanan `LaporanKas`.

### 4.3 View runtime & alur kunci
| Alur | Aktor | Ringkasan | Rujukan |
|---|---|---|---|
| Startup & validasi konfigurasi | Sistem | Baca `config/product.json` → cek fitur wajib → grup OR → C1/C2 → data organisasi → gagal berhenti (`exit 1`) dengan pesan batasan | FR-CFG-01, FR-CFG-03 |
| Autentikasi & otorisasi | Semua peran | Login → cookie sesi 12 jam → `requireAuth` (401) → `requireRole` (403) → `requireFeature` (404) | FR-USR-01, 02; NFR-06, 07 |
| Catat/ubah/hapus transaksi | Bendahara | `FOR UPDATE Organisasi` → validasi input → cek saldo & sisa anggaran → INSERT/UPDATE/DELETE → hitung ulang saldo & laporan → commit/rollback | FR-MSK-01–04, FR-KLR-01–04; NFR-05, 08 |
| Rekap & ekspor laporan | Semua peran | Agregasi transaksi bulan → saldo berjalan → CSV/PDF sesuai fitur aktif | FR-LAP-01–04, FR-EKS-01–03; NFR-02 |
| Sembunyi fitur nonaktif | Frontend + API | `GET /api/config` menentukan menu; endpoint nonaktif menjawab `404` | FR-CFG-02, FR-EKS-03 |

```mermaid
sequenceDiagram
    actor B as Bendahara
    participant UI as SPA
    participant MW as Middleware
    participant D as Layanan Domain
    participant DB as PostgreSQL
    B->>UI: Isi form pengeluaran
    UI->>MW: POST /api/expenses (cookie sesi)
    MW->>MW: requireAuth → requireRole(BENDAHARA) → requireFeature(Pengeluaran)
    alt gagal otorisasi / fitur tidak aktif
        MW-->>UI: 401 / 403 / 404
    else lolos
        MW->>D: catatPengeluaran(input)
        D->>DB: BEGIN; SELECT id FROM "Organisasi" FOR UPDATE
        D->>DB: SUM pemasukan & pengeluaran ⇒ saldo kas
        alt saldo kurang
            D->>DB: ROLLBACK
            D-->>UI: 400 {"error":"INSUFFICIENT_BALANCE","message":"Saldo kas tidak cukup"}
        else saldo cukup & Anggaran Bulanan aktif
            D->>DB: cek total pengeluaran bulan vs monthlyBudget.limit
            alt melebihi batas
                D->>DB: ROLLBACK
                D-->>UI: 400 {"error":"BUDGET_EXCEEDED","message":"... sisa anggaran Rp..."}
            else valid
                D->>DB: INSERT Pengeluaran (nomorKlr dari sequence)
                D->>DB: COMMIT
                D-->>UI: 201 {id, nomorPengeluaran, saldoKas}
            end
        end
    end
```

### 4.4 View data (ringkas)
Rujuk §6 untuk model kelas, enumerasi, dan skema penuh. Prinsip arsitektur data: `LaporanKas` adalah **data turunan per bulan** yang dihitung dari `Pemasukan` dan `Pengeluaran`, bukan entri manual (SRS 3, 3.3); seluruh perhitungan saldo dilakukan di server (NFR-08).

### 4.5 View deployment
Satu container aplikasi + satu PostgreSQL terkelola per instalasi/produk; satu konfigurasi produk per lingkungan; `docker compose up` untuk lokal; GitHub Actions untuk deploy (NFR-11). Rincian penuh di §9.

```mermaid
flowchart LR
    DEV["Developer / GitHub Actions"] -->|"build & deploy image"| PROXY
    subgraph Cloud["Lingkungan cloud (satu per produk)"]
        PROXY["Reverse Proxy / TLS<br/>(Caddy / platform HTTPS)"] --> APP["Container KasMawa<br/>Node.js 20"]
        APP --> PG[("PostgreSQL terkelola")]
        PG -->|"pg_dump harian 02.00 WIB"| BK["Object storage backup<br/>retensi 30 hari"]
        CF["config/product.json<br/>(1 file per produk)"] --> APP
    end
```

### 4.6 View keamanan
| Aspek | Keputusan teknis | Rujukan |
|---|---|---|
| Kata sandi | Hash **`argon2id`**: memori 19 MiB, iterasi 2, paralelisme 1, salt acak 16 byte; perbandingan konstan-waktu | NFR-06 |
| Sesi | Tabel `Sesi` di PostgreSQL, token acak 32 byte (hex 64 karakter), berlaku **12 jam** sejak login; cookie `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=43200`; logout menghapus baris sesi & cookie; ganti/reset kata sandi menghapus seluruh sesi akun terkait | NFR-06, FR-USR-01, 03, 04 |
| CSRF | `SameSite=Lax` + validasi header `Origin` terhadap origin aplikasi pada method `POST`, `PATCH`, `DELETE` | NFR-06 |
| Transport | HTTPS wajib untuk semua akses; terminasi TLS di Caddy/reverse proxy (sertifikat otomatis), redirect HTTP→HTTPS, header HSTS | NFR-06, 2.3 |
| Otorisasi | Middleware berurutan `requireAuth` (401) → `requireRole` (403; Bendahara tulis, Ketua/Anggota baca) → `requireFeature` (404 untuk fitur nonaktif) | NFR-07, FR-USR-02, FR-CFG-02 |
| Integritas | Seluruh uang `Int` rupiah, `jumlah > 0`, `NIM` unik, saldo & laporan dihitung di server dalam transaksi atomik | NFR-08, NFR-05 |

### 4.7 Pemetaan NFR ke keputusan arsitektur
| NFR | Target | Penjamin arsitektur |
|---|---|---|
| NFR-01 | < 1 s p95 (buka layar & simpan transaksi; 200 anggota, 500 transaksi/bulan) | Monolit + indeks DB (§6.2), agregasi `SUM` satu query tanpa N+1, pagination default 50, connection pool 10; tanpa cache eksternal; diverifikasi `EXPLAIN ANALYZE` & uji k6 (§8.1) |
| NFR-02 | < 3 s laporan & CSV; < 5 s PDF (500 transaksi) | Agregasi satu query + saldo berjalan sekali; PDFKit streaming langsung ke respons; uji k6 (§8.1) |
| NFR-03 | ≤ 60 s bagi Bendahara baru setelah pengenalan 10 menit | §7.1 alur form & §10.1 panduan langkah bernomor |
| NFR-04 | 360 px & 1280 px tanpa gulir samping | SPA responsif, satu kolom di 360 px (§7.1) |
| NFR-05 | Transaksi atomik; backup harian | `FOR UPDATE` + commit/rollback (§6.3); `pg_dump` harian & uji restore (§9) |
| NFR-06 | Hash `argon2id`; sesi 12 jam; HTTPS | §4.6 |
| NFR-07 | 401 belum login; 403 read-only menulis | Middleware otorisasi peran (§4.6, §7.2) |
| NFR-08 | `Int` rupiah, jumlah > 0, NIM unik, hitung di server | §6.2 constraint & §6.3 layanan domain |
| NFR-09 | Modul opsional terpisah, aktif lewat konfigurasi | `FeatureModule` & `modules/*` (§4.2, §5.4) |
| NFR-10 | Setiap FR Must ≥ 1 uji otomatis; cakupan baris inti ≥ 70% | §8.1–§8.2; gate CI di §9 |
| NFR-11 | CI/CD push cabang utama; `docker compose up` lokal; 1 config/lingkungan | §9 |
| NFR-12 | Bahasa Indonesia, label form, fokus keyboard, WCAG AA | §7.1, §8.1 |

### 4.8 Keputusan Arsitektur (ADR)
Semua ADR berstatus **`Accepted`** sejak 2026-12-26; detail mengikuti templat §12.1.

| ID | Keputusan | Konteks | Alternatif | Konsekuensi (SRS) |
|---|---|---|---|---|
| ADR-001 | Monolit sederhana: SPA + REST API + PostgreSQL, satu organisasi per instalasi | Skala ≤ 200 anggota & 500 transaksi/bulan; dikerjakan tim mahasiswa satu semester | Microservices, multi-tenant | Deploy & pengujian sederhana; tidak mendukung banyak organisasi dalam satu instalasi (2.1, 2.4, 1.2) |
| ADR-002 | Konfigurasi produk dibaca saat startup dan divalidasi terhadap model fitur; invalid ⇒ `exit 1` | Variasi antarproduk harus konsisten dengan C1/C2 dan grup OR | Validasi saat request / saat deploy saja | Kegagalan konfigurasi terdeteksi sebelum melayani request; butuh restart untuk ganti produk (FR-CFG-01, 4.2, 2.4) |
| ADR-003 | Saldo & `LaporanKas` dihitung di server dalam transaksi DB atomik; `Int` rupiah | Selisih uang vs catatan dan risiko double-spend Bendahara bersamaan | Saldo tersimpan statis / dihitung klien / `Decimal` | Selalu konsisten & bebas presisi desimal; `FOR UPDATE` menambah serialisasi tulis per organisasi (3.3, NFR-05, 08) |
| ADR-004 | Cookie sesi server-side 12 jam + `argon2id` + otorisasi peran di middleware | Satu akun per peran; Ketua & Anggota read-only | JWT stateless tanpa pencabutan | Logout & reset password langsung mencabut sesi; perlu tabel `Sesi` (NFR-06, 07, FR-USR-02) |
| ADR-005 | Fitur opsional sebagai modul terpisah yang mendaftarkan route/layar bila aktif | Ekspor, dashboard, dan anggaran tidak ada di semua produk | `if (feature)` bersebar di kode inti | Kode opsional terisolasi & mudah diuji per konfigurasi; butuh kontrak `FeatureModule` (NFR-09, 9.2) |

---

## 5. Model Variabilitas & Konfigurasi Produk

### 5.1 Pohon fitur (11 fitur di bawah akar `KasMawa`)
```mermaid
flowchart TD
    R["KasMawa"] --> A["Data Anggota*"]
    R --> B["Pemasukan*"]
    R --> C["Pengeluaran*"]
    R --> E["Laporan Kas*"]
    R --> F["Dashboard○"]
    R --> G["Ekspor○"]
    C --> H["Anggaran Bulanan○"]
    F --> I["Kartu Ringkasan (OR)"]
    F --> J["Grafik (OR)"]
    G --> K["CSV (OR)"]
    G --> L["PDF (OR)"]
```
`*` wajib (Inti), `○` opsional. Grup OR: `Dashboard` ⇒ minimal satu dari `{Kartu Ringkasan, Grafik}`; `Ekspor` ⇒ minimal satu dari `{CSV, PDF}` (SRS 4.1).

### 5.2 Batasan lintas-pohon (divalidasi FR-CFG-01)
| ID | Formula logika | Alasan (SRS 4.2) |
|---|---|---|
| C1 | `PDF ⇒ Kartu Ringkasan` | Angka pada LPJ harus bisa dicek di layar |
| C2 | `Anggaran Bulanan ⇒ Grafik` | Pemakaian anggaran dipantau bersama grafik arus kas |

Aturan turunan: memilih `PDF` tanpa `Dashboard`/`Kartu Ringkasan` **tidak valid**; memilih `Anggaran Bulanan` tanpa `Dashboard`/`Grafik` **tidak valid**.

### 5.3 Tiga konfigurasi produk contoh (SRS 4.3)
| Fitur | P1 Kas HMTI | P2 Kas HMIF | P3 Kas BEM |
|---|---|---|---|
| Data Anggota, Pemasukan, Pengeluaran, Laporan Kas | Ya | Ya | Ya |
| Anggaran Bulanan | — | Ya | — |
| Kartu Ringkasan | — | Ya | Ya |
| Grafik | — | Ya | — |
| CSV | — | Ya | — |
| PDF | — | — | Ya |

Contoh pengguna: P1 pencatatan sederhana; P2 pembatasan anggaran + grafik; P3 LPJ PDF.

### 5.4 Perwujudan variabilitas (SRS 9.2)
1. **Satu file konfigurasi per produk** (`config/product.json`, path diambil dari env `KASMAWA_CONFIG_PATH`, default `./config/product.json`); kredensial DB tidak disimpan di file ini melainkan di env `DATABASE_URL`.
2. **Validator saat startup (FR-CFG-01):** skema divalidasi dengan Zod, lalu urutan cek: fitur wajib → grup OR → C1/C2 → `organisasi` (nama, kode, `saldoAwal ≥ 0`) → `monthlyBudget.limit > 0` bila aktif (FR-CFG-03). Bila gagal: log `FATAL: <pesan>` + **exit code 1**, aplikasi tidak membuka port.
3. **Backend (FR-CFG-02):** hanya route milik fitur aktif yang terdaftar melalui `FeatureModule`; endpoint nonaktif menjawab `404`.
4. **Frontend (FR-CFG-02):** membaca `GET /api/config` dan hanya menampilkan layar/menu fitur aktif.
5. **Modul (NFR-09):** `modules/monthly-budget`, `modules/dashboard`, `modules/export` menyimpan route, layar, dan logika fitur masing-masing.

**Skema konfigurasi final:**

| Kunci | Tipe | Default / batasan |
|---|---|---|
| `product` | `string` | wajib, nama produk |
| `organization.name` | `string` | wajib |
| `organization.code` | `string` | wajib |
| `organization.openingBalance` | `Int` | wajib, `≥ 0` |
| `features.monthlyBudget` | `boolean` | `false` |
| `features.dashboard` | `("SUMMARY_CARDS" \| "CHARTS")[]` | `[]`; minimal 1 bila `Dashboard` dipilih |
| `features.export` | `("CSV" \| "PDF")[]` | `[]`; minimal 1 bila `Ekspor` dipilih |
| `monthlyBudget.limit` | `Int` | wajib & `> 0` bila `features.monthlyBudget = true` |

**Pesan error validasi final (dicetak saat startup, FR-CFG-01/03):**
- `Fitur wajib tidak boleh dinonaktifkan: <fitur>`
- `Dashboard membutuhkan minimal satu dari Kartu Ringkasan atau Grafik`
- `Ekspor membutuhkan minimal satu dari CSV atau PDF`
- `PDF membutuhkan Kartu Ringkasan (C1)`
- `Anggaran Bulanan membutuhkan Grafik (C2)`
- `Nama dan kode organisasi wajib diisi`
- `saldoAwal tidak boleh negatif`
- `Batas anggaran harus lebih besar dari 0 bila Anggaran Bulanan dipilih`

Contoh konfigurasi P2 Kas HMIF (valid: memenuhi C2, tidak memilih PDF sehingga C1 tidak terpicu):

```json
{
  "product": "Kas HMIF",
  "organization": { "name": "HMIF", "code": "HMIF", "openingBalance": 500000 },
  "features": {
    "monthlyBudget": true,
    "dashboard": ["SUMMARY_CARDS", "CHARTS"],
    "export": ["CSV"]
  },
  "monthlyBudget": { "limit": 1000000 }
}
```

---

## 6. Desain Detail & Skema Data

### 6.1 Model kelas (6 kelas, semuanya Inti — SRS 3)
| Kelas | Atribut | Fitur | Catatan |
|---|---|---|---|
| `Organisasi` | `nama: String`, `kode: String`, `saldoAwal: Int` | Inti | Satu catatan per instalasi; komposisi ke `Akun` & `Anggota` |
| `Akun` | `email: String`, `passwordHash: String`, `peran: Peran` | Inti | Satu akun per peran disiapkan saat instalasi (SRS 2.2) |
| `Anggota` | `nim: String` (unik), `namaAnggota: String`, `jabatan: String`, `aktif: Boolean` | Inti | Dinonaktifkan, tidak dihapus permanen bila sudah bertransaksi (FR-AGT-03) |
| `Pemasukan` | `nomorPemasukan: String`, `tanggalPemasukan: Date`, `jumlahPemasukan: Int`, `sumber: SumberPemasukan`, `keterangan: String` | Inti | Anggota opsional; **wajib** bila `sumber = IURAN` (FR-MSK-01) |
| `Pengeluaran` | `nomorPengeluaran: String`, `tanggalPengeluaran: Date`, `jumlahPengeluaran: Int`, `keperluan: String` | Inti | Anggota penanggung jawab wajib (FR-KLR-01); tanpa `statusPersetujuan` (SRS 3.4) |
| `LaporanKas` | `bulan: String`, `/saldoAwal: Int`, `/totalPemasukan: Int`, `/totalPengeluaran: Int`, `/saldoAkhir: Int` | Inti | **Data turunan** per bulan (bukan tabel DB); asosiasi, multiplisitas transaksi `0..*` (SRS 3.4) |

**Enumerasi (SRS 3.2):** `Peran = {BENDAHARA, KETUA, ANGGOTA}`; `SumberPemasukan = {IURAN, SPONSOR, DANUS, LAINNYA}`.

### 6.2 ERD / skema Prisma final
Seluruh uang bertipe `BIGINT` di PostgreSQL (rupiah bulat; aman untuk skala SRS) dan dipetakan ke `number` di TypeScript. `LaporanKas` **tidak dipersistensi** — dihitung on-the-fly dari transaksi (SRS 3: data turunan), sehingga digambar sebagai kelas `<<derived>>` di bawah diagram, bukan tabel basis data.

```mermaid
erDiagram
    ORGANISASI ||--|{ AKUN : "komposisi"
    ORGANISASI ||--|{ ANGGOTA : "komposisi"
    AKUN ||--o{ SESI : ""
    ORGANISASI ||--o{ PEMASUKAN : ""
    ORGANISASI ||--o{ PENGELUARAN : ""
    ANGGOTA ||--o{ PEMASUKAN : "0..1 (wajib utk IURAN)"
    ANGGOTA ||--o{ PENGELUARAN : "1 (penanggung jawab)"
    ORGANISASI {
        bigint id PK
        varchar nama
        varchar kode UK
        bigint saldoAwal "CHECK >= 0"
    }
    AKUN {
        bigint id PK
        varchar email UK
        text passwordHash
        Peran peran
        bigint organisasiId FK
    }
    SESI {
        char id PK "token acak 32 byte"
        bigint akunId FK
        timestamptz createdAt
        timestamptz expiresAt "+12 jam"
    }
    ANGGOTA {
        bigint id PK
        varchar nim UK
        varchar namaAnggota
        varchar jabatan
        boolean aktif "DEFAULT true"
        bigint organisasiId FK
    }
    PEMASUKAN {
        bigint id PK
        varchar nomorPemasukan UK
        date tanggalPemasukan
        bigint jumlahPemasukan "CHECK > 0"
        SumberPemasukan sumber
        text keterangan
        bigint anggotaId FK "nullable; NOT NULL utk IURAN"
        bigint organisasiId FK
    }
    PENGELUARAN {
        bigint id PK
        varchar nomorPengeluaran UK
        date tanggalPengeluaran
        bigint jumlahPengeluaran "CHECK > 0"
        text keperluan
        bigint anggotaId FK "NOT NULL"
        bigint organisasiId FK
    }
```

| Tabel | Constraint & indeks utama |
|---|---|
| `Organisasi` | `UNIQUE(kode)`, `CHECK(saldoAwal >= 0)`; satu baris per instalasi |
| `Akun` | `UNIQUE(email)`, FK `organisasiId → Organisasi`, enum `Peran` |
| `Sesi` | `PK(id)` token 64 hex, FK `akunId → Akun ON DELETE CASCADE`, indeks `(akunId)`, `(expiresAt)`; baris kedaluwarsa dibersihkan saat login |
| `Anggota` | `UNIQUE(nim)`, FK `organisasiId`, indeks `(aktif)`, `(namaAnggota)` |
| `Pemasukan` | `UNIQUE(nomorPemasukan)`, `CHECK(jumlahPemasukan > 0)`, `CHECK(sumber <> 'IURAN' OR anggotaId IS NOT NULL)`, indeks `(tanggalPemasukan)`, `(sumber)`, `(anggotaId)` |
| `Pengeluaran` | `UNIQUE(nomorPengeluaran)`, `CHECK(jumlahPengeluaran > 0)`, `anggotaId NOT NULL`, indeks `(tanggalPemasukan)`, `(anggotaId)` |

**Generator nomor transaksi:** sequence PostgreSQL `kasmawa_incomes_seq` dan `kasmawa_expenses_seq`, Format `MSK-0001` dan `KLR-0001` (`padStart(4, '0')`), diambil di dalam transaksi penulisan agar unik dan atomik.

**`LaporanKas` (turunan, `<<derived>>`):** DTO `{ bulan, saldoAwal, totalPemasukan, totalPengeluaran, saldoAkhir, transaksi[] }` dihitung dari `Pemasukan` + `Pengeluaran` untuk `month=YYYY-MM`; tidak ada tabel/migrasi tersendiri.

### 6.3 Aturan bisnis & algoritma (SRS 3.3)
| ID | Aturan | Rujukan |
|---|---|---|
| AB-1 | `Saldo kas = saldoAwal organisasi + Σ pemasukan − Σ pengeluaran` | 3.3, NFR-08 |
| AB-2 | Laporan kas dihitung otomatis setiap ada perubahan transaksi: layar menampilkan saldo awal, masuk, keluar, saldo akhir **per transaksi**; unduhan CSV/PDF direkap **per bulan** | 3.3, FR-LAP-01 |
| AB-3 | Pengeluaran dicatat langsung oleh Bendahara; ditolak bila melebihi saldo kas | FR-KLR-02 |
| AB-4 | Di produk `Anggaran Bulanan`, total pengeluaran bulan itu tidak boleh melebihi `monthlyBudget.limit` (konfigurasi, `> 0`); penolakan menyebutkan sisa anggaran | FR-ANG-02, FR-CFG-03 |
| AB-5 | Pemasukan tidak dapat diubah/dihapus bila akibatnya saldo menjadi negatif | FR-MSK-03, 04 |
| AB-6 | Saldo awal bulan laporan = saldo akhir bulan sebelumnya (= `saldoAwal` + seluruh transaksi sebelum bulan itu), atau `saldoAwal` organisasi untuk bulan pertama | FR-LAP-02 |
| AB-7 | Semua uang `Int` rupiah; `jumlah > 0`; `NIM` unik; perhitungan di server | NFR-08 |

**Algoritma tulis transaksi (ATOMIK, NFR-05):**
1. `BEGIN` transaksi PostgreSQL.
2. `SELECT id FROM "Organisasi" WHERE id = $1 FOR UPDATE` — mengunci satu baris organisasi sehingga dua Bendahara tidak dapat melewati batas saldo/anggaran secara bersamaan.
3. Hitung saldo kas saat ini dari `saldoAwal` + `SUM(pemasukan)` − `SUM(pengeluaran)`.
4. Untuk pengeluaran: tolak bila `jumlah > saldo` (`INSUFFICIENT_BALANCE`); bila `Anggaran Bulanan` aktif, hitung `terpakai` bulan itu dan tolak bila `terpakai + jumlah > limit` (`BUDGET_EXCEEDED`, pesan memuat sisa anggaran).
5. Untuk ubah/hapus pemasukan: hitung ulang saldo tanpa transaksi lama; tolak bila negatif (`INSUFFICIENT_BALANCE`).
6. `INSERT` / `UPDATE` / `DELETE`, lalu `COMMIT`; pada kegagalan apa pun `ROLLBACK` sehingga saldo dan laporan tidak berubah sebagian.

**Algoritma baca laporan & saldo berjalan:** ambil seluruh transaksi bulan terpilih diurutkan `ORDER BY tanggal, id`; mulai dengan `saldo = saldoAwalBulan` (AB-6); untuk tiap baris tambahkan `jumlahPemasukan` atau kurangi `jumlahPengeluaran` dan simpan sebagai `saldoBerjalan`; rekap `totalPemasukan` per sumber (`IURAN`, `SPONSOR`, `DANUS`, `LAINNYA`).

**Filter & paginasi daftar:** query `month=YYYY-MM`, `sumber`, `anggotaId`, `q` (pencarian `ILIKE` pada `keterangan`/`keperluan`), `page` (default `1`), `pageSize` (default `50`, maks `200`); respons `{ data, meta: { page, pageSize, total } }`. Laporan bulanan dan ekspor tidak dipaginasi (batas kerja ~500 transaksi/bulan sesuai SRS 2.5).

### 6.4 Kode error & validasi input
Semua error domain memakai satu bentuk `{"error": "<KODE>", "message": "<pesan Bahasa Indonesia>"}`.

| Kode | HTTP | Dipicu oleh | Contoh pesan |
|---|---|---|---|
| `INSUFFICIENT_BALANCE` | 400 | AB-3, AB-5 | `Saldo kas tidak cukup` |
| `BUDGET_EXCEEDED` | 400 | AB-4 | `Anggaran bulanan tidak cukup, sisa anggaran Rp50.000` |
| `VALIDATION_ERROR` | 400 | Input gagal Zod: `jumlah <= 0`, bukan bilangan bulat, tanggal/bulan tidak valid, `IURAN` tanpa anggota, `Anggaran Bulanan` tanpa `Grafik` | `Jumlah harus lebih besar dari 0` |
| `UNAUTHENTICATED` | 401 | Tidak ada sesi / sesi kedaluwarsa | `Silakan login terlebih dahulu` |
| `FORBIDDEN` | 403 | Ketua/Anggota mencoba menulis atau mengatur ulang kata sandi orang lain | `Peran ini hanya memiliki akses baca` |
| `NOT_FOUND` | 404 | Resource tidak ada, atau fitur/format ekspor tidak dipilih (FR-CFG-02, FR-EKS-03) | `Fitur tidak tersedia pada produk ini` |
| `CONFLICT` | 409 | NIM/email sudah digunakan; konflik versi saat ubah data | `NIM sudah terdaftar` |

**Validasi input per area:** NIM unik & non-kosong; email valid & unik; `jumlah > 0` bilangan bulat; `sumber` ∈ enumerasi; `anggotaId` wajib untuk `sumber = IURAN` dan untuk semua `Pengeluaran`; `bulan` berformat `YYYY-MM`; `password` baru minimal 8 karakter dengan verifikasi kata sandi lama untuk ubah sendiri (FR-USR-03).

**`INVALID_CONFIGURATION` bukan error HTTP:** validasi konfigurasi terjadi sebelum server membuka port. Kegagalan menghasilkan `FATAL: <pesan batasan>` di log startup dan `exit code 1` (§5.4); tidak ada respons HTTP yang dikirim (FR-CFG-01). Error tak terduga ditangani middleware terakhir sebagai `500` dengan log terstruktur dan tidak membocorkan detail internal.

---

## 7. Spesifikasi Antarmuka

### 7.1 Delapan layar (SRS 7.1)
| Layar | Pengguna | Fitur | Isi & aturan utama |
|---|---|---|---|
| Login | Semua peran | Inti | Email, kata sandi |
| Dashboard | Semua peran | `Dashboard` | Kartu ringkasan dan/atau grafik sesuai pilihan fitur; tambahan grafik anggaran bila `Anggaran Bulanan` + `Grafik` aktif (FR-DSH-01–03) |
| Data Anggota | Baca: semua; Tulis: Bendahara | `Data Anggota` | Daftar, cari NIM/nama, filter aktif/nonaktif, tambah & ubah; aktif/nonaktifkan (FR-AGT-01–03) |
| Pemasukan | Baca: semua; Tulis: Bendahara | `Pemasukan` | Daftar & filter bulan/sumber/anggota, cari keterangan, catat/ubah/hapus (FR-MSK-01–04) |
| Pengeluaran | Baca: semua; Tulis: Bendahara | `Pengeluaran` | Daftar & filter bulan/anggota, cari keperluan, catat/ubah/hapus dengan validasi saldo & anggaran (FR-KLR-01–04) |
| Laporan Kas | Semua peran | `Laporan Kas` | Pilih bulan/tahun, rekap saldo, rincian per sumber (IURAN/SPONSOR/DANUS/LAINNYA), tabel transaksi kronologis + saldo berjalan, tombol CSV/PDF sesuai `Ekspor` (FR-LAP-01–04, FR-EKS-03) |
| Anggaran Bulanan | Semua peran | `Anggaran Bulanan` | Batas, terpakai, sisa anggaran bulan terpilih (FR-ANG-01–03) |
| Pengaturan akun | Semua peran | Inti | Ganti kata sandi sendiri; Bendahara mengatur ulang kata sandi Ketua/Anggota (FR-USR-03, 04) |

**Wireframe teks & peta navigasi:**
- **Shell:** header berisi nama produk, nama/peran pengguna aktif, tombol `Keluar`; sidebar kiri lebar 240 px pada layar ≥ 768 px, berubah menjadi *drawer* dari tombol menu pada 360 px. Daftar menu berasal dari `GET /api/config` sehingga layar nonaktif tidak pernah dirender.
- **Urutan menu:** `Dashboard` (bila aktif; jika tidak, `Laporan Kas` sebagai beranda) → `Data Anggota` → `Pemasukan` → `Pengeluaran` → `Laporan Kas` → `Anggaran Bulanan` (bila aktif) → `Pengaturan akun`.
- **Komponen bersama:** `DataTable` (filter + pencarian + paginasi), `TransactionForm` (hanya ditampilkan untuk Bendahara), `ConfirmDialog` (konfirmasi hapus), `MonthPicker` (`YYYY-MM`), `SummaryCards`, `CashflowChart` (Recharts), `BudgetBar`, tombol `Unduh CSV` / `Unduh PDF` di Laporan Kas.
- **Tata letak form:** satu kolom pada 360 px, dua kolom pada 1280 px; setiap isian memiliki `<label htmlFor>`, `aria-invalid` dan pesan error inline; saat validasi gagal fokus otomatis berpindah ke field pertama yang error; tombol kirim dinonaktifkan selama permintaan berlangsung; kontras teks memenuhi WCAG AA dan fokus keyboard terlihat (NFR-12). Tidak ada gulir horizontal pada 360 px maupun 1280 px (NFR-04).

### 7.2 REST API (22 operasi pada 17 path di bawah `/api`, JSON)
Autentikasi memakai **cookie sesi** (`HttpOnly`, 12 jam), bukan header Bearer. Semua endpoint kecuali `POST /api/auth/login` memerlukan sesi login. Uang berupa bilangan bulat rupiah. Endpoint fitur nonaktif menjawab `404` (FR-CFG-02, FR-EKS-03).

| Metode & path | Kegunaan | Peran | Fitur |
|---|---|---|---|
| `POST /api/auth/login` | Login & mulai sesi | Publik | Inti |
| `POST /api/auth/logout` | Logout & akhiri sesi | Semua peran | Inti |
| `PATCH /api/auth/password` | Ganti kata sandi sendiri; atur ulang Ketua/Anggota | Semua peran; atur ulang: Bendahara | Inti |
| `GET /api/config` | Fitur dipilih & pengaturan untuk frontend (juga dipakai sebagai health check) | Semua peran | Inti |
| `GET /api/organization` | Nama, kode, `saldoAwal` | Semua peran | Inti |
| `GET, POST /api/members` | Daftar / tambah anggota | Baca: semua; Tulis: Bendahara | `Data Anggota` |
| `PATCH /api/members/{id}` | Ubah data & status aktif | Bendahara | `Data Anggota` |
| `GET, POST /api/incomes` | Daftar / catat pemasukan | Baca: semua; Tulis: Bendahara | `Pemasukan` |
| `PATCH, DELETE /api/incomes/{id}` | Ubah / hapus pemasukan | Bendahara | `Pemasukan` |
| `GET, POST /api/expenses` | Daftar / catat pengeluaran | Baca: semua; Tulis: Bendahara | `Pengeluaran` |
| `PATCH, DELETE /api/expenses/{id}` | Ubah / hapus pengeluaran | Bendahara | `Pengeluaran` |
| `GET /api/reports/monthly?month=YYYY-MM` | Rekap laporan kas satu bulan | Semua peran | `Laporan Kas` |
| `GET /api/dashboard/summary` | Data kartu ringkasan | Semua peran | `Kartu Ringkasan` |
| `GET /api/dashboard/cashflow?months=6` | Data grafik arus kas & pemakaian anggaran | Semua peran | `Grafik` |
| `GET /api/budgets/monthly?month=YYYY-MM` | Batas, terpakai, sisa anggaran | Semua peran | `Anggaran Bulanan` |
| `GET /api/reports/monthly.csv?month=YYYY-MM` | Ekspor laporan ke CSV | Semua peran | `CSV` |
| `GET /api/reports/monthly.pdf?month=YYYY-MM` | Ekspor LPJ ke PDF | Semua peran | `PDF` |

Konvensi respons: `200 OK` untuk `GET`/`PATCH`, `201 Created` untuk `POST` pembuatan resource, `204 No Content` untuk `DELETE`/`logout`, dan `{"error","message"}` untuk error (§6.4). Daftar dengan paginasi memakai `{ data, meta: { page, pageSize, total } }`.

**Contoh (SRS 7.2):** `POST /api/expenses` dengan body
```json
{
  "tanggalPengeluaran": "2026-12-20",
  "jumlahPengeluaran": 150000,
  "keperluan": "Konsumsi rapat pengurus",
  "anggotaId": 12
}
```
menghasilkan `201 Created`:
```json
{ "id": 87, "nomorPengeluaran": "KLR-0087", "saldoKas": 1250000 }
```

**Spesifikasi OpenAPI 3.0.3 ringkas:**
```yaml
openapi: 3.0.3
info:
  title: KasMawa API
  version: 1.0.0
  description: REST API KasMawa — satu organisasi per instalasi; uang bilangan bulat rupiah (Int).
servers:
  - url: /api
components:
  securitySchemes:
    sessionCookie:
      type: apiKey
      in: cookie
      name: kasmawa_session
  schemas:
    Error:
      type: object
      required: [error, message]
      properties:
        error: { type: string, example: INSUFFICIENT_BALANCE }
        message: { type: string, example: Saldo kas tidak cukup }
    LoginRequest:
      type: object
      required: [email, password]
      properties:
        email: { type: string, format: email }
        password: { type: string }
    PasswordRequest:
      type: object
      required: [oldPassword, newPassword]
      properties:
        oldPassword: { type: string }
        newPassword: { type: string, minLength: 8 }
        targetAkunId: { type: integer, description: "Hanya Bendahara untuk reset Ketua/Anggota" }
    MemberInput:
      type: object
      required: [nim, namaAnggota, jabatan]
      properties:
        nim: { type: string }
        namaAnggota: { type: string }
        jabatan: { type: string }
        aktif: { type: boolean, default: true }
    IncomeInput:
      type: object
      required: [tanggalPemasukan, jumlahPemasukan, sumber]
      properties:
        tanggalPemasukan: { type: string, format: date }
        jumlahPemasukan: { type: integer, minimum: 1 }
        sumber: { type: string, enum: [IURAN, SPONSOR, DANUS, LAINNYA] }
        keterangan: { type: string }
        anggotaId: { type: integer, nullable: true, description: "Wajib bila sumber = IURAN" }
    ExpenseInput:
      type: object
      required: [tanggalPengeluaran, jumlahPengeluaran, keperluan, anggotaId]
      properties:
        tanggalPengeluaran: { type: string, format: date }
        jumlahPengeluaran: { type: integer, minimum: 1 }
        keperluan: { type: string }
        anggotaId: { type: integer }
    TransactionResult:
      type: object
      properties:
        id: { type: integer }
        nomorPemasukan: { type: string }
        nomorPengeluaran: { type: string }
        saldoKas: { type: integer }
    Paged:
      type: object
      properties:
        data: { type: array, items: { type: object } }
        meta:
          type: object
          properties:
            page: { type: integer, default: 1 }
            pageSize: { type: integer, default: 50, maximum: 200 }
            total: { type: integer }
  responses:
    Unauthorized: { description: "401 UNAUTHENTICATED", content: { application/json: { schema: { $ref: "#/components/schemas/Error" } } } }
    Forbidden: { description: "403 FORBIDDEN", content: { application/json: { schema: { $ref: "#/components/schemas/Error" } } } }
    NotFound: { description: "404 NOT_FOUND / fitur tidak aktif", content: { application/json: { schema: { $ref: "#/components/schemas/Error" } } } }
    BadRequest: { description: "400 VALIDATION_ERROR / INSUFFICIENT_BALANCE / BUDGET_EXCEEDED", content: { application/json: { schema: { $ref: "#/components/schemas/Error" } } } }
security:
  - sessionCookie: []
paths:
  /auth/login:
    post: { operationId: login, security: [], requestBody: { content: { application/json: { schema: { $ref: "#/components/schemas/LoginRequest" } } } }, responses: { "200": { description: "Sesi dimulai (Set-Cookie)" }, "401": { $ref: "#/components/responses/Unauthorized" } } }
  /auth/logout:
    post: { operationId: logout, responses: { "204": { description: "Sesi diakhiri" }, "401": { $ref: "#/components/responses/Unauthorized" } } }
  /auth/password:
    patch: { operationId: changeOrResetPassword, requestBody: { content: { application/json: { schema: { $ref: "#/components/schemas/PasswordRequest" } } } }, responses: { "204": { description: "Kata sandi diperbarui" }, "400": { $ref: "#/components/responses/BadRequest" }, "403": { $ref: "#/components/responses/Forbidden" } } }
  /config:
    get: { operationId: getProductConfig, responses: { "200": { description: "Fitur aktif & pengaturan organisasi" }, "401": { $ref: "#/components/responses/Unauthorized" } } }
  /organization:
    get: { operationId: getOrganization, responses: { "200": { description: "nama, kode, saldoAwal" }, "401": { $ref: "#/components/responses/Unauthorized" } } }
  /members:
    get: { operationId: listMembers, parameters: [{ name: q, in: query, schema: { type: string } }, { name: aktif, in: query, schema: { type: boolean } }, { name: page, in: query, schema: { type: integer } }, { name: pageSize, in: query, schema: { type: integer } }], responses: { "200": { description: "Daftar anggota", content: { application/json: { schema: { $ref: "#/components/schemas/Paged" } } } }, "404": { $ref: "#/components/responses/NotFound" } } }
    post: { operationId: createMember, requestBody: { content: { application/json: { schema: { $ref: "#/components/schemas/MemberInput" } } } }, responses: { "201": { description: "Anggota dibuat" }, "400": { $ref: "#/components/responses/BadRequest" }, "403": { $ref: "#/components/responses/Forbidden" }, "409": { description: "409 CONFLICT — NIM duplikat" } } }
  /members/{id}:
    patch: { operationId: updateMember, parameters: [{ name: id, in: path, required: true, schema: { type: integer } }], requestBody: { content: { application/json: { schema: { $ref: "#/components/schemas/MemberInput" } } } }, responses: { "200": { description: "Anggota diperbarui" }, "403": { $ref: "#/components/responses/Forbidden" }, "404": { $ref: "#/components/responses/NotFound" } } }
  /incomes:
    get: { operationId: listIncomes, parameters: [{ name: month, in: query, schema: { type: string, pattern: "^\\d{4}-\\d{2}$" } }, { name: sumber, in: query, schema: { type: string } }, { name: anggotaId, in: query, schema: { type: integer } }, { name: q, in: query, schema: { type: string } }], responses: { "200": { description: "Daftar pemasukan", content: { application/json: { schema: { $ref: "#/components/schemas/Paged" } } } }, "404": { $ref: "#/components/responses/NotFound" } } }
    post: { operationId: createIncome, requestBody: { content: { application/json: { schema: { $ref: "#/components/schemas/IncomeInput" } } } }, responses: { "201": { description: "Pemasukan dicatat", content: { application/json: { schema: { $ref: "#/components/schemas/TransactionResult" } } } }, "400": { $ref: "#/components/responses/BadRequest" }, "403": { $ref: "#/components/responses/Forbidden" } } }
  /incomes/{id}:
    patch: { operationId: updateIncome, parameters: [{ name: id, in: path, required: true, schema: { type: integer } }], requestBody: { content: { application/json: { schema: { $ref: "#/components/schemas/IncomeInput" } } } }, responses: { "200": { description: "Pemasukan diperbarui" }, "400": { $ref: "#/components/responses/BadRequest" }, "403": { $ref: "#/components/responses/Forbidden" } } }
    delete: { operationId: deleteIncome, parameters: [{ name: id, in: path, required: true, schema: { type: integer } }], responses: { "204": { description: "Pemasukan dihapus" }, "400": { $ref: "#/components/responses/BadRequest" }, "403": { $ref: "#/components/responses/Forbidden" } } }
  /expenses:
    get: { operationId: listExpenses, parameters: [{ name: month, in: query, schema: { type: string } }, { name: anggotaId, in: query, schema: { type: integer } }, { name: q, in: query, schema: { type: string } }], responses: { "200": { description: "Daftar pengeluaran", content: { application/json: { schema: { $ref: "#/components/schemas/Paged" } } } }, "404": { $ref: "#/components/responses/NotFound" } } }
    post: { operationId: createExpense, requestBody: { content: { application/json: { schema: { $ref: "#/components/schemas/ExpenseInput" } } } }, responses: { "201": { description: "Pengeluaran dicatat", content: { application/json: { schema: { $ref: "#/components/schemas/TransactionResult" } } } }, "400": { $ref: "#/components/responses/BadRequest" }, "403": { $ref: "#/components/responses/Forbidden" } } }
  /expenses/{id}:
    patch: { operationId: updateExpense, parameters: [{ name: id, in: path, required: true, schema: { type: integer } }], requestBody: { content: { application/json: { schema: { $ref: "#/components/schemas/ExpenseInput" } } } }, responses: { "200": { description: "Pengeluaran diperbarui" }, "400": { $ref: "#/components/responses/BadRequest" }, "403": { $ref: "#/components/responses/Forbidden" } } }
    delete: { operationId: deleteExpense, parameters: [{ name: id, in: path, required: true, schema: { type: integer } }], responses: { "204": { description: "Pengeluaran dihapus" }, "400": { $ref: "#/components/responses/BadRequest" }, "403": { $ref: "#/components/responses/Forbidden" } } }
  /reports/monthly:
    get: { operationId: getMonthlyReport, parameters: [{ name: month, in: query, required: true, schema: { type: string, pattern: "^\\d{4}-\\d{2}$" } }], responses: { "200": { description: "Rekap saldo, rincian per sumber, daftar transaksi kronologis + saldo berjalan" }, "404": { $ref: "#/components/responses/NotFound" } } }
  /dashboard/summary:
    get: { operationId: getDashboardSummary, responses: { "200": { description: "Saldo kas, pemasukan bulan ini, pengeluaran bulan ini, jumlah anggota aktif" }, "404": { $ref: "#/components/responses/NotFound" } } }
  /dashboard/cashflow:
    get: { operationId: getCashflow, parameters: [{ name: months, in: query, schema: { type: integer, default: 6 } }], responses: { "200": { description: "Grafik arus kas 6 bulan terakhir & pemakaian anggaran bila aktif" }, "404": { $ref: "#/components/responses/NotFound" } } }
  /budgets/monthly:
    get: { operationId: getMonthlyBudget, parameters: [{ name: month, in: query, required: true, schema: { type: string } }], responses: { "200": { description: "Batas, terpakai, sisa anggaran" }, "404": { $ref: "#/components/responses/NotFound" } } }
  /reports/monthly.csv:
    get: { operationId: exportMonthlyCsv, parameters: [{ name: month, in: query, required: true, schema: { type: string } }], responses: { "200": { description: "CSV: tanggal, jenis, sumber/keperluan, anggota, jumlah, saldo berjalan" }, "404": { $ref: "#/components/responses/NotFound" } } }
  /reports/monthly.pdf:
    get: { operationId: exportMonthlyPdf, parameters: [{ name: month, in: query, required: true, schema: { type: string } }], responses: { "200": { description: "LPJ PDF: nama organisasi, periode, rekap, tabel transaksi, tanggal dibuat, ruang tanda tangan Bendahara & Ketua" }, "404": { $ref: "#/components/responses/NotFound" } } }
```

---

## 8. Rencana & Skenario Pengujian

### 8.1 Strategi pengujian
| Jenis | Alat | Cakupan | Rujukan |
|---|---|---|---|
| Unit & layanan domain | Vitest | Aturan bisnis AB-1–AB-7, validator C1/C2, hitung saldo & laporan, generator nomor | 3.3, 4.2, NFR-08, NFR-10 |
| API | Vitest + supertest | 22 operasi (17 path), 401/403/404/409, error seragam, atomisitas rollback | 7.2, NFR-05, 07 |
| End-to-end | Playwright | Alur 8 layar, peran, sembunyi fitur, form & fokus keyboard, responsif 360/1280 px | 7.1, NFR-04, FR-CFG-02, NFR-12 |
| Beban | **k6** | Fixture 200 anggota + 500 transaksi/bulan; threshold p95 < 1000 ms (buka layar & simpan transaksi), < 3000 ms (laporan & CSV), < 5000 ms (PDF); dijalankan di staging iterasi 7–8 | NFR-01, NFR-02 |
| Kegunaan | Uji dengan 3 mahasiswa | Catat 1 pemasukan + 1 pengeluaran ≤ 60 detik setelah pengenalan 10 menit | NFR-03 |
| Keamanan & aksesibilitas | Tinjauan kode + uji API + cek navigasi keyboard | `argon2id`, sesi 12 jam, HTTPS/CSRF, 401/403, label & kontras WCAG AA | NFR-06, 07, 12 |
| Lini produk | Matriks konfigurasi P1/P2/P3 | Jalankan seluruh pengujian pada ketiga produk | Iterasi 8 (SRS 9.3) |

**Target cakupan (NFR-10):** setiap FR berprioritas `Must` memiliki minimal satu uji otomatis; cakupan baris logika inti minimal **70%**; laporan cakupan (`vitest run --coverage`) menjadi gate wajib di CI.

### 8.2 Daftar 31 FR & ID uji minimal
Prioritas per FR mengikuti tabel SRS 5.1–5.9; seluruh 31 FR memperoleh minimal satu skenario Gherkin (SRS 5.10) dan seluruh FR `Must` memiliki uji otomatis (NFR-10).

| Area | ID | Fitur pemilik | ID uji minimal |
|---|---|---|---|
| Data anggota | FR-AGT-01, 02, 03 | Data Anggota | `TC-AGT-01`, `TC-AGT-02`, `TC-AGT-03` |
| Pemasukan | FR-MSK-01, 02, 03, 04 | Pemasukan | `TC-MSK-01`…`TC-MSK-04` |
| Pengeluaran | FR-KLR-01, 02, 03, 04 | Pengeluaran | `TC-KLR-01`, `TC-KLR-02-01`, `TC-KLR-03`, `TC-KLR-04` |
| Anggaran bulanan | FR-ANG-01, 02, 03 | Anggaran Bulanan | `TC-ANG-01`, `TC-ANG-02-01`, `TC-ANG-03` |
| Laporan kas | FR-LAP-01, 02, 03, 04 | Laporan Kas | `TC-LAP-01-01`, `TC-LAP-02`…`TC-LAP-04` |
| Dashboard | FR-DSH-01, 02, 03 | Kartu Ringkasan; Grafik | `TC-DSH-01`, `TC-DSH-02`, `TC-DSH-03` |
| Ekspor | FR-EKS-01, 02, 03 | CSV; PDF; Ekspor | `TC-EKS-01`, `TC-EKS-02`, `TC-EKS-03` |
| Pengguna & akses | FR-USR-01, 02, 03, 04 | Inti | `TC-USR-01`…`TC-USR-04` |
| Konfigurasi | FR-CFG-01, 02, 03 | Inti | `TC-CFG-01-01`, `TC-CFG-02`, `TC-CFG-03` |

### 8.3 Empat skenario awal (SRS 5.10 — titik awal otomatisasi)
```gherkin
# language: id
Fitur: Pengeluaran melebihi saldo ditolak (FR-KLR-02)
  Skenario: Bendahara mencatat pengeluaran di atas saldo
    Dengan saldo kas sebesar Rp300.000
    Ketika Bendahara mencatat pengeluaran sebesar Rp350.000
    Maka sistem menolak dengan pesan "Saldo kas tidak cukup"
    Dan saldo kas tetap Rp300.000

# language: id
Fitur: Konfigurasi tidak valid (FR-CFG-01)
  Skenario: PDF tanpa Kartu Ringkasan
    Dengan konfigurasi yang memilih PDF tetapi tidak memilih Kartu Ringkasan
    Ketika sistem dinyalakan
    Maka sistem berhenti dengan pesan "PDF membutuhkan Kartu Ringkasan"

# language: id
Fitur: Pengeluaran melebihi sisa anggaran (FR-ANG-02)
  Skenario: Anggaran bulan ini hampir habis
    Dengan batas anggaran Rp500.000 dan pengeluaran bulan ini sebesar Rp450.000
    Ketika Bendahara mencatat pengeluaran sebesar Rp100.000
    Maka sistem menolak dan menyebutkan sisa anggaran sebesar Rp50.000
    Dan total pengeluaran bulan ini tetap Rp450.000

# language: id
Fitur: Saldo akhir laporan bulan (FR-LAP-01)
  Skenario: Rekap satu bulan dihitung dari transaksi
    Dengan saldo awal bulan sebesar Rp200.000
    Dan total pemasukan bulan itu sebesar Rp750.000
    Dan total pengeluaran bulan itu sebesar Rp400.000
    Ketika pengguna membuka laporan bulan tersebut
    Maka saldo akhir yang ditampilkan adalah Rp550.000
```

### 8.4 Matriks eksekusi per konfigurasi & data uji
| Konfigurasi | Fitur aktif tambahan | Skenario wajib tambahan |
|---|---|---|
| P1 Kas HMTI | — | Inti + penolakan fitur nonaktif (`404`, menu tidak tampil) |
| P2 Kas HMIF | Anggaran Bulanan, Kartu Ringkasan, Grafik, CSV | FR-ANG-01–03, FR-DSH-01–03, FR-EKS-01, C2 terpenuhi, PDF `404` |
| P3 Kas BEM | Kartu Ringkasan, PDF | FR-DSH-01, FR-EKS-02–03, isi LPJ & tanda tangan, C1 terpenuhi, CSV `404` |

**Fixture data uji bersama:** satu organisasi `HMIF` (`saldoAwal = 200000`); tiga akun (`bendahara@kasmawa.test`, `ketua@kasmawa.test`, `anggota@kasmawa.test`); lima anggota (empat aktif, satu nonaktif, satu sudah bertransaksi); transaksi lintas tiga bulan berurutan (Agustus, September, Oktober 2026) mencakup keempat `SumberPemasukan` dan pengeluaran dengan penanggung jawab. Skenario tambahan mencakup: `IURAN` tanpa anggota ditolak, pengeluaran tanpa penanggung jawab ditolak, ubah/hapus pemasukan yang membuat saldo negatif ditolak, `CONFLICT` NIM duplikat, `401` tanpa sesi, `403` Ketua/Anggota menulis, `404` endpoint fitur nonaktif, sesi kedaluwarsa setelah 12 jam, dan validasi C1/C2 saat startup. Laporan hasil pengujian iterasi 8 dibangkitkan otomatis oleh CI dari tiga konfigurasi P1–P3.

---

## 9. Deployment & Operasi

| Aspek | Keputusan teknis | Rujukan |
|---|---|---|
| Lokal | `docker compose up` menjalankan service `app` (Node.js 20, port `3000`) + `db` (`postgres:15-alpine`, port `5432`, volume `pgdata`). Env: `DATABASE_URL=postgresql://kasmawa:kasmawa@db:5432/kasmawa`, `KASMAWA_CONFIG_PATH=/app/config/product.json`; file konfigurasi di-mount read-only. Health check memakai `GET /api/config`. | NFR-11 |
| Cloud | Satu container Docker di layanan container cloud + PostgreSQL terkelola; TLS di reverse proxy/platform (Caddy/sertifikat otomatis); satu deploy per produk P1/P2/P3 dengan satu file `config/product.json` per lingkungan (tidak ada multi-organisasi dalam satu instalasi). | 2.1, 2.4, 9.1, NFR-11 |
| CI/CD | GitHub Actions pada push/PR ke `main`: `npm ci` → `vitest run --coverage` (gate ≥ 70% logika inti & seluruh FR Must teruji) → `docker build` → deploy staging (P2) → smoke test (`GET /api/config`, login, catat transaksi) → deploy produksi per produk. Secret `DATABASE_URL` dan `DEPLOY_TOKEN` disimpan di GitHub Secrets. **Rollback:** redeploy tag image sebelumnya; file konfigurasi produk tidak ikut berubah. | NFR-10, NFR-11 |
| Cadangan | `pg_dump` harian pukul 02.00 WIB, dikompresi `.gz`, retensi **30 hari** di object storage terpisah; uji restore bulanan ke staging; **RPO ≤ 24 jam, RTO ≤ 2 jam**. | NFR-05 |
| Pemantauan | Log JSON terstruktur ke stdout (tanpa kata sandi/token/sesi); health check `GET /api/config` setiap 60 detik; alert bila respons 5xx atau downtime > 2 menit dikirim ke email tim. | NFR-05, NFR-11 |

---

## 10. Panduan Pengguna & Pengembang

### 10.1 Panduan pengguna (langkah bernomor, Bahasa Indonesia)
Panduan disajikan sebagai **langkah bernomor + tabel elemen form per peran**, tanpa bergantung pada tangkapan layar implementasi.

| Peran | Alur utama |
|---|---|
| Bendahara | 1. Login dengan email & kata sandi → 2. Buka **Data Anggota**, isi NIM unik, nama, jabatan, status aktif; nonaktifkan anggota yang sudah bertransaksi (jangan hapus permanen) → 3. Buka **Pemasukan**, isi tanggal, jumlah rupiah bulat > 0, sumber, keterangan; wajib pilih anggota bila sumber `IURAN` → 4. Buka **Pengeluaran**, isi tanggal, jumlah > 0, keperluan, wajib pilih anggota penanggung jawab; sistem menolak bila saldo/anggaran tidak cukup → 5. Ubah atau hapus transaksi dengan konfirmasi (penghapusan pemasukan ditolak bila saldo jadi negatif) → 6. Buka **Laporan Kas**, pilih bulan, lihat rekap & rincian per sumber, unduh CSV/PDF bila tersedia → 7. Buka **Pengaturan akun** untuk ganti kata sandi sendiri atau mengatur ulang kata sandi Ketua/Anggota → 8. Logout. |
| Ketua | 1. Login → 2. Lihat Data Anggota, Pemasukan, Pengeluaran, Laporan Kas, Dashboard/Anggaran Bulanan bila aktif (read-only) → 3. Unduh format ekspor yang tersedia → 4. Ganti kata sandi sendiri di Pengaturan akun → 5. Logout. |
| Anggota | Sama dengan Ketua, tanpa hak tulis dan tanpa pengaturan ulang kata sandi orang lain. |

**Batasan yang diinformasikan kepada pengguna:** tidak ada integrasi bank/payment gateway, portal login per anggota, unggah bukti transaksi, tagihan iuran, pengelolaan kegiatan danus, akuntansi jurnal/buku besar, pajak, penggajian, ataupun pengelolaan banyak organisasi dalam satu instalasi (SRS 1.2).

### 10.2 Panduan pengembang
- **Struktur modul (SRS 9.2):** modul inti + `modules/monthly-budget`, `modules/dashboard`, `modules/export` yang mendaftarkan `FeatureModule` hanya bila dipilih konfigurasi.
- **Menambah produk baru:** salin `config/product.json` → isi `product` & `organization` → pilih fitur valid terhadap grup OR, C1, C2 → jalankan validator (pastikan startup sukses) → deploy dengan satu konfigurasi per lingkungan.
- **Menambah fitur opsional baru:** perbarui model fitur & batasan di §5 → definisikan FR baru & ID di §3.1 → buat modul terpisah → daftarkan route/layar bersyarat → lengkapi §6, §7, §8, §11.
- **Konvensi kode:** TypeScript `strict`, ESLint + Prettier; *conventional commits* (`feat:`, `fix:`, `docs:`, `test:`, `chore:`); branch `main` + `feature/<id-fr>`; pull request wajib CI hijau & satu review sebelum merge.
- **Checklist review PR:** sesuai FR/NFR yang dituju; `401` belum login, `403` peran read-only, `404` fitur nonaktif; uang `Int` & perhitungan di server; uji otomatis ditambahkan; DoD §3.3 terpenuhi.

---

## 11. Manajemen Iterasi & Keterlacakan

### 11.1 Rencana 8 iterasi @ 2 minggu (SRS 9.3)
| Iterasi | Fokus | Rilis / outcomes dokumentasi |
|---|---|---|
| 1 | Repositori, CI/CD, skema inti, pemuat & validator konfigurasi | §3, §4, §5, §6 (skema), §9 (pipeline) |
| 2 | Login, peran, data anggota (FR-USR-01–04, FR-AGT-01–03) | §7 (auth & anggota), §8 (uji awal) |
| 3 | Pemasukan, pengeluaran, aturan saldo, laporan dasar | **Rilis P1 Kas HMTI**; §6 AB-1–3, §7 transaksi |
| 4 | Laporan kas lengkap & kartu ringkasan (FR-LAP-01–04, FR-DSH-01) | §7 laporan, §8 skenario |
| 5 | Grafik & anggaran bulanan (FR-DSH-02–03, FR-ANG-01–03) | **Rilis P2 Kas HMIF**; AB-4 |
| 6 | Ekspor CSV & LPJ PDF (FR-EKS-01–03) | **Rilis P3 Kas BEM**; §7 ekspor |
| 7 | Pengerasan otorisasi, aksesibilitas, kegunaan | §4.6, §7.1, §8 uji kegunaan, keamanan & beban |
| 8 | Pengujian lini produk P1–P3, perbaikan, demo akhir | §8 lengkap, §10, §11 matriks final |

### 11.2 Matriks keterlacakan (SRS 8)
| Fitur / area | Jenis | Kebutuhan | Kelas domain | Endpoint | Bab dokumen ini | Uji |
|---|---|---|---|---|---|---|
| Inti (Pengguna, Konfigurasi) | Wajib | FR-USR-01–04, FR-CFG-01–03 | `Organisasi`, `Akun`, `Sesi` | `/api/auth/*`, `/api/config`, `/api/organization` | §4.6, §5.4, §7.2 | `TC-USR-01..04`, `TC-CFG-01-01`, `TC-CFG-02`, `TC-CFG-03` |
| Data Anggota | Wajib | FR-AGT-01–03 | `Anggota` | `/api/members` | §6.1, §7.1–7.2 | `TC-AGT-01..03` |
| Pemasukan | Wajib | FR-MSK-01–04 | `Pemasukan` | `/api/incomes` | §6.1, §6.3, §7.2 | `TC-MSK-01..04` |
| Pengeluaran | Wajib | FR-KLR-01–04 | `Pengeluaran` | `/api/expenses` | §6.1, §6.3, §7.2 | `TC-KLR-01`, `TC-KLR-02-01`, `TC-KLR-03`, `TC-KLR-04` |
| Anggaran Bulanan | Opsional | FR-ANG-01–03 | batas pada konfigurasi; memakai `Pengeluaran` | `/api/budgets/monthly` | §5.4, §6.3 (AB-4) | `TC-ANG-01`, `TC-ANG-02-01`, `TC-ANG-03` |
| Laporan Kas | Wajib | FR-LAP-01–04 | `LaporanKas` (`<<derived>>`) | `/api/reports/monthly` | §6.1, §6.3 (AB-2, AB-6) | `TC-LAP-01-01`, `TC-LAP-02..04` |
| Dashboard (induk OR) | Opsional | Terwujud lewat Kartu Ringkasan &/atau Grafik | memakai transaksi & `Anggota` | `/api/dashboard/*` | §5.1, §7.1–7.2 | `TC-DSH-01..03` |
| Kartu Ringkasan | OR | FR-DSH-01 | memakai transaksi & `Anggota` | `/api/dashboard/summary` | §7.1–7.2 | `TC-DSH-01` |
| Grafik | OR | FR-DSH-02, 03 | memakai transaksi | `/api/dashboard/cashflow` | §5.2 (C2), §7.1–7.2 | `TC-DSH-02`, `TC-DSH-03` |
| Ekspor (induk OR) | Opsional | Terwujud lewat CSV &/atau PDF | memakai `LaporanKas` | `/api/reports/monthly.csv`, `.pdf` | §5.1, §7.1–7.2 | `TC-EKS-01..03` |
| CSV | OR | FR-EKS-01 | memakai `LaporanKas` | `/api/reports/monthly.csv` | §7.2 | `TC-EKS-01` |
| PDF | OR | FR-EKS-02 | memakai `LaporanKas` | `/api/reports/monthly.pdf` | §5.2 (C1), §7.2 | `TC-EKS-02` |
| Seluruh produk | NFR-01–12 | 12 NFR | semua | semua | §4.7, §7.1, §8.1, §9 | §8.1 (k6, kegunaan, keamanan, aksesibilitas) |

### 11.3 Log perubahan dokumen
| Tanggal | Bab | Perubahan | Rujukan SRS | Peninjau |
|---|---|---|---|---|
| 2026-12-26 | seluruh §1–§12 | Inisialisasi kerangka dan penetapan seluruh keputusan teknis | seluruh SRS | Dosen PO (review pada iterasi 1) |
| 2026-12-31 | §4.2, §5, §6.3, §7.2, §11.3 | Mencatat implementasi Fase 4–5: filter Laporan Kas & Kartu Ringkasan, Grafik arus kas (Recharts), modul Anggaran Bulanan + `BudgetPolicy` (disuntikkan lewat `FeatureModule.budgetPolicy`), rilis P2; validasi `typecheck`, `lint`, uji backend/SPA, cakupan, build, dan konfigurasi P1–P3 lulus | FR-LAP-01–04, FR-DSH-01–03, FR-ANG-01–03, NFR-09 | — |

---

## 12. Lampiran Templat

### 12.1 Templat ADR
```markdown
# ADR-00X: <Judul keputusan>
- Status: Proposed | Accepted | Superseded
- Tanggal: YYYY-MM-DD
- Konteks: <masalah dan batasan SRS yang melatarbelakangi>
- Keputusan: <apa yang dipilih>
- Alternatif: <pilihan lain yang dipertimbangkan>
- Konsekuensi: <dampak positif & negatif, rujukan FR/NFR>
```

### 12.2 Templat skenario Gherkin
```gherkin
# language: id
Fitur: <Nama singkat> (FR-XXX-YY)
  Skenario: <Kondisi yang diuji>
    Dengan <prasyarat data/konfigurasi>
    Ketika <aksi pengguna atau sistem>
    Maka <hasil yang diharapkan>
    Dan <kondisi lanjutan, mis. saldo tetap>
```

### 12.3 Templat konfigurasi produk
```json
{
  "product": "<Nama produk>",
  "organization": { "name": "<Nama Ormawa>", "code": "<Kode>", "openingBalance": 0 },
  "features": {
    "monthlyBudget": false,
    "dashboard": [],
    "export": []
  },
  "monthlyBudget": { "limit": 0 }
}
```
> Aturan pengisian: fitur wajib selalu aktif; `dashboard` minimal satu dari `SUMMARY_CARDS`/`CHARTS` bila dipilih; `export` minimal satu dari `CSV`/`PDF` bila dipilih; `PDF ⇒ SUMMARY_CARDS` (C1); `monthlyBudget ⇒ CHARTS` (C2); `monthlyBudget.limit > 0` bila aktif; `openingBalance ≥ 0`.
