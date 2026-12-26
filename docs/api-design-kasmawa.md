# Desain API KasMawa (API Design Document)

| Identitas | Isi |
|---|---|
| Produk / lini produk | KasMawa — Lini Produk Pengelolaan Kas Organisasi Mahasiswa (BEM, HMJ, UKM) |
| Jenis dokumen | Spesifikasi desain REST API (perpanjangan rinci dari §7.2 `docs/arsitektur-dokumen-kasmawa.md`) |
| Sumber kebenaran | `docs/srs-kas-organisasi-mahasiswa.pdf` (khususnya 1.2, 2.2–2.4, 3, 5, 6, 7.2, 8) dan `docs/arsitektur-dokumen-kasmawa.md` (§3, §4.6, §5, §6, §7, §9) |
| Pembaca | Pengembang backend & frontend, penguji API, dosen sebagai *product owner* |
| Versi API | `1.0.0` |
| Status | Draft lengkap — siap tinjauan dosen PO (2026-12-26) |

---

## 1. Pendahuluan

### 1.1 Tujuan
Menetapkan kontrak lengkap REST API KasMawa: konvensi transport dan autentikasi, aturan otorisasi per peran, mekanisme *feature gating* sesuai model variabilitas SPL, tipe data, skema request/response, kode error, alur atomik transaksi, spesifikasi OpenAPI 3.0.3, serta pemetaan ke kebutuhan SRS dan pengujian. Dokumen ini menjadi acuan tunggal bagi implementasi backend, integrasi frontend, dan uji API.

### 1.2 Keterkaitan dokumen
| Dokumen | Peran terhadap API |
|---|---|
| `docs/srs-kas-organisasi-mahasiswa.pdf` | Sumber kebenaran kebutuhan: 31 FR, 12 NFR, 6 kelas domain, 11 fitur, C1–C2, daftar endpoint 7.2 |
| `docs/arsitektur-dokumen-kasmawa.md` | Keputusan teknis yang mengikat: cookie sesi 12 jam, `argon2id`, middleware `requireAuth → requireRole → requireFeature`, `Int` rupiah, `FOR UPDATE`, `LaporanKas` turunan, kode error final, 20 operasi |

### 1.3 Ruang lingkup & batasan
- **Termasuk:** seluruh 20 operasi pada 17 path di bawah `/api`, autentikasi/otorisasi, variabilitas endpoint, ekspor CSV/PDF, error, validasi, dan contoh payload.
- **Tidak termasuk:** implementasi kode, spesifikasi layar (lihat §7.1 dokumen arsitektur), serta fitur di luar ruang lingkup SRS 1.2 (payment gateway, portal anggota per-orang, unggah bukti, tagihan iuran, danus, akuntansi jurnal/buku besar, multi-organisasi dalam satu instalasi).
- **Batasan operasi:** satu instalasi melayani satu Ormawa; ≤ 200 anggota dan ~500 transaksi/bulan (SRS 2.5); semua akses melalui HTTPS (NFR-06).

---

## 2. Konvensi API

### 2.1 Transport, format, dan tipe data
| Aspek | Konvensi |
|---|---|
| Base URL | `/api` (HTTPS; lokal `http://localhost:3000/api`) |
| Format | `application/json` untuk request & response; `text/csv` dan `application/pdf` untuk ekspor |
| Bahasa | Pesan error dan label dalam Bahasa Indonesia (SRS 2.4) |
| Uang | Bilangan bulat rupiah (`Int`, tanpa desimal, tanpa pemisah ribuan pada JSON), disimpan `BIGINT` di PostgreSQL (NFR-08) |
| Tanggal | `YYYY-MM-DD` (ISO 8601 date) |
| Bulan | `YYYY-MM` (parameter `month`) |
| ID | Bilangan bulat positif (`integer`, `bigint` di DB); `nomorPemasukan` = `MSK-0001`, `nomorPengeluaran` = `KLR-0001` |
| Header | `Content-Type: application/json` pada request ber-body; cookie `kasmawa_session` pada semua operasi kecuali login |

### 2.2 Autentikasi & sesi
- **Login:** `POST /api/auth/login` memverifikasi email + kata sandi dengan `argon2id` (19 MiB, iterasi 2, paralelisme 1), membuat baris `Sesi` ber-token acak 32 byte (hex 64 karakter) dengan `expiresAt = now + 12 jam`, lalu mengirim cookie:

```http
Set-Cookie: kasmawa_session=<64-hex>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=43200
```

- **Sesi:** semua endpoint selain `POST /api/auth/login` mewajibkan cookie sesi yang masih berlaku; middleware `requireAuth` menjawab `401 UNAUTHENTICATED` bila cookie tidak ada, tidak dikenal, atau kedaluwarsa (NFR-06, NFR-07).
- **Logout:** `POST /api/auth/logout` menghapus baris `Sesi` dan mengirim cookie dengan `Max-Age=0`.
- **Ganti/reset kata sandi:** `PATCH /api/auth/password` menghapus seluruh sesi akun yang bersangkutan (FR-USR-03, FR-USR-04).
- **CSRF:** `SameSite=Lax` + pengecekan header `Origin` terhadap origin aplikasi pada `POST`, `PATCH`, `DELETE`; pelanggaran dijawab `403 FORBIDDEN`.

### 2.3 Otorisasi per peran
Peran mengikuti `Peran = {BENDAHARA, KETUA, ANGGOTA}` (SRS 3.2). Bendahara memiliki hak tulis; Ketua dan Anggota **read-only** (SRS 2.2, NFR-07).

| Operasi | Publik | Bendahara | Ketua | Anggota |
|---|---|---|---|---|
| `POST /api/auth/login` | ✓ | ✓ | ✓ | ✓ |
| `POST /api/auth/logout`, `PATCH /api/auth/password` (ganti sendiri) | — | ✓ | ✓ | ✓ |
| `PATCH /api/auth/password` dengan `targetAkunId` (reset orang lain) | — | ✓ (Ketua/Anggota) | — | — |
| `GET /api/config`, `GET /api/organization` | — | ✓ | ✓ | ✓ |
| `GET /api/members`, `/api/incomes`, `/api/expenses`, `/api/reports/*`, `/api/dashboard/*`, `/api/budgets/monthly` | — | ✓ | ✓ | ✓ |
| `POST /api/members`, `PATCH /api/members/{id}` | — | ✓ | — | — |
| `POST /api/incomes`, `PATCH/DELETE /api/incomes/{id}` | — | ✓ | — | — |
| `POST /api/expenses`, `PATCH/DELETE /api/expenses/{id}` | — | ✓ | — | — |

Urutan middleware: `requireAuth` (`401`) → `requireRole` (`403`) → `requireFeature` (`404`). Dengan demikian, peran read-only yang mengakses endpoint fitur nonaktif tetap menerima `403` lebih dulu bila method-nya tulis; untuk method baca pada fitur nonaktif, responsnya `404`.

### 2.4 Variabilitas & *feature gating* (FR-CFG-02, FR-EKS-03)
Endpoint hanya terdaftar bila fitur pemiliknya aktif pada `config/product.json` (SRS 5, 9.2). Endpoint yang tidak terdaftar menjawab **`404 NOT_FOUND`**, dan tombol/formatnya tidak tampil di frontend.

| Grup endpoint | Fitur pemilik | P1 Kas HMTI | P2 Kas HMIF | P3 Kas BEM |
|---|---|---|---|---|
| `/api/auth/*`, `/api/config`, `/api/organization` | Inti | ✓ | ✓ | ✓ |
| `/api/members` | `Data Anggota` (wajib) | ✓ | ✓ | ✓ |
| `/api/incomes` | `Pemasukan` (wajib) | ✓ | ✓ | ✓ |
| `/api/expenses` | `Pengeluaran` (wajib) | ✓ | ✓ | ✓ |
| `/api/reports/monthly` | `Laporan Kas` (wajib) | ✓ | ✓ | ✓ |
| `/api/dashboard/summary` | `Kartu Ringkasan` | — | ✓ | ✓ |
| `/api/dashboard/cashflow` | `Grafik` | — | ✓ | — |
| `/api/budgets/monthly` | `Anggaran Bulanan` | — | ✓ | — |
| `/api/reports/monthly.csv` | `CSV` | — | ✓ | — |
| `/api/reports/monthly.pdf` | `PDF` | — | — | ✓ |

Batasan lintas-pohon yang berlaku pada konfigurasi (divalidasi saat startup, FR-CFG-01):
- **C1:** `PDF ⇒ Kartu Ringkasan` — bila `/api/reports/monthly.pdf` aktif, `/api/dashboard/summary` pasti aktif.
- **C2:** `Anggaran Bulanan ⇒ Grafik` — bila `/api/budgets/monthly` aktif, `/api/dashboard/cashflow` pasti aktif.

### 2.5 Konvensi respons sukses
| Method | Status | Body |
|---|---|---|
| `GET` | `200 OK` | Objek JSON atau `{ data, meta }` untuk daftar berpaginasi |
| `POST` (pembuatan) | `201 Created` | Objek resource yang dibuat (transaksi menyertakan `saldoKas`) |
| `PATCH` | `200 OK` | Objek resource yang diperbarui |
| `DELETE`, `POST /auth/logout`, `PATCH /auth/password` | `204 No Content` | Tanpa body |

**Paginasi daftar** (`GET /api/members`, `/api/incomes`, `/api/expenses`):
```json
{
  "data": [],
  "meta": { "page": 1, "pageSize": 50, "total": 0 }
}
```
`page` default `1`, `pageSize` default `50` dan maksimum `200` (nilai lebih besar dipotong ke `200`); filter yang didukung dicantumkan per endpoint. `GET /api/reports/monthly` dan ekspor **tidak dipaginasi** (seluruh transaksi bulan terpilih, batas kerja ~500 transaksi).

### 2.6 Model error
Semua error memakai satu bentuk (SRS 7.2, §6.4 dokumen arsitektur):
```json
{ "error": "INSUFFICIENT_BALANCE", "message": "Saldo kas tidak cukup" }
```

| Kode | HTTP | Penyebab | Pesan contoh |
|---|---|---|---|
| `INSUFFICIENT_BALANCE` | 400 | Pengeluaran melebihi saldo; ubah/hapus pemasukan membuat saldo negatif (AB-3, AB-5) | `Saldo kas tidak cukup` |
| `BUDGET_EXCEEDED` | 400 | Total pengeluaran bulan melebihi `monthlyBudget.limit` saat `Anggaran Bulanan` aktif (AB-4) | `Anggaran bulanan tidak cukup, sisa anggaran Rp50.000` |
| `VALIDATION_ERROR` | 400 | Input gagal validasi Zod / aturan domain | `Jumlah harus lebih besar dari 0` |
| `UNAUTHENTICATED` | 401 | Tanpa sesi, sesi kedaluwarsa, atau kredensial login salah | `Silakan login terlebih dahulu` |
| `FORBIDDEN` | 403 | Peran read-only menulis; Bendahara mereset akun Bendahara; `Origin` tidak cocok | `Peran ini hanya memiliki akses baca` |
| `NOT_FOUND` | 404 | Resource tidak ditemukan atau fitur/format ekspor tidak aktif | `Fitur tidak tersedia pada produk ini` |
| `CONFLICT` | 409 | NIM/email sudah terdaftar; konflik pembaruan data | `NIM sudah terdaftar` |
| `INTERNAL_ERROR` | 500 | Error tak terduga (middleware terakhir; log terstruktur, detail tidak dibocorkan) | `Terjadi kesalahan pada server` |

> **Validasi konfigurasi (`INVALID_CONFIGURATION`)** bukan error HTTP: terjadi sebelum server membuka port, menghasilkan log `FATAL: <pesan batasan>` + `exit code 1` (FR-CFG-01, §5.4 dokumen arsitektur).

### 2.7 Aturan bisnis yang ditegakkan API
| ID | Aturan | Ditegakkan pada |
|---|---|---|
| AB-1 | `Saldo kas = saldoAwal + Σ pemasukan − Σ pengeluaran` | Semua tulis transaksi, `GET /api/organization`, `GET /api/dashboard/summary`, laporan & ekspor |
| AB-2 | Laporan dihitung otomatis; layar per transaksi, unduhan rekap per bulan | `GET /api/reports/monthly*`, CSV, PDF |
| AB-3 | Pengeluaran ditolak bila melebihi saldo kas | `POST/PATCH /api/expenses` → `400 INSUFFICIENT_BALANCE` |
| AB-4 | Pengeluaran bulan ditolak bila melebihi `monthlyBudget.limit` bila aktif | `POST/PATCH /api/expenses` → `400 BUDGET_EXCEEDED` + sisa anggaran |
| AB-5 | Ubah/hapus pemasukan ditolak bila saldo jadi negatif | `PATCH/DELETE /api/incomes/{id}` → `400 INSUFFICIENT_BALANCE` |
| AB-6 | Saldo awal bulan = saldo akhir bulan lalu, atau `saldoAwal` untuk bulan pertama | `GET /api/reports/monthly*`, CSV, PDF |
| AB-7 | Uang `Int` rupiah, `jumlah > 0`, `NIM` unik, hitung di server | Seluruh validasi request & layanan domain |

**Penulisan atomik (NFR-05):** setiap `POST`/`PATCH`/`DELETE` transaksi berjalan dalam transaksi DB dengan `SELECT id FROM "Organisasi" WHERE id=$1 FOR UPDATE` sebelum pengecekan saldo/anggaran; kegagalan apa pun melakukan `ROLLBACK` sehingga saldo dan laporan tidak berubah sebagian.

---

## 3. Model Data API

### 3.1 Enumerasi
| Enum | Nilai |
|---|---|
| `Peran` | `BENDAHARA`, `KETUA`, `ANGGOTA` |
| `SumberPemasukan` | `IURAN`, `SPONSOR`, `DANUS`, `LAINNYA` |
| `JenisTransaksi` | `PEMASUKAN`, `PENGELUARAN` |
| `FiturDashboard` | `SUMMARY_CARDS`, `CHARTS` |
| `FiturEkspor` | `CSV`, `PDF` |

### 3.2 Objek respons utama
| Objek | Field | Keterangan |
|---|---|---|
| `Config` | `product`, `organization { name, code }`, `features { monthlyBudget, dashboard[], export[] }`, `menus[]`, `monthlyBudgetLimit?` | Sumber menu frontend & indikator fitur aktif |
| `Organization` | `nama`, `kode`, `saldoAwal`, `saldoKas` | `saldoKas` = saldo berjalan saat ini (AB-1) |
| `Akun` | `id`, `email`, `peran` | Tidak pernah mengembalikan `passwordHash` |
| `Member` | `id`, `nim`, `namaAnggota`, `jabatan`, `aktif` | Anggota nonaktif tetap ada untuk riwayat transaksi |
| `Income` | `id`, `nomorPemasukan`, `tanggalPemasukan`, `jumlahPemasukan`, `sumber`, `keterangan`, `anggotaId`, `anggota?`, `saldoBerjalan?` | `anggota` berupa ringkasan `{ id, nim, namaAnggota }` |
| `Expense` | `id`, `nomorPengeluaran`, `tanggalPengeluaran`, `jumlahPengeluaran`, `keperluan`, `anggotaId`, `anggota?`, `saldoBerjalan?` | `anggotaId` wajib (penanggung jawab) |
| `LaporanKas` | `bulan`, `saldoAwal`, `totalPemasukan`, `totalPengeluaran`, `saldoAkhir`, `rincianPemasukanPerSumber`, `transaksi[]` | Data turunan (`<<derived>>`), tidak dipersistensi |
| `DashboardSummary` | `saldoKas`, `pemasukanBulanIni`, `pengeluaranBulanIni`, `jumlahAnggotaAktif` | FR-DSH-01 |
| `CashflowResponse` | `months`, `series[] { bulan, pemasukan, pengeluaran }`, `anggaran? { batas, terpakai, sisa }` | `anggaran` hadir bila `Anggaran Bulanan` + `Grafik` aktif (FR-DSH-03) |
| `BudgetMonthly` | `bulan`, `batas`, `terpakai`, `sisa` | FR-ANG-01 |

---

## 4. Spesifikasi Endpoint

### 4.1 Autentikasi, konfigurasi & organisasi (Inti)

#### `POST /api/auth/login`
- **Fitur:** Inti · **Peran:** Publik · **FR:** FR-USR-01, NFR-06
- **Request body:** `{ "email": "string (email)", "password": "string" }`
- **Sukses `200`:** `Set-Cookie: kasmawa_session=...` + body:
```json
{ "akunId": 1, "email": "bendahara@kasmawa.test", "peran": "BENDAHARA", "produk": "Kas HMIF" }
```
- **Error:** `400 VALIDATION_ERROR` (field kosong/format email salah), `401 UNAUTHENTICATED` (email atau kata sandi salah — pesan generik agar tidak membocorkan akun yang terdaftar).

#### `POST /api/auth/logout`
- **Fitur:** Inti · **Peran:** Semua peran · **FR:** FR-USR-01
- **Request:** cookie sesi; tanpa body.
- **Sukses `204`:** baris `Sesi` dihapus, cookie dikirim ulang dengan `Max-Age=0`.
- **Error:** `401 UNAUTHENTICATED`.

#### `PATCH /api/auth/password`
- **Fitur:** Inti · **Peran:** Semua peran (ganti sendiri); Bendahara (reset Ketua/Anggota) · **FR:** FR-USR-03, FR-USR-04
- **Request body:**
```json
{
  "oldPassword": "rahasiaLama",
  "newPassword": "rahasiaBaru123",
  "targetAkunId": 3
}
```
`targetAkunId` hanya boleh diisi Bendahara dan hanya boleh merujuk akun berperan `KETUA` atau `ANGGOTA`; bila diisi, `oldPassword` adalah kata sandi Bendahara yang sedang login.
- **Sukses `204`:** hash `argon2id` diperbarui; seluruh `Sesi` akun target dihapus.
- **Error:** `400 VALIDATION_ERROR` (`newPassword` < 8 karakter / salah kata sandi lama), `403 FORBIDDEN` (bukan Bendahara tapi mengisi `targetAkunId`, atau Bendahara mereset sesama Bendahara), `404 NOT_FOUND` (`targetAkunId` tidak ada), `401 UNAUTHENTICATED`.

#### `GET /api/config`
- **Fitur:** Inti · **Peran:** Semua peran · **FR:** FR-CFG-02, FR-EKS-03; dipakai juga sebagai *health check* (§9 arsitektur)
- **Sukses `200`:**
```json
{
  "product": "Kas HMIF",
  "organization": { "name": "HMIF", "code": "HMIF" },
  "features": {
    "monthlyBudget": true,
    "dashboard": ["SUMMARY_CARDS", "CHARTS"],
    "export": ["CSV"]
  },
  "menus": ["DASHBOARD", "DATA_ANGGOTA", "PEMASUKAN", "PENGELUARAN", "LAPORAN_KAS", "ANGGARAN_BULANAN", "PENGATURAN_AKUN"],
  "monthlyBudgetLimit": 1000000
}
```
`menus` dan `features` selalu konsisten dengan file konfigurasi produk aktif; frontend tidak menampilkan layar yang tidak ada di `menus`.

#### `GET /api/organization`
- **Fitur:** Inti · **Peran:** Semua peran · **FR:** AB-1, NFR-08
- **Sukses `200`:**
```json
{ "nama": "HMIF", "kode": "HMIF", "saldoAwal": 500000, "saldoKas": 1250000 }
```

### 4.2 Data Anggota (`Data Anggota` — wajib)

#### `GET /api/members`
- **Peran:** Baca semua peran · **FR:** FR-AGT-03
- **Query:** `q` (cari NIM atau nama, `ILIKE`), `aktif` (`true`/`false`), `page` (1), `pageSize` (50, maks 200).
- **Sukses `200`:** `Paged<Member>`.
- **Error:** `401`, `404` (jika fitur tidak aktif — tidak terjadi pada produk valid).

#### `POST /api/members`
- **Peran:** Bendahara · **FR:** FR-AGT-01
- **Body:** `{ "nim": "10223001", "namaAnggota": "Budi Santoso", "jabatan": "Anggota", "aktif": true }` (`aktif` default `true`).
- **Validasi:** `nim` unik & non-kosong; `namaAnggota`, `jabatan` wajib.
- **Sukses `201`:** objek `Member` dengan `id`.
- **Error:** `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `409 CONFLICT` (NIM duplikat).

#### `PATCH /api/members/{id}`
- **Peran:** Bendahara · **FR:** FR-AGT-01, FR-AGT-03
- **Path:** `id` integer · **Body:** field `Member` yang akan diubah (termasuk `aktif` untuk mengaktifkan/menonaktifkan).
- **Aturan:** anggota yang sudah bertransaksi **tidak dihapus permanen**, hanya dinonaktifkan (`aktif = false`) agar riwayat transaksi tetap utuh; endpoint `DELETE /api/members/{id}` **tidak disediakan**.
- **Sukses `200`:** objek `Member` terbaru.
- **Error:** `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT` (NIM duplikat).

### 4.3 Pemasukan (`Pemasukan` — wajib)

#### `GET /api/incomes`
- **Peran:** Baca semua peran · **FR:** FR-MSK-02
- **Query:** `month=YYYY-MM`, `sumber`, `anggotaId`, `q` (cari `keterangan`), `page`, `pageSize`.
- **Sukses `200`:** `Paged<Income>` (setiap item dapat menyertakan ringkasan `anggota`).

#### `POST /api/incomes`
- **Peran:** Bendahara · **FR:** FR-MSK-01, AB-1, AB-7
- **Body:**
```json
{
  "tanggalPemasukan": "2026-12-20",
  "jumlahPemasukan": 250000,
  "sumber": "IURAN",
  "keterangan": "Iuran kas Desember",
  "anggotaId": 12
}
```
- **Validasi:** `jumlahPemasukan` bilangan bulat `> 0`; `sumber` ∈ `SumberPemasukan`; **`anggotaId` wajib bila `sumber = IURAN`**, opsional untuk sumber lain; `anggotaId` bila diisi harus merujuk anggota yang ada.
- **Sukses `201`:**
```json
{ "id": 54, "nomorPemasukan": "MSK-0054", "saldoKas": 1500000 }
```
- **Error:** `400 VALIDATION_ERROR`, `403 FORBIDDEN`, `404 NOT_FOUND` (anggota tidak ada).

#### `PATCH /api/incomes/{id}`
- **Peran:** Bendahara · **FR:** FR-MSK-03, AB-5
- **Body:** field `IncomeInput` yang diubah; validasi sama dengan `POST`.
- **Aturan:** dihitung ulang saldo tanpa nilai lama; ditolak bila saldo menjadi negatif; nomor & riwayat laporan ikut terhitung ulang otomatis.
- **Sukses `200`:** objek `Income` terbaru + `saldoKas`.
- **Error:** `400 VALIDATION_ERROR` / `INSUFFICIENT_BALANCE`, `403 FORBIDDEN`, `404 NOT_FOUND`.

#### `DELETE /api/incomes/{id}`
- **Peran:** Bendahara · **FR:** FR-MSK-04, AB-5
- **Aturan:** konfirmasi dilakukan di UI (`ConfirmDialog`); server menolak bila penghapusan membuat saldo negatif; seluruh perubahan dalam satu transaksi atomik.
- **Sukses `204`** · **Error:** `400 INSUFFICIENT_BALANCE`, `403 FORBIDDEN`, `404 NOT_FOUND`.

### 4.4 Pengeluaran (`Pengeluaran` — wajib)

#### `GET /api/expenses`
- **Peran:** Baca semua peran · **FR:** FR-KLR-03
- **Query:** `month=YYYY-MM`, `anggotaId`, `q` (cari `keperluan`), `page`, `pageSize`.
- **Sukses `200`:** `Paged<Expense>`.

#### `POST /api/expenses`
- **Peran:** Bendahara · **FR:** FR-KLR-01, FR-KLR-02, FR-ANG-02, AB-3, AB-4, AB-7
- **Body (contoh SRS 7.2):**
```json
{
  "tanggalPengeluaran": "2026-12-20",
  "jumlahPengeluaran": 150000,
  "keperluan": "Konsumsi rapat pengurus",
  "anggotaId": 12
}
```
- **Validasi & aturan (dalam transaksi `FOR UPDATE`):**
  1. `jumlahPengeluaran` bilangan bulat `> 0`; `keperluan` wajib; `anggotaId` **wajib** (penanggung jawab, FR-KLR-01). Pengeluaran dicatat langsung oleh Bendahara tanpa `statusPersetujuan` (SRS 3.4).
  2. Tolak bila `jumlahPengeluaran > saldoKas` → `400 INSUFFICIENT_BALANCE` (`"Saldo kas tidak cukup"`).
  3. Bila `Anggaran Bulanan` aktif, tolak bila `terpakaiBulanIni + jumlahPengeluaran > monthlyBudget.limit` → `400 BUDGET_EXCEEDED` dengan pesan memuat sisa anggaran.
  4. Simpan dengan `nomorPengeluaran` dari sequence `KLR-0001`, `COMMIT`.
- **Sukses `201 Created`:**
```json
{ "id": 87, "nomorPengeluaran": "KLR-0087", "saldoKas": 1250000 }
```
- **Error:** `400 VALIDATION_ERROR` / `INSUFFICIENT_BALANCE` / `BUDGET_EXCEEDED`, `403 FORBIDDEN`, `404 NOT_FOUND` (anggota tidak ada).

#### `PATCH /api/expenses/{id}`
- **Peran:** Bendahara · **FR:** FR-KLR-04, AB-3, AB-4
- **Aturan:** validasi saldo & anggaran yang sama dengan `POST` (dengan mengecualikan nilai lama transaksi ini); hitung ulang saldo & laporan.
- **Sukses `200`:** objek `Expense` terbaru + `saldoKas` · **Error:** `400`, `403`, `404`.

#### `DELETE /api/expenses/{id}`
- **Peran:** Bendahara · **FR:** FR-KLR-04
- **Aturan:** konfirmasi di UI; saldo & laporan dihitung ulang dalam transaksi atomik.
- **Sukses `204`** · **Error:** `403 FORBIDDEN`, `404 NOT_FOUND`.

### 4.5 Laporan Kas & Ekspor

#### `GET /api/reports/monthly?month=YYYY-MM`
- **Fitur:** `Laporan Kas` (wajib) · **Peran:** Semua peran · **FR:** FR-LAP-01, FR-LAP-02, FR-LAP-03, FR-LAP-04, AB-2, AB-6
- **Query:** `month` wajib berformat `YYYY-MM`; tambahan filter `q`, `jenis`, `sumber`, `anggotaId` untuk mencari/menyaring transaksi di dalam bulan laporan (FR-LAP-04; filter tidak mengubah angka rekap).
- **Sukses `200`:**
```json
{
  "bulan": "2026-10",
  "saldoAwal": 200000,
  "totalPemasukan": 750000,
  "totalPengeluaran": 400000,
  "saldoAkhir": 550000,
  "rincianPemasukanPerSumber": {
    "IURAN": 500000, "SPONSOR": 150000, "DANUS": 80000, "LAINNYA": 20000
  },
  "transaksi": [
    { "tanggal": "2026-10-03", "jenis": "PEMASUKAN", "nomor": "MSK-0021", "keterangan": "Iuran kas Oktober", "sumber": "IURAN", "anggota": "Budi Santoso", "jumlah": 500000, "saldoBerjalan": 700000 },
    { "tanggal": "2026-10-11", "jenis": "PENGELUARAN", "nomor": "KLR-0040", "keterangan": "Konsumsi rapat", "sumber": null, "anggota": "Siti Rahma", "jumlah": 400000, "saldoBerjalan": 300000 }
  ]
}
```
`transaksi` diurutkan kronologis `ORDER BY tanggal, id`; `saldoAwal` diturunkan dari saldo akhir bulan sebelumnya, atau `organisasi.saldoAwal` untuk bulan pertama (AB-6). Contoh di atas mengikuti skenario FR-LAP-01 (SRS 5.10) bila `saldoAwal = 200000`, pemasukan `750000`, pengeluaran `400000` ⇒ `saldoAkhir = 550000`.
- **Error:** `400 VALIDATION_ERROR` (format bulan), `401`, `404`.

#### `GET /api/reports/monthly.csv?month=YYYY-MM`
- **Fitur:** `CSV` · **Peran:** Semua peran · **FR:** FR-EKS-01, FR-EKS-03, NFR-02 (< 3 s untuk 500 transaksi)
- **Respons `200`:** `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="Laporan-Kas-HMIF-2026-10.csv"`, UTF-8 BOM, delimiter `;`, satu baris per transaksi kronologis:
```csv
Tanggal;Jenis;Sumber/Keperluan;Anggota;Jumlah;Saldo Berjalan
2026-10-03;PEMASUKAN;Iuran kas Oktober;Budi Santoso;500000;700000
2026-10-11;PENGELUARAN;Konsumsi rapat;Siti Rahma;400000;300000
```
Kolom `Sumber/Keperluan` berisi `keterangan` untuk pemasukan (dengan sumber tercatat pada `Jenis`/keterangan sesuai SRS 7.2 "sumber atau keperluan") atau `keperluan` untuk pengeluaran; `Anggota` kosong bila pemasukan bukan `IURAN` dan tidak memiliki anggota.
- **Error:** `400 VALIDATION_ERROR`, `401`, **`404 NOT_FOUND` bila `CSV` tidak dipilih** (P1, P3).

#### `GET /api/reports/monthly.pdf?month=YYYY-MM`
- **Fitur:** `PDF` · **Peran:** Semua peran · **FR:** FR-EKS-02, FR-EKS-03, C1; NFR-02 (< 5 s untuk 500 transaksi)
- **Respons `200`:** `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="LPJ-HMIF-2026-10.pdf"`, dibangkitkan di server dengan PDFKit dari data `LaporanKas` (streaming ke respons).
- **Isi wajib LPJ:** nama organisasi, periode (`YYYY-MM`), saldo awal, total pemasukan, total pengeluaran, saldo akhir, tabel transaksi kronologis + saldo berjalan, tanggal dibuat, dan ruang tanda tangan **Bendahara** serta **Ketua**.
- **Error:** `400 VALIDATION_ERROR`, `401`, **`404 NOT_FOUND` bila `PDF` tidak dipilih** (P1, P2).

### 4.6 Dashboard

#### `GET /api/dashboard/summary`
- **Fitur:** `Kartu Ringkasan` · **Peran:** Semua peran · **FR:** FR-DSH-01, C1
- **Sukses `200`:**
```json
{ "saldoKas": 1250000, "pemasukanBulanIni": 750000, "pengeluaranBulanIni": 400000, "jumlahAnggotaAktif": 42 }
```
- **Error:** `401`, `404 NOT_FOUND` bila `Kartu Ringkasan` tidak dipilih (P1).

#### `GET /api/dashboard/cashflow?months=6`
- **Fitur:** `Grafik` · **Peran:** Semua peran · **FR:** FR-DSH-02, FR-DSH-03, C2
- **Query:** `months` default `6` (rentang 1–12; nilai di luar rentang → `400 VALIDATION_ERROR`).
- **Sukses `200`:**
```json
{
  "months": 6,
  "series": [
    { "bulan": "2026-05", "pemasukan": 600000, "pengeluaran": 350000 },
    { "bulan": "2026-06", "pemasukan": 700000, "pengeluaran": 420000 }
  ],
  "anggaran": { "batas": 1000000, "terpakai": 450000, "sisa": 550000 }
}
```
Field `anggaran` **hanya hadir bila `Anggaran Bulanan` dan `Grafik` sama-sama aktif** (FR-DSH-03, C2); pada P3 tidak ada.
- **Error:** `400 VALIDATION_ERROR`, `401`, `404 NOT_FOUND` bila `Grafik` tidak dipilih (P1, P3).

### 4.7 Anggaran Bulanan

#### `GET /api/budgets/monthly?month=YYYY-MM`
- **Fitur:** `Anggaran Bulanan` · **Peran:** Semua peran · **FR:** FR-ANG-01, FR-ANG-03, C2
- **Query:** `month` wajib `YYYY-MM` (bila diisi bulan berjalan oleh UI saat membuka layar).
- **Sukses `200`:**
```json
{ "bulan": "2026-12", "batas": 1000000, "terpakai": 450000, "sisa": 550000 }
```
Batas berasal dari `monthlyBudget.limit` pada konfigurasi produk (tidak ada endpoint tulis untuk mengubah batas).
- **Error:** `400 VALIDATION_ERROR`, `401`, `404 NOT_FOUND` bila `Anggaran Bulanan` tidak dipilih (P1, P3).

---

## 5. Ringkasan 20 Operasi

| # | Metode & path | Fitur | Peran tulis | Rujukan FR |
|---|---|---|---|---|
| 1 | `POST /api/auth/login` | Inti | Publik | FR-USR-01 |
| 2 | `POST /api/auth/logout` | Inti | Semua | FR-USR-01 |
| 3 | `PATCH /api/auth/password` | Inti | Semua; reset: Bendahara | FR-USR-03, 04 |
| 4 | `GET /api/config` | Inti | — | FR-CFG-02, FR-EKS-03 |
| 5 | `GET /api/organization` | Inti | — | AB-1 |
| 6 | `GET /api/members` | Data Anggota | — | FR-AGT-03 |
| 7 | `POST /api/members` | Data Anggota | Bendahara | FR-AGT-01 |
| 8 | `PATCH /api/members/{id}` | Data Anggota | Bendahara | FR-AGT-01, 03 |
| 9 | `GET /api/incomes` | Pemasukan | — | FR-MSK-02 |
| 10 | `POST /api/incomes` | Pemasukan | Bendahara | FR-MSK-01 |
| 11 | `PATCH /api/incomes/{id}` | Pemasukan | Bendahara | FR-MSK-03 |
| 12 | `DELETE /api/incomes/{id}` | Pemasukan | Bendahara | FR-MSK-04 |
| 13 | `GET /api/expenses` | Pengeluaran | — | FR-KLR-03 |
| 14 | `POST /api/expenses` | Pengeluaran | Bendahara | FR-KLR-01, 02; FR-ANG-02 |
| 15 | `PATCH /api/expenses/{id}` | Pengeluaran | Bendahara | FR-KLR-04; FR-ANG-02 |
| 16 | `DELETE /api/expenses/{id}` | Pengeluaran | Bendahara | FR-KLR-04 |
| 17 | `GET /api/reports/monthly` | Laporan Kas | — | FR-LAP-01–04 |
| 18 | `GET /api/dashboard/summary` | Kartu Ringkasan | — | FR-DSH-01 |
| 19 | `GET /api/dashboard/cashflow` | Grafik | — | FR-DSH-02, 03 |
| 20 | `GET /api/budgets/monthly` | Anggaran Bulanan | — | FR-ANG-01, 03 |
| 21 | `GET /api/reports/monthly.csv` | CSV | — | FR-EKS-01, 03 |
| 22 | `GET /api/reports/monthly.pdf` | PDF | — | FR-EKS-02, 03 |

> Keterangan: SRS 7.2 menyebut **20 metode+path** pada tabel inti; pada tabel di atas, `DELETE /api/expenses/{id}` dan `GET /api/reports/monthly.csv`/`.pdf` dijabarkan terpisah untuk kejelasan kontrak, sehingga tercantum 22 baris operasi atomic (17 path, 22 metode+path penuh). Seluruhnya bersumber langsung dari SRS 7.2 tanpa menambah endpoint baru.

---

## 6. Alur Transaksi & Penolakan (Diagram)

```mermaid
sequenceDiagram
    actor C as Bendahara
    participant API as Express API
    participant S as Layanan Domain
    participant DB as PostgreSQL
    C->>API: POST /api/expenses (cookie kasmawa_session)
    API->>API: requireAuth → requireRole(BENDAHARA) → requireFeature
    alt gagal
        API-->>C: 401 / 403 / 404 {"error","message"}
    else lolos
        API->>API: Zod validasi input
        alt input tidak valid
            API-->>C: 400 VALIDATION_ERROR
        else valid
            API->>S: catatPengeluaran(input)
            S->>DB: BEGIN; SELECT id FROM "Organisasi" FOR UPDATE
            S->>DB: saldoKas = saldoAwal + SUM(masuk) − SUM(keluar)
            alt jumlah > saldoKas
                S->>DB: ROLLBACK
                S-->>C: 400 INSUFFICIENT_BALANCE
            else Anggaran Bulanan aktif & terpakai + jumlah > limit
                S->>DB: ROLLBACK
                S-->>C: 400 BUDGET_EXCEEDED (sisa anggaran)
            else valid
                S->>DB: INSERT Pengeluaran (KLR-xxxx dari sequence)
                S->>DB: COMMIT
                S-->>C: 201 { id, nomorPengeluaran, saldoKas }
            end
        end
    end
```

---

## 7. Spesifikasi OpenAPI 3.0.3

Spesifikasi lengkap dan siap dipakai untuk validasi kontrak / *contract testing*:

```yaml
openapi: 3.0.3
info:
  title: KasMawa API
  version: 1.0.0
  description: >
    REST API KasMawa — satu organisasi per instalasi, uang bilangan bulat rupiah (Int),
    autentikasi cookie sesi 12 jam, endpoint fitur nonaktif menjawab 404.
servers:
  - url: /api
tags:
  - name: Autentikasi
  - name: Konfigurasi
  - name: Anggota
  - name: Pemasukan
  - name: Pengeluaran
  - name: Laporan
  - name: Dashboard
  - name: Anggaran
components:
  securitySchemes:
    sessionCookie:
      type: apiKey
      in: cookie
      name: kasmawa_session
  parameters:
    MonthParam:
      name: month
      in: query
      required: true
      schema: { type: string, pattern: '^\d{4}-\d{2}$', example: '2026-10' }
    PageParam:
      name: page
      in: query
      schema: { type: integer, minimum: 1, default: 1 }
    PageSizeParam:
      name: pageSize
      in: query
      schema: { type: integer, minimum: 1, maximum: 200, default: 50 }
    IdPathParam:
      name: id
      in: path
      required: true
      schema: { type: integer, minimum: 1 }
  schemas:
    Error:
      type: object
      required: [error, message]
      properties:
        error:
          type: string
          enum: [INSUFFICIENT_BALANCE, BUDGET_EXCEEDED, VALIDATION_ERROR, UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, CONFLICT, INTERNAL_ERROR]
        message: { type: string, example: 'Saldo kas tidak cukup' }
    LoginRequest:
      type: object
      required: [email, password]
      properties:
        email: { type: string, format: email }
        password: { type: string, format: password }
    LoginResponse:
      type: object
      properties:
        akunId: { type: integer }
        email: { type: string, format: email }
        peran: { type: string, enum: [BENDAHARA, KETUA, ANGGOTA] }
        produk: { type: string }
    PasswordRequest:
      type: object
      required: [oldPassword, newPassword]
      properties:
        oldPassword: { type: string, format: password }
        newPassword: { type: string, format: password, minLength: 8 }
        targetAkunId: { type: integer, nullable: true, description: 'Hanya Bendahara, target KETUA atau ANGGOTA' }
    ConfigResponse:
      type: object
      properties:
        product: { type: string }
        organization:
          type: object
          properties:
            name: { type: string }
            code: { type: string }
        features:
          type: object
          properties:
            monthlyBudget: { type: boolean }
            dashboard: { type: array, items: { type: string, enum: [SUMMARY_CARDS, CHARTS] } }
            export: { type: array, items: { type: string, enum: [CSV, PDF] } }
        menus: { type: array, items: { type: string } }
        monthlyBudgetLimit: { type: integer, nullable: true }
    OrganizationResponse:
      type: object
      properties:
        nama: { type: string }
        kode: { type: string }
        saldoAwal: { type: integer }
        saldoKas: { type: integer }
    MemberRef:
      type: object
      properties:
        id: { type: integer }
        nim: { type: string }
        namaAnggota: { type: string }
    MemberInput:
      type: object
      required: [nim, namaAnggota, jabatan]
      properties:
        nim: { type: string }
        namaAnggota: { type: string }
        jabatan: { type: string }
        aktif: { type: boolean, default: true }
    Member:
      allOf:
        - $ref: '#/components/schemas/MemberInput'
        - type: object
          properties:
            id: { type: integer }
    SumberPemasukan:
      type: string
      enum: [IURAN, SPONSOR, DANUS, LAINNYA]
    IncomeInput:
      type: object
      required: [tanggalPemasukan, jumlahPemasukan, sumber]
      properties:
        tanggalPemasukan: { type: string, format: date }
        jumlahPemasukan: { type: integer, minimum: 1 }
        sumber: { $ref: '#/components/schemas/SumberPemasukan' }
        keterangan: { type: string, nullable: true }
        anggotaId: { type: integer, nullable: true, description: 'Wajib bila sumber = IURAN' }
    Income:
      allOf:
        - $ref: '#/components/schemas/IncomeInput'
        - type: object
          properties:
            id: { type: integer }
            nomorPemasukan: { type: string, example: 'MSK-0054' }
            anggota: { $ref: '#/components/schemas/MemberRef', nullable: true }
    ExpenseInput:
      type: object
      required: [tanggalPengeluaran, jumlahPengeluaran, keperluan, anggotaId]
      properties:
        tanggalPengeluaran: { type: string, format: date }
        jumlahPengeluaran: { type: integer, minimum: 1 }
        keperluan: { type: string }
        anggotaId: { type: integer }
    Expense:
      allOf:
        - $ref: '#/components/schemas/ExpenseInput'
        - type: object
          properties:
            id: { type: integer }
            nomorPengeluaran: { type: string, example: 'KLR-0087' }
            anggota: { $ref: '#/components/schemas/MemberRef' }
    TransactionResult:
      type: object
      properties:
        id: { type: integer }
        nomorPemasukan: { type: string }
        nomorPengeluaran: { type: string }
        saldoKas: { type: integer }
    PagedMeta:
      type: object
      properties:
        page: { type: integer }
        pageSize: { type: integer }
        total: { type: integer }
    PagedMember:
      type: object
      properties:
        data: { type: array, items: { $ref: '#/components/schemas/Member' } }
        meta: { $ref: '#/components/schemas/PagedMeta' }
    PagedIncome:
      type: object
      properties:
        data: { type: array, items: { $ref: '#/components/schemas/Income' } }
        meta: { $ref: '#/components/schemas/PagedMeta' }
    PagedExpense:
      type: object
      properties:
        data: { type: array, items: { $ref: '#/components/schemas/Expense' } }
        meta: { $ref: '#/components/schemas/PagedMeta' }
    TransactionLine:
      type: object
      properties:
        tanggal: { type: string, format: date }
        jenis: { type: string, enum: [PEMASUKAN, PENGELUARAN] }
        nomor: { type: string }
        keterangan: { type: string, nullable: true }
        sumber: { $ref: '#/components/schemas/SumberPemasukan', nullable: true }
        anggota: { type: string, nullable: true }
        jumlah: { type: integer }
        saldoBerjalan: { type: integer }
    MonthlyReport:
      type: object
      properties:
        bulan: { type: string, example: '2026-10' }
        saldoAwal: { type: integer }
        totalPemasukan: { type: integer }
        totalPengeluaran: { type: integer }
        saldoAkhir: { type: integer }
        rincianPemasukanPerSumber:
          type: object
          properties:
            IURAN: { type: integer }
            SPONSOR: { type: integer }
            DANUS: { type: integer }
            LAINNYA: { type: integer }
        transaksi: { type: array, items: { $ref: '#/components/schemas/TransactionLine' } }
    DashboardSummary:
      type: object
      properties:
        saldoKas: { type: integer }
        pemasukanBulanIni: { type: integer }
        pengeluaranBulanIni: { type: integer }
        jumlahAnggotaAktif: { type: integer }
    CashflowResponse:
      type: object
      properties:
        months: { type: integer }
        series:
          type: array
          items:
            type: object
            properties:
              bulan: { type: string }
              pemasukan: { type: integer }
              pengeluaran: { type: integer }
        anggaran:
          type: object
          nullable: true
          properties:
            batas: { type: integer }
            terpakai: { type: integer }
            sisa: { type: integer }
    BudgetMonthly:
      type: object
      properties:
        bulan: { type: string }
        batas: { type: integer }
        terpakai: { type: integer }
        sisa: { type: integer }
  responses:
    BadRequest:
      description: '400 VALIDATION_ERROR / INSUFFICIENT_BALANCE / BUDGET_EXCEEDED'
      content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
    Unauthorized:
      description: '401 UNAUTHENTICATED'
      content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
    Forbidden:
      description: '403 FORBIDDEN'
      content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
    NotFound:
      description: '404 NOT_FOUND (resource tidak ada atau fitur tidak aktif)'
      content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
    Conflict:
      description: '409 CONFLICT'
      content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
security:
  - sessionCookie: []
paths:
  /auth/login:
    post:
      tags: [Autentikasi]
      operationId: login
      security: []
      requestBody:
        required: true
        content: { application/json: { schema: { $ref: '#/components/schemas/LoginRequest' } } }
      responses:
        '200':
          description: Sesi dimulai; cookie kasmawa_session dikirim
          content: { application/json: { schema: { $ref: '#/components/schemas/LoginResponse' } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
  /auth/logout:
    post:
      tags: [Autentikasi]
      operationId: logout
      responses:
        '204': { description: Sesi diakhiri }
        '401': { $ref: '#/components/responses/Unauthorized' }
  /auth/password:
    patch:
      tags: [Autentikasi]
      operationId: changeOrResetPassword
      requestBody:
        required: true
        content: { application/json: { schema: { $ref: '#/components/schemas/PasswordRequest' } } }
      responses:
        '204': { description: Kata sandi diperbarui; sesi akun target dicabut }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
  /config:
    get:
      tags: [Konfigurasi]
      operationId: getProductConfig
      responses:
        '200':
          description: Fitur aktif, menu, dan pengaturan organisasi (juga health check)
          content: { application/json: { schema: { $ref: '#/components/schemas/ConfigResponse' } } }
        '401': { $ref: '#/components/responses/Unauthorized' }
  /organization:
    get:
      tags: [Konfigurasi]
      operationId: getOrganization
      responses:
        '200':
          description: Nama, kode, saldoAwal, dan saldoKas
          content: { application/json: { schema: { $ref: '#/components/schemas/OrganizationResponse' } } }
        '401': { $ref: '#/components/responses/Unauthorized' }
  /members:
    get:
      tags: [Anggota]
      operationId: listMembers
      parameters:
        - { name: q, in: query, schema: { type: string } }
        - { name: aktif, in: query, schema: { type: boolean } }
        - { $ref: '#/components/parameters/PageParam' }
        - { $ref: '#/components/parameters/PageSizeParam' }
      responses:
        '200': { description: Daftar anggota, content: { application/json: { schema: { $ref: '#/components/schemas/PagedMember' } } } }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '404': { $ref: '#/components/responses/NotFound' }
    post:
      tags: [Anggota]
      operationId: createMember
      requestBody:
        required: true
        content: { application/json: { schema: { $ref: '#/components/schemas/MemberInput' } } }
      responses:
        '201': { description: Anggota dibuat, content: { application/json: { schema: { $ref: '#/components/schemas/Member' } } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '409': { $ref: '#/components/responses/Conflict' }
  /members/{id}:
    patch:
      tags: [Anggota]
      operationId: updateMember
      parameters: [{ $ref: '#/components/parameters/IdPathParam' }]
      requestBody:
        required: true
        content: { application/json: { schema: { $ref: '#/components/schemas/MemberInput' } } }
      responses:
        '200': { description: Anggota diperbarui, content: { application/json: { schema: { $ref: '#/components/schemas/Member' } } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
        '409': { $ref: '#/components/responses/Conflict' }
  /incomes:
    get:
      tags: [Pemasukan]
      operationId: listIncomes
      parameters:
        - { name: month, in: query, schema: { type: string, pattern: '^\d{4}-\d{2}$' } }
        - { name: sumber, in: query, schema: { $ref: '#/components/schemas/SumberPemasukan' } }
        - { name: anggotaId, in: query, schema: { type: integer } }
        - { name: q, in: query, schema: { type: string } }
        - { $ref: '#/components/parameters/PageParam' }
        - { $ref: '#/components/parameters/PageSizeParam' }
      responses:
        '200': { description: Daftar pemasukan, content: { application/json: { schema: { $ref: '#/components/schemas/PagedIncome' } } } }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '404': { $ref: '#/components/responses/NotFound' }
    post:
      tags: [Pemasukan]
      operationId: createIncome
      requestBody:
        required: true
        content: { application/json: { schema: { $ref: '#/components/schemas/IncomeInput' } } }
      responses:
        '201': { description: Pemasukan dicatat, content: { application/json: { schema: { $ref: '#/components/schemas/TransactionResult' } } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
  /incomes/{id}:
    patch:
      tags: [Pemasukan]
      operationId: updateIncome
      parameters: [{ $ref: '#/components/parameters/IdPathParam' }]
      requestBody:
        required: true
        content: { application/json: { schema: { $ref: '#/components/schemas/IncomeInput' } } }
      responses:
        '200': { description: Pemasukan diperbarui, content: { application/json: { schema: { $ref: '#/components/schemas/TransactionResult' } } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
    delete:
      tags: [Pemasukan]
      operationId: deleteIncome
      parameters: [{ $ref: '#/components/parameters/IdPathParam' }]
      responses:
        '204': { description: Pemasukan dihapus }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
  /expenses:
    get:
      tags: [Pengeluaran]
      operationId: listExpenses
      parameters:
        - { name: month, in: query, schema: { type: string, pattern: '^\d{4}-\d{2}$' } }
        - { name: anggotaId, in: query, schema: { type: integer } }
        - { name: q, in: query, schema: { type: string } }
        - { $ref: '#/components/parameters/PageParam' }
        - { $ref: '#/components/parameters/PageSizeParam' }
      responses:
        '200': { description: Daftar pengeluaran, content: { application/json: { schema: { $ref: '#/components/schemas/PagedExpense' } } } }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '404': { $ref: '#/components/responses/NotFound' }
    post:
      tags: [Pengeluaran]
      operationId: createExpense
      requestBody:
        required: true
        content: { application/json: { schema: { $ref: '#/components/schemas/ExpenseInput' } } }
      responses:
        '201': { description: Pengeluaran dicatat, content: { application/json: { schema: { $ref: '#/components/schemas/TransactionResult' } } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
  /expenses/{id}:
    patch:
      tags: [Pengeluaran]
      operationId: updateExpense
      parameters: [{ $ref: '#/components/parameters/IdPathParam' }]
      requestBody:
        required: true
        content: { application/json: { schema: { $ref: '#/components/schemas/ExpenseInput' } } }
      responses:
        '200': { description: Pengeluaran diperbarui, content: { application/json: { schema: { $ref: '#/components/schemas/TransactionResult' } } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
    delete:
      tags: [Pengeluaran]
      operationId: deleteExpense
      parameters: [{ $ref: '#/components/parameters/IdPathParam' }]
      responses:
        '204': { description: Pengeluaran dihapus }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
  /reports/monthly:
    get:
      tags: [Laporan]
      operationId: getMonthlyReport
      parameters:
        - { $ref: '#/components/parameters/MonthParam' }
        - { name: q, in: query, schema: { type: string } }
        - { name: jenis, in: query, schema: { type: string, enum: [PEMASUKAN, PENGELUARAN] } }
        - { name: sumber, in: query, schema: { $ref: '#/components/schemas/SumberPemasukan' } }
        - { name: anggotaId, in: query, schema: { type: integer } }
      responses:
        '200': { description: Rekap bulan & transaksi kronologis + saldo berjalan, content: { application/json: { schema: { $ref: '#/components/schemas/MonthlyReport' } } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '404': { $ref: '#/components/responses/NotFound' }
  /dashboard/summary:
    get:
      tags: [Dashboard]
      operationId: getDashboardSummary
      responses:
        '200': { description: Kartu ringkasan, content: { application/json: { schema: { $ref: '#/components/schemas/DashboardSummary' } } } }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '404': { $ref: '#/components/responses/NotFound' }
  /dashboard/cashflow:
    get:
      tags: [Dashboard]
      operationId: getCashflow
      parameters:
        - { name: months, in: query, schema: { type: integer, minimum: 1, maximum: 12, default: 6 } }
      responses:
        '200': { description: Grafik arus kas & pemakaian anggaran bila aktif, content: { application/json: { schema: { $ref: '#/components/schemas/CashflowResponse' } } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '404': { $ref: '#/components/responses/NotFound' }
  /budgets/monthly:
    get:
      tags: [Anggaran]
      operationId: getMonthlyBudget
      parameters: [{ $ref: '#/components/parameters/MonthParam' }]
      responses:
        '200': { description: Batas, terpakai, sisa anggaran, content: { application/json: { schema: { $ref: '#/components/schemas/BudgetMonthly' } } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '404': { $ref: '#/components/responses/NotFound' }
  /reports/monthly.csv:
    get:
      tags: [Laporan]
      operationId: exportMonthlyCsv
      parameters: [{ $ref: '#/components/parameters/MonthParam' }]
      responses:
        '200': { description: File CSV satu baris per transaksi, content: { text/csv: { schema: { type: string } } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '404': { $ref: '#/components/responses/NotFound' }
  /reports/monthly.pdf:
    get:
      tags: [Laporan]
      operationId: exportMonthlyPdf
      parameters: [{ $ref: '#/components/parameters/MonthParam' }]
      responses:
        '200': { description: LPJ PDF lengkap dengan ruang tanda tangan, content: { application/pdf: { schema: { type: string, format: binary } } } }
        '400': { $ref: '#/components/responses/BadRequest' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '404': { $ref: '#/components/responses/NotFound' }
```

---

## 8. Keterlacakan & Pengujian API

### 8.1 Matriks FR → endpoint → uji
| Fitur / FR | Endpoint utama | ID uji (§8.2 arsitektur) |
|---|---|---|
| Inti: FR-USR-01–04, FR-CFG-01–03 | `/api/auth/*`, `/api/config`, `/api/organization` | `TC-USR-01..04`, `TC-CFG-01-01`, `TC-CFG-02`, `TC-CFG-03` |
| Data Anggota: FR-AGT-01–03 | `/api/members`, `/api/members/{id}` | `TC-AGT-01..03` |
| Pemasukan: FR-MSK-01–04 | `/api/incomes`, `/api/incomes/{id}` | `TC-MSK-01..04` |
| Pengeluaran: FR-KLR-01–04 | `/api/expenses`, `/api/expenses/{id}` | `TC-KLR-01`, `TC-KLR-02-01`, `TC-KLR-03`, `TC-KLR-04` |
| Anggaran Bulanan: FR-ANG-01–03 | `/api/budgets/monthly`; validasi di `/api/expenses` | `TC-ANG-01`, `TC-ANG-02-01`, `TC-ANG-03` |
| Laporan Kas: FR-LAP-01–04 | `/api/reports/monthly` | `TC-LAP-01-01`, `TC-LAP-02..04` |
| Kartu Ringkasan: FR-DSH-01 | `/api/dashboard/summary` | `TC-DSH-01` |
| Grafik: FR-DSH-02, FR-DSH-03 | `/api/dashboard/cashflow` | `TC-DSH-02`, `TC-DSH-03` |
| CSV: FR-EKS-01; PDF: FR-EKS-02; FR-EKS-03 | `/api/reports/monthly.csv`, `/api/reports/monthly.pdf` | `TC-EKS-01`, `TC-EKS-02`, `TC-EKS-03` |

### 8.2 Pemetaan NFR ke desain API
| NFR | Pemenuhan di API |
|---|---|
| NFR-01 (< 1 s p95) | Query indeks, `SUM` satu query, pagination default 50, pool 10; diuji k6 pada 200 anggota & 500 transaksi/bulan |
| NFR-02 (< 3 s CSV / < 5 s PDF) | Agregasi sekali + streaming PDFKit; diuji k6 pada 500 transaksi |
| NFR-05 (atomik) | `BEGIN` + `FOR UPDATE Organisasi` + `COMMIT`/`ROLLBACK` pada seluruh tulis transaksi |
| NFR-06 (keamanan) | `argon2id`, cookie `HttpOnly; Secure; SameSite=Lax` 12 jam, HTTPS, `Origin` check |
| NFR-07 (401/403) | `requireAuth` → `requireRole` di semua endpoint kecuali login |
| NFR-08 (integritas) | `Int` rupiah, `jumlah > 0`, NIM unik (`409`), perhitungan saldo hanya di server |
| NFR-10 (uji otomatis) | Uji API Vitest + supertest; setiap FR Must ≥ 1 uji; cakupan logika inti ≥ 70% |
| NFR-11 (deploy) | `GET /api/config` dipakai health check CI/CD & pemantauan (§9 arsitektur) |

### 8.3 Contoh skenario uji API utama
| Skenario | Permintaan | Harapan |
|---|---|---|
| Saldo tidak cukup (FR-KLR-02) | `POST /api/expenses` `jumlahPengeluaran = 350000` saat saldo `300000` | `400 {"error":"INSUFFICIENT_BALANCE","message":"Saldo kas tidak cukup"}`, saldo tetap `300000` |
| Anggaran hampir habis (FR-ANG-02) | Batas `500000`, terpakai `450000`; `POST /api/expenses` `100000` | `400 BUDGET_EXCEEDED`, pesan menyebut sisa `Rp50.000`, terpakai tetap `450000` |
| Rekap bulan (FR-LAP-01) | `GET /api/reports/monthly?month=2026-10` dengan saldo awal `200000`, masuk `750000`, keluar `400000` | `200` dengan `saldoAkhir = 550000` |
| Config tidak valid (FR-CFG-01) | `PDF` tanpa `Kartu Ringkasan` | Proses startup `exit 1`, log `FATAL: PDF membutuhkan Kartu Ringkasan` (bukan respons HTTP) |
| Fitur nonaktif (FR-CFG-02, FR-EKS-03) | `GET /api/reports/monthly.pdf` pada P1/P2; `GET /api/reports/monthly.csv` pada P1/P3 | `404 {"error":"NOT_FOUND",...}` |
| Akses baca-only (NFR-07) | `POST /api/incomes` dengan cookie `KETUA` | `403 {"error":"FORBIDDEN",...}` |
| Tanpa sesi (NFR-07) | `GET /api/members` tanpa cookie | `401 {"error":"UNAUTHENTICATED",...}` |
| IURAN tanpa anggota (FR-MSK-01) | `POST /api/incomes` `sumber = "IURAN"`, `anggotaId` kosong | `400 VALIDATION_ERROR` |
| NIM duplikat (FR-AGT-01, NFR-08) | `POST /api/members` dengan NIM terdaftar | `409 {"error":"CONFLICT","message":"NIM sudah terdaftar"}` |

---

## 9. Lampiran: Contoh Alur Lengkap

```bash
# 1. Login (Bendahara) — cookie disimpan oleh client
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"bendahara@kasmawa.test","password":"rahasia123"}'

# 2. Cek fitur aktif produk
curl -b cookies.txt http://localhost:3000/api/config

# 3. Catat pengeluaran
curl -b cookies.txt -X POST http://localhost:3000/api/expenses \
  -H 'Content-Type: application/json' \
  -d '{"tanggalPengeluaran":"2026-12-20","jumlahPengeluaran":150000,"keperluan":"Konsumsi rapat pengurus","anggotaId":12}'

# 4. Lihat laporan bulan berjalan
curl -b cookies.txt 'http://localhost:3000/api/reports/monthly?month=2026-12'

# 5. Unduh CSV / PDF sesuai fitur aktif (P2: CSV; P3: PDF)
curl -b cookies.txt 'http://localhost:3000/api/reports/monthly.csv?month=2026-12' -o laporan.csv
curl -b cookies.txt 'http://localhost:3000/api/reports/monthly.pdf?month=2026-12' -o lpj.pdf

# 6. Logout
curl -b cookies.txt -X POST http://localhost:3000/api/auth/logout
```
