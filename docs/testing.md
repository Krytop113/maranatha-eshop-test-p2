# Panduan Pengujian (Testing) — Maranatha

Dokumen ini menjelaskan peta pengujian, cara menjalankan test, pola penulisan test baru, kontrak error API, dan pemecahan masalah umum pada proyek **Maranatha**.

---

## 1. Peta Test

### Test yang Sudah Tersedia (`apps/api/tests/`)

Semua test API saat ini menggunakan framework `bun:test` dan berinteraksi dengan MySQL test di port `3308` melalui helper [setup.ts](../apps/api/tests/setup.ts).

| File Test | Apa yang Diuji | Jenis | Kebutuhan |
|---|---|---|---|
| `apps/api/tests/db.test.ts` | Skema tabel, hasil seed (8 produk aktif & member demo), keunikan `orders.code` | Integration | MySQL (`:3308`) |
| `apps/api/tests/products.test.ts` | Endpoint publik `GET /api/products`, `GET /api/products/:id`, dan `GET /health` | Integration | MySQL (`:3308`) |
| `apps/api/tests/orders.test.ts` | Pembuatan order (`POST /api/orders`), kalkulasi total server-side, snapshot item, validasi stok/produk | Integration | MySQL (`:3308`) |
| `apps/api/tests/member-auth.test.ts` | Register, login, profil `/me`, dan logout member (`member_session`) | Integration | MySQL (`:3308`) |
| `apps/api/tests/admin-auth.test.ts` | Login admin, guard `/api/admin/*`, token secret berbeda, dan logout (`admin_session`) | Integration | MySQL (`:3308`) |
| `apps/api/tests/admin-orders.test.ts` | List order admin (termasuk PII), approve order (kurangi stok atomik), cancel order, guard state | Integration | MySQL (`:3308`) |
| `apps/api/tests/admin-products.test.ts` | CRUD produk admin, auth guard, dan presigned upload gambar (`INVALID_CONTENT_TYPE`, UUID key) | Integration | MySQL (`:3308`), mock `UploadPresigner` |
| `apps/api/tests/unit/order-code.test.ts` | Format kode order `ORD-` + 8 karakter dan alphabet tanpa `I/O/0/1` | Unit | Tidak ada |
| `apps/api/tests/unit/auth.test.ts` | Konsistensi `adminToken` dan `adminPasswordMatches` (termasuk length mismatch) | Unit | Tidak ada |
| `apps/api/tests/unit/member-session.test.ts` | Konsistensi `memberToken` dan validasi `memberIdFromCookie` | Unit | Tidak ada |
| `apps/api/tests/unit/s3.test.ts` | Penolakan non-image (`INVALID_CONTENT_TYPE`) dan key `products/<uuid>-<nama>` | Unit | Mock `@aws-sdk/s3-presigned-post` |
| `apps/api/tests/unit/env.test.ts` | Validasi `envFromProcess()` lengkap dan error `env <KEY> is required` | Unit | Tidak ada |
| `apps/api/tests/unit/shared.test.ts` | Validasi `createOrderSchema` (email, `qty > 99`, `address < 10`, stripping harga) | Unit | Tidak ada |
| `apps/web/e2e/storefront.spec.ts` | SSR produk, cart `localStorage`, checkout → `/order/:code`, admin approve → `paid`, auth member | E2E (Playwright) | API + Web + MySQL (`:3306`) |

---

## 2. Prasyarat & Cara Menjalankan

### Prasyarat Database Test

Integration test API memakai database MySQL terpisah di port **`3308`** (bukan `:3306` milik development). Nyalakan container sebelum menjalankan test:

```bash
docker compose up -d mysql-test
```

Variabel koneksi test di `apps/api/tests/setup.ts` menggunakan:
- `TEST_URL`: `mysql://root:root@localhost:3308/maranatha_test`
- Script test di `apps/api/package.json` juga memuat `.env` dari root lewat flag `--env-file=../../.env`.

### Menjalankan Integration & Unit Test API

> **Penting**: Jalankan perintah `bun test` dari direktori **`apps/api`**, bukan dari root repo, karena `runMigrations()` mencari folder `./drizzle` relatif terhadap direktori kerja saat ini.

```bash
# Jalankan seluruh test API (unit + integration)
cd apps/api
bun test

# Jalankan satu file test tertentu
bun test tests/orders.test.ts

# Jalankan khusus folder unit test (jika sudah dibuat)
bun test tests/unit
```

### Menjalankan Typecheck & E2E Web (`apps/web`)

```bash
# Typecheck SvelteKit (di Bun, --filter diletakkan sebelum nama script)
bun run --filter web check

# E2E Playwright (pastikan api, web, dan mysql berjalan / memakai webServer config)
cd apps/web
bunx playwright test
```

---

## 3. Konvensi Penamaan & Struktur

- **`apps/api/tests/unit/*.test.ts`** — Unit test murni. Dilarang menyentuh database, jaringan, atau mengimpor `src/index.ts`.
- **`apps/api/tests/*.test.ts`** — Integration test API dengan `buildApp({ pool, env, uploads })` dan MySQL `:3308`.
- **`apps/web/e2e/*.spec.ts`** — E2E test browser menggunakan Playwright (menguji klik dan tampilan UI, bukan state internal).

---

## 4. Cara Menulis Test Baru

### Pola Integration Test API (`buildApp` + `app.request`)

Test API berjalan *in-process* (tanpa membuka port jaringan) dengan memanggil `buildApp({ pool, env, uploads }).request(...)`.

1. Gunakan `setupTestDb()` di `beforeAll` dan `teardownTestDb()` di `afterAll`.
2. Panggil `await resetToSeed()` di `beforeEach` (atau di awal test) jika test membaca atau mengubah data tabel agar tidak terpengaruh sisa test lain.
3. Palsukan sesi admin atau member dengan memanggil `adminToken(...)` / `memberToken(...)` langsung di header `cookie` tanpa harus lewat endpoint login di setiap test.

Contoh dari `apps/api/tests/admin-auth.test.ts`:

```ts
import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { setupTestDb, getTestPool, teardownTestDb } from "./setup";
import { buildApp } from "../src/app";
import { adminToken, ADMIN_COOKIE } from "../src/lib/auth";
import type { Env } from "../src/env";

let pool: ReturnType<typeof getTestPool>;

beforeAll(async () => {
  await setupTestDb();
  pool = getTestPool();
});

afterAll(async () => {
  await teardownTestDb();
});

const env: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

describe("admin auth", () => {
  test("protected endpoint 200 with valid cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/me", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminToken(env.adminSessionSecret)}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { role: string };
    expect(body.role).toBe("admin");
  });
});
```

Untuk test yang membutuhkan data bersih sebelum eksekusi, panggil `resetToSeed()`:

```ts
import { resetToSeed } from "./setup";

// Di dalam beforeEach atau awal test:
const demoMemberId = await resetToSeed();
```

---

## 5. Kontrak Error API

Setiap response error dari API **selalu** berbentuk JSON `{ error: "CODE" }` (dengan kode huruf kapital). Test harus memvalidasi status HTTP sekaligus nilai `body.error` persis seperti daftar berikut:

| Kode Error | Arti / Kondisi |
|---|---|
| `VALIDATION` | Payload JSON tidak lolos validasi skema Zod atau JSON tidak valid (`400`) |
| `NOT_FOUND` | Resource (produk, order) tidak ditemukan (`404`) |
| `UNAUTHORIZED` | Cookie sesi admin/member tidak ada atau tidak valid (`401`) |
| `WRONG_PASSWORD` | Password admin salah saat login (`401`) |
| `WRONG_CREDENTIALS` | Email atau password member salah saat login (`401`) |
| `EMAIL_TAKEN` | Email sudah terdaftar saat registrasi member (`409`) |
| `PRODUCT_UNAVAILABLE` | Produk tidak ditemukan atau `isActive = false` saat checkout (`400`) |
| `OUT_OF_STOCK` | Stok produk tidak mencukupi saat checkout atau approve (`409`) |
| `INVALID_STATE` | Transisi status order tidak valid, mis. approve/cancel order yang sudah `paid` (`409`) |
| `INVALID_CONTENT_TYPE` | Tipe file upload bukan `image/jpeg`, `image/png`, atau `image/webp` (`400`) |

---

## 6. Pemecahan Masalah Umum

1. **Migrasi tidak ditemukan saat `bun test`**
   - **Gejala**: Error karena folder `./drizzle` tidak ditemukan jika menjalankan `bun run test` dari root repo.
   - **Solusi**: Selalu jalankan test dari dalam folder `apps/api`: `cd apps/api && bun test`.

2. **`ER_ACCESS_DENIED` atau gagal konek ke MySQL `:3308`**
   - **Gejala**: Koneksi ke `mysql://root:root@localhost:3308/maranatha_test` ditolak.
   - **Solusi**: Pastikan container `mysql-test` sudah menyala dengan `docker compose up -d mysql-test` dan tunggu beberapa detik hingga MySQL siap menerima koneksi.

3. **Port `3308` bentrok**
   - **Gejala**: Docker gagal bind port `3308`.
   - **Solusi**: Hentikan service/container lain yang memakai port `3308`, atau periksa dengan `docker ps`.

4. **Test gagal karena data sisa dari file test lain (flaky / urutan eksekusi)**
   - **Gejala**: Contohnya pada `db.test.ts` (`Expected: 8, Received: 10`) ketika `admin-products.test.ts` berjalan lebih dulu dan menyisakan produk baru di database.
   - **Solusi**: Pastikan file test yang bergantung pada kondisi awal seed memanggil `await resetToSeed()` di `beforeAll` atau `beforeEach`.
