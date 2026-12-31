# KasMawa

Lini produk pengelolaan kas organisasi mahasiswa (BEM, HMJ, UKM) — satu basis kode, tiga konfigurasi produk:

| Produk          | Fitur tambahan di atas inti                    |
| --------------- | ---------------------------------------------- |
| **P1 Kas HMTI** | — (pencatatan kas dasar)                       |
| **P2 Kas HMIF** | Anggaran Bulanan, Kartu Ringkasan, Grafik, CSV |
| **P3 Kas BEM**  | Kartu Ringkasan, PDF (LPJ)                     |

Sumber kebenaran kebutuhan: `docs/srs-kas-organisasi-mahasiswa.pdf`. Rencana kerja: `docs/fase-pengerjaan-kasmawa.md`. Arsitektur & panduan pengguna/pengembang lengkap: `docs/arsitektur-dokumen-kasmawa.md` (§10, finalisasi Fase 8).

## Prasyarat

- Docker Desktop (Docker Compose v2) — untuk menjalankan semua layanan, **atau**
- Node.js 20 + PostgreSQL 15 untuk pengembangan lokal tanpa container.

## Menjalankan dengan Docker Compose

```powershell
docker compose up -d --build
```

Layanan (API + SPA) akan menyala di `http://localhost:3000`. Verifikasi:

```powershell
curl.exe -i http://localhost:3000/api/config
```

Respons `200 OK` berisi `product`, `organization`, `features`, dan `menus` sesuai file konfigurasi produk aktif. Endpoint ini sengaja publik agar SPA dapat memuat konfigurasi sebelum login dan agar health check container tetap bekerja. Log: `docker compose logs -f app`; menghentikan: `docker compose down`.

### Fitur yang sudah tersedia (Fase 1–5)

- **Fase 1:** konfigurasi produk (`/api/config`), validasi C1/C2, migrasi skema inti, health/startup.
- **Fase 2:** login/logout sesi (cookie HttpOnly, 12 jam), ganti/reset kata sandi, manajemen Data Anggota (tambah/ubah/nonaktifkan, tanpa hapus permanen), guard peran/menu.
- **Fase 3:** Pemasukan (`/api/incomes`), Pengeluaran (`/api/expenses`), Laporan Kas bulanan (`/api/reports/monthly`) dengan saldo kas atomik (`saldoAwal + Σpemasukan - Σpengeluaran`), penolakan `INSUFFICIENT_BALANCE`, validasi IURAN wajib anggota, serta nomor otomatis `MSK-####` / `KLR-####`.
- **Fase 4:** Laporan Kas lengkap (`saldoAwal` turunan AB-6, `rincianPemasukanPerSumber`, `saldoBerjalan`, filter `q`/`jenis`/`sumber`/`anggotaId` tanpa mengubah rekap), Kartu Ringkasan (`/api/dashboard/summary`), layar Dashboard dan filter transaksi di layar Laporan Kas.
- **Fase 5:** Grafik arus kas 6 bulan (`/api/dashboard/cashflow?months=6`, Recharts), Anggaran Bulanan (`/api/budgets/monthly?month=YYYY-MM`), `BudgetPolicy` pada `POST/PATCH /api/expenses` (`400 BUDGET_EXCEEDED` dengan sisa anggaran), grafik pemakaian anggaran, layar Anggaran Bulanan, dan rilis **P2 Kas HMIF**.

## Akun awal

Saat pertama kali berjalan, aplikasi membuat tiga akun uji coba dengan kata sandi awal `KasMawa123!` (atau nilai environment `KASMAWA_SEED_PASSWORD` saat instalasi):

| Peran     | Email                    | Hak akses                                               |
| --------- | ------------------------ | ------------------------------------------------------- |
| Bendahara | `bendahara@kasmawa.test` | Tulis data anggota, atur ulang kata sandi Ketua/Anggota |
| Ketua     | `ketua@kasmawa.test`     | Baca data anggota, ganti kata sandi sendiri             |
| Anggota   | `anggota@kasmawa.test`   | Baca data anggota, ganti kata sandi sendiri             |

Sesi login berupa cookie `HttpOnly` berlaku 12 jam. Ganti kata sandi awal segera setelah login; perubahan kata sandi mencabut seluruh sesi akun yang bersangkutan. Di layar **Pengaturan akun**, Bendahara juga membuka **Atur ulang kata sandi anggota** (memakai `GET /api/accounts` untuk memilih akun target tanpa menampilkan `passwordHash`).

Konfigurasi produk di-mount read-only dari `config/products/p1-kas-hmti.json` ke `/app/config/product.json`. Untuk mencoba produk lain, ubah baris `volumes` pada service `app` di `docker-compose.yml` ke file P2/P3, lalu **hapus volume lama** (`docker compose down -v`) karena satu instalasi hanya melayani satu organisasi dan kode organisasi di database harus cocok dengan konfigurasi.

## Menjalankan lokal (tanpa Docker)

```powershell
cp .env.example .env
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
npm start
```

Untuk pengembangan SPA dengan hot reload, jalankan `npm run dev` (API) dan `npm run dev:web` (Vite di `http://localhost:5173`, proxy `/api` ke port 3000). Pastikan PostgreSQL sudah berjalan di `localhost:5432` dengan kredensial sesuai `.env`.

## Skrip npm

| Perintah                                | Fungsi                                                           |
| --------------------------------------- | ---------------------------------------------------------------- |
| `npm run dev` / `npm run dev:web`       | Hot reload API / Vite SPA                                        |
| `npm run build` / `npm start`           | Kompilasi API + SPA ke `dist/` / jalankan hasil build            |
| `npm test` / `npm run test:coverage`    | Uji backend + SPA (Vitest) / dengan cakupan backend              |
| `npm run lint` / `npm run format:check` | ESLint / Prettier                                                |
| `npm run typecheck`                     | Pemeriksaan tipe TypeScript strict (API + SPA)                   |
| `npm run validate:config`               | Validasi `KASMAWA_CONFIG_PATH` (default `./config/product.json`) |

## Validasi konfigurasi (FR-CFG-01)

Saat startup, konfigurasi divalidasi terhadap fitur wajib, grup OR (`Dashboard`, `Ekspor`), dan batasan lintas-pohon **C1** (`PDF ⇒ Kartu Ringkasan`) serta **C2** (`Anggaran Bulanan ⇒ Grafik`). Konfigurasi tidak valid menghasilkan `FATAL: <pesan>` dan `exit code 1` sebelum server membuka port. Contoh menguji fixture invalid:

```powershell
$env:KASMAWA_CONFIG_PATH='./config/fixtures/invalid-c1.json'
npm run validate:config
```

## Struktur direktori

```
config/products/   Konfigurasi P1, P2, P3 (satu file per produk)
config/fixtures/   Konfigurasi invalid untuk uji gerbang startup
docs/              SRS, arsitektur, desain API, rencana 8 fase
prisma/            Skema & migrasi PostgreSQL
src/config/        Pemuat, skema Zod, validator C1/C2, menu
src/middleware/    requireAuth, requireRole, requireFeature, originCheck
src/modules/       Modul inti & modul fitur opsional (FeatureModule)
src/__tests__/     Uji startup & konfigurasi
web/src/           SPA React/TS (login, data anggota, pengaturan akun)
```

## Konvensi

TypeScript strict, ESLint + Prettier (LF), _conventional commits_, branch `main` + `feature/<id-fr>`, CI wajib hijau sebelum merge. Detail kontribusi ada di `docs/arsitektur-dokumen-kasmawa.md` §10.2.
