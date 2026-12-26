-- CreateEnum
CREATE TYPE "Peran" AS ENUM ('BENDAHARA', 'KETUA', 'ANGGOTA');

-- CreateEnum
CREATE TYPE "SumberPemasukan" AS ENUM ('IURAN', 'SPONSOR', 'DANUS', 'LAINNYA');

-- CreateTable
CREATE TABLE "Organisasi" (
    "id" BIGSERIAL NOT NULL,
    "nama" VARCHAR(120) NOT NULL,
    "kode" VARCHAR(30) NOT NULL,
    "saldoAwal" BIGINT NOT NULL,
    CONSTRAINT "Organisasi_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Organisasi_kode_key" UNIQUE ("kode"),
    CONSTRAINT "Organisasi_saldoAwal_nonneg" CHECK ("saldoAwal" >= 0)
);

-- CreateTable
CREATE TABLE "Akun" (
    "id" BIGSERIAL NOT NULL,
    "email" VARCHAR(160) NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "peran" "Peran" NOT NULL,
    "organisasiId" BIGINT NOT NULL,
    CONSTRAINT "Akun_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Akun_email_key" UNIQUE ("email"),
    CONSTRAINT "Akun_organisasiId_fkey" FOREIGN KEY ("organisasiId") REFERENCES "Organisasi"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Sesi" (
    "id" CHAR(64) NOT NULL,
    "akunId" BIGINT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "Sesi_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Sesi_akunId_fkey" FOREIGN KEY ("akunId") REFERENCES "Akun"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Anggota" (
    "id" BIGSERIAL NOT NULL,
    "nim" VARCHAR(40) NOT NULL,
    "namaAnggota" VARCHAR(120) NOT NULL,
    "jabatan" VARCHAR(80) NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "organisasiId" BIGINT NOT NULL,
    CONSTRAINT "Anggota_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Anggota_nim_key" UNIQUE ("nim"),
    CONSTRAINT "Anggota_organisasiId_fkey" FOREIGN KEY ("organisasiId") REFERENCES "Organisasi"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Pemasukan" (
    "id" BIGSERIAL NOT NULL,
    "nomorPemasukan" VARCHAR(30) NOT NULL,
    "tanggalPemasukan" DATE NOT NULL,
    "jumlahPemasukan" BIGINT NOT NULL,
    "sumber" "SumberPemasukan" NOT NULL,
    "keterangan" TEXT,
    "anggotaId" BIGINT,
    "organisasiId" BIGINT NOT NULL,
    CONSTRAINT "Pemasukan_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Pemasukan_nomorPemasukan_key" UNIQUE ("nomorPemasukan"),
    CONSTRAINT "Pemasukan_anggotaId_fkey" FOREIGN KEY ("anggotaId") REFERENCES "Anggota"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Pemasukan_organisasiId_fkey" FOREIGN KEY ("organisasiId") REFERENCES "Organisasi"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Pemasukan_jumlah_positif" CHECK ("jumlahPemasukan" > 0),
    CONSTRAINT "Pemasukan_iuran_wajib_anggota" CHECK ("sumber" <> 'IURAN' OR "anggotaId" IS NOT NULL)
);

-- CreateTable
CREATE TABLE "Pengeluaran" (
    "id" BIGSERIAL NOT NULL,
    "nomorPengeluaran" VARCHAR(30) NOT NULL,
    "tanggalPengeluaran" DATE NOT NULL,
    "jumlahPengeluaran" BIGINT NOT NULL,
    "keperluan" TEXT NOT NULL,
    "anggotaId" BIGINT NOT NULL,
    "organisasiId" BIGINT NOT NULL,
    CONSTRAINT "Pengeluaran_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Pengeluaran_nomorPengeluaran_key" UNIQUE ("nomorPengeluaran"),
    CONSTRAINT "Pengeluaran_anggotaId_fkey" FOREIGN KEY ("anggotaId") REFERENCES "Anggota"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Pengeluaran_organisasiId_fkey" FOREIGN KEY ("organisasiId") REFERENCES "Organisasi"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Pengeluaran_jumlah_positif" CHECK ("jumlahPengeluaran" > 0)
);

-- CreateIndex
CREATE INDEX "Akun_organisasiId_idx" ON "Akun"("organisasiId");

-- CreateIndex
CREATE INDEX "Sesi_akunId_idx" ON "Sesi"("akunId");

-- CreateIndex
CREATE INDEX "Sesi_expiresAt_idx" ON "Sesi"("expiresAt");

-- CreateIndex
CREATE INDEX "Anggota_aktif_idx" ON "Anggota"("aktif");

-- CreateIndex
CREATE INDEX "Anggota_namaAnggota_idx" ON "Anggota"("namaAnggota");

-- CreateIndex
CREATE INDEX "Anggota_organisasiId_idx" ON "Anggota"("organisasiId");

-- CreateIndex
CREATE INDEX "Pemasukan_tanggalPemasukan_idx" ON "Pemasukan"("tanggalPemasukan");

-- CreateIndex
CREATE INDEX "Pemasukan_sumber_idx" ON "Pemasukan"("sumber");

-- CreateIndex
CREATE INDEX "Pemasukan_anggotaId_idx" ON "Pemasukan"("anggotaId");

-- CreateIndex
CREATE INDEX "Pemasukan_org_tanggal_idx" ON "Pemasukan"("organisasiId", "tanggalPemasukan");

-- CreateIndex
CREATE INDEX "Pengeluaran_tanggalPengeluaran_idx" ON "Pengeluaran"("tanggalPengeluaran");

-- CreateIndex
CREATE INDEX "Pengeluaran_anggotaId_idx" ON "Pengeluaran"("anggotaId");

-- CreateIndex
CREATE INDEX "Pengeluaran_org_tanggal_idx" ON "Pengeluaran"("organisasiId", "tanggalPengeluaran");

-- Sequence untuk nomor transaksi (Fase 3: MSK-0001 / KLR-0001)
CREATE SEQUENCE "kasmawa_incomes_seq" START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE "kasmawa_expenses_seq" START WITH 1 INCREMENT BY 1;
