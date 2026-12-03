# Laporan Praktikum — Analisis Aplikasi E-Commerce Maranatha

> - **NRP**: `2472013`
> - **Nama Lengkap**: `Javier Leander Wijaya`
> - **Repository Fork**: `https://github.com/Krytop113/maranatha-eshop-test-p2.git`

## Analisis Struktur Repository

1. **Struktur Direktori Frontend (`apps/web/`)**
   - `apps/web/src/routes/` — Halaman dan routing SvelteKit:
     - Halaman SSR: `/` (`+page.svelte`, `+page.server.ts`), `products/`, `products/[id]/`, `order/[code]/`.
     - Halaman client-only: `cart/`, `checkout/`, `login/`, `register/`, `admin/`.
   - `apps/web/src/lib/` — Utilitas dan state frontend: `api.ts` (fetch wrapper ke API), `format.ts`, `stores/cart.svelte.ts`, `stores/member.svelte.ts`, dan `components/ProductCard.svelte`.
   - `apps/web/src/hooks.server.ts` — Reverse proxy `/api/*` menuju `API_INTERNAL_URL` pada mode produksi.
   - `apps/web/vite.config.ts` & `apps/web/package.json` — Konfigurasi SvelteKit (`adapter-bun`), Tailwind CSS v4, dan proxy `/api` saat development.

2. **Struktur Direktori Backend (`apps/api/`)**
   - `apps/api/src/index.ts` — Entry point server API yang memuat environment (`envFromProcess()`) dan koneksi database.
   - `apps/api/src/app.ts` — Factory `buildApp({ pool, env, uploads })` untuk merakit Hono app, middleware `requireAdmin`, dan seluruh route.
   - `apps/api/src/routes/` — Modul route API: `products.ts`, `orders.ts`, `member-auth.ts`, `admin-auth.ts`, `admin-orders.ts`, dan `admin-products.ts`.
   - `apps/api/src/lib/` — Utilitas backend: `auth.ts` (autentikasi admin), `member-session.ts` (session member), `order-code.ts` (generator kode order `ORD-...`), dan `s3.ts` (presigned POST upload gambar).
   - `apps/api/tests/` — Suite integration test berbasis `bun:test` (`setup.ts`, `db.test.ts`, `products.test.ts`, `orders.test.ts`, `member-auth.test.ts`, `admin-auth.test.ts`, `admin-orders.test.ts`, `admin-products.test.ts`).

3. **Struktur Shared Package (`packages/shared/`)**
   - `packages/shared/src/index.ts` — Package bernama `shared` yang dikonsumsi langsung oleh `apps/api` dan `apps/web`, berisi skema validasi Zod dan tipe TypeScript hasil `z.infer` (`Product`, `Order`, `AdminOrder`, `CreateOrderInput`, `AdminProductInput`, dll.).

4. **Konfigurasi Database**
   - `apps/api/src/db/schema.ts` — Definisi tabel Drizzle ORM (`products`, `members`, `orders`, `order_items`).
   - `apps/api/src/db/client.ts` — Pembuatan connection pool MySQL (`mysql2/promise`) dan instance Drizzle.
   - `apps/api/src/db/migrate.ts` & `apps/api/drizzle/` — Runner migrasi dan file migrasi SQL.
   - `apps/api/src/seed.ts` — Seeder data awal produk dan member demo.
   - `apps/api/drizzle.config.ts` — Konfigurasi Drizzle Kit.

5. **File Konfigurasi Environment**
   - `.env.example` — Template variabel environment yang dibutuhkan aplikasi (`DATABASE_URL`, `ADMIN_*`, `BANK_*`, `S3_*`, `SHIPPING_FLAT_FEE`).
   - `.env` — File environment lokal aktif yang dimuat lewat `--env-file=../../.env` pada script di `apps/api/package.json`.
   - `apps/api/src/env.ts` — Validasi variabel environment wajib saat startup API (`envFromProcess()`).

6. **File Konfigurasi Docker**
   - `docker-compose.yml` — Orkestrasi container lokal & deploy (`mysql` port `3306`, `mysql-test` port `3308`, `minio`/`minio-init` pada profile `dev`, serta `api`, `web`, `migrate-seed` pada profile `deploy`).
   - `apps/api/Dockerfile` & `apps/web/Dockerfile` — Konfigurasi build image Docker masing-masing aplikasi berbasis `oven/bun:1`.

7. **File Dokumentasi & Instruksi Pengerjaan**
   - `README.md` — Ringkasan proyek dan panduan dasar.
   - `AGENTS.md` — Panduan arsitektur, konvensi kode, dan perintah pengembangan monorepo.
   - `TASK_FOR_YOU.md` — Instruksi tugas lanjutan (piramida testing, CI/CD GitHub Actions, dan dokumentasi test).
   - `docs/testing.md` & `docs/superpowers/` — Dokumentasi pengujian serta dokumen desain dan rencana implementasi.

## Analisis Teknologi yang Digunakan

- **Teknologi Frontend**: Menggunakan **Svelte 5** sebagai UI compiler yang mengompilasi komponen menjadi JavaScript murni, dibungkus oleh **SvelteKit** sebagai framework untuk routing, SSR, dan server hooks (berjalan di port `5173` saat development), serta **Tailwind CSS v4** dan **Vite**.
- **Teknologi Backend**: Menggunakan **Hono** (port `8787`), framework API ringan berbasis Web Standards yang berjalan di atas runtime **Bun**, didukung **Zod** untuk validasi skema request/response dan **AWS SDK S3** untuk fitur presigned upload gambar.
- **Database**: Menggunakan **MySQL 8** sebagai Relational Database Management System (RDBMS) dengan tabel-tabel yang saling berelasi (`products`, `members`, `orders`, `order_items`) dan mendukung transaksi.
- **ORM / Library Database**: Menggunakan **Drizzle ORM** (dengan driver `mysql2` dan `drizzle-kit`) yang memetakan skema tabel di TypeScript ke database MySQL untuk query type-safe dan manajemen migrasi.
- **Runtime & Package Manager**: Menggunakan **Bun** (`>=1.1`) secara penuh sebagai JavaScript/TypeScript runtime, package manager monorepo (`workspaces` + `bun.lock`), sekaligus test runner (`bun:test`).
- **Docker & Fungsinya**: Digunakan lewat `docker-compose.yml` untuk menjalankan container **MySQL** (`mysql` untuk development dan `mysql-test` untuk testing), container **MinIO** sebagai S3 lokal, serta containerisasi aplikasi **API** dan **Web** untuk deployment.

## Catatan Kendala & Solusi yang Dicoba

Berikut catatan kendala yang ditemui selama menjalankan dan mengecek aplikasi secara lokal:

1. **Instalasi Bun bermasalah di Windows**
   - **Kendala**: Perintah instalasi default yang umum dicontohkan untuk macOS/Linux tidak dapat digunakan langsung di lingkungan Windows.
   - **Solusi yang dicoba**: Menggunakan metode instalasi Bun khusus Windows (melalui PowerShell installer / package manager Windows) hingga perintah `bun` dapat dikenali di terminal.

2. **Proses `db:migrate` tidak kunjung selesai**
   - **Kendala**: Saat menjalankan migrasi melalui script standar `db:migrate`, proses tidak kunjung beres.
   - **Solusi yang dicoba**: Melakukan sinkronisasi/push skema langsung ke database menggunakan Drizzle Kit dengan perintah:
     `bunx --cwd apps/api --env-file=../../.env drizzle-kit push`

3. **Seeder (`db:seed`) tidak menemukan `DATABASE_URL`**
   - **Kendala**: Saat menjalankan seeder, variabel `DATABASE_URL` dari file `.env` tidak terbaca.
   - **Solusi yang dicoba**: Menyesuaikan script pada `apps/api/package.json` agar memuat `--env-file=../../.env` saat menjalankan `db:seed`.

4. **Test `db.test.ts` gagal (`Expected: 8, Received: 10`) saat menjalankan seluruh suite `bun test`**
   - **Kendala**: File `apps/api/tests/admin-products.test.ts` berjalan lebih dulu secara alfabetis dan meninggalkan 2 produk tambahan di database test, sedangkan `db.test.ts` langsung mengecek jumlah produk seed (8 baris) tanpa mereset data terlebih dahulu.
   - **Solusi yang dicoba**: Menambahkan `await resetToSeed();` pada blok `beforeAll` di `apps/api/tests/db.test.ts` sehingga seluruh 42 test berjalan hijau.
