# Dokumen Teknis Modul 12 — Pengujian Otomatis

Nama/NIM   : Neila Faaizah Asynur / 105224028
Repositori : https://github.com/neilaasynur/ADuri-105224028 (branch `praktikum/modul-12`)

## 1. Strategi Pengujian
- **Tabel Fitur Inti:**

| Fitur Inti | Unit Test (Vitest) | Integration Test (DB Uji) | E2E Test (Playwright) | Skenario Negatif |
| :--- | :--- | :--- | :--- | :--- |
| Autentikasi & Matriks Akses | `lib/otorisasi.test.ts` (8 kasus `boleh()` untuk `PENGGUNA` & `ADMIN`) | — | `e2e/auth.setup.ts` (login via `/masuk`, simpan `storageState`) | Tanpa login `/dasbor` -> redirect `/masuk`; `PENGGUNA` `GET /api/v1/pengguna` -> `403` |
| Validasi & Pembuatan Item | `schema/skema.test.ts` (7 kasus batas & `strictObject`), `app/dasbor/actions.test.ts` (`buatItem` dengan mock) | `tests/integrasi/dal-item.test.ts` (`buatItemMilik` ke `produk_uji`) | `e2e/item.spec.ts` (tambah item di `/katalog/tambah`, tampil di `/katalog`) | `PENGGUNA` tanpa izin `item:buat` ditolak; field asing `pemilikId` ditolak |
| Pengelolaan & Anti-IDOR | `tests/api/item-idor.test.ts` (`PATCH /api/v1/item/[id]`), `app/dasbor/actions.test.ts` (`hapusItem`) | `tests/integrasi/dal-item.test.ts` (`daftarItemMilik`, `hapusItemMilik`) | `e2e/akses.spec.ts` | Tanpa login `PATCH /api/v1/item/9002` -> `401`; `pengguna1` `GET /api/v1/item/9002` -> `404` |

- **Alasan Pemilihan Lapisan:** Aturan validasi Zod dan matriks izin murni bersifat logika lokal sehingga paling cepat diuji di lapisan **unit**. Logika query kepemilikan Prisma di DAL (`lib/layanan/item.ts`) membutuhkan PostgreSQL nyata sehingga diuji di lapisan **integrasi** terhadap `produk_uji`. Alur login, *redirect* `proxy.ts`, dan *Async Server Component* dibuktikan di peramban nyata pada lapisan **E2E** (Playwright) karena Vitest belum mendukung *Async Server Component*.

## 2. Konfigurasi dan Data Uji
- **Project Vitest (`vitest.config.mts`):** Dipisahkan menjadi dua project: `unit` (tanpa DB) dan `integrasi` (`setupFiles: ["./tests/setup-integrasi.ts"]`, `fileParallelism: false`). `fileParallelism: false` wajib dipakai karena seluruh berkas uji integrasi berbagi satu basis data `produk_uji` yang di-reset di `beforeEach`; berjalan paralel akan menimbulkan *race condition* dan error *unique constraint*.
- **Basis Data Uji, Penjaga, Fixture, & Seed:**
  - `DATABASE_URL` pada `.env.test` mengarah ke database terpisah `produk_uji`.
  - `tests/setup-integrasi.ts` memeriksa `url.includes("_uji")` (menghentikan uji jika bukan DB uji) dan me-mock `"server-only"`.
  - `tests/fixture.ts` membuat akun sintetis `@uji.local` melalui `auth.api.signUpEmail` (sandi dari `SANDI_UJI`) lalu memperbarui `role` untuk `ADMIN`.
  - `prisma/seed-uji.ts` dijalankan via `tsx --conditions=react-server` (agar impor `"server-only"` pada `lib/prisma.ts` kompatibel di luar Next.js) dan menghasilkan 3 akun (`pengguna1`, `pengguna2`, `admin`) serta 2 item sintetis (ID `9001` milik `pengguna1`, ID `9002` milik `pengguna2`).
- **Playwright (`playwright.config.ts`):** Memuat `.env.test`, menjalankan `webServer: npm run build && npx next start -p 3100` agar tidak bentrok dengan server pengembangan, memakai project `setup` (`e2e/auth.setup.ts`) untuk menyimpan cookie ke `playwright/.auth/<akun>.json`, lalu menjalankan project `chromium` dengan `workers: 1`.

## 3. Hasil Vitest
- **`npm run test:unit`:** **5 test files passed, 27 tests passed (27/27)** (`lib/otorisasi.test.ts`: 8, `schema/skema.test.ts`: 7, `app/dasbor/actions.test.ts`: 5, `tests/eksternal/cuaca.test.ts`: 4, `tests/api/item-idor.test.ts`: 3).
- **`npm run test:integrasi`:** **1 test file passed, 3 tests passed (3/3)** (`tests/integrasi/dal-item.test.ts`).
- **Bukti Uji Berubah Merah Saat Kontrol Dirusak:**
  - **Unit (`docs/bukti/modul12-unit-gagal.txt`):** Saat `p` di `app/dasbor/actions.ts` diubah sementara menjadi `{ ...p, id: String(fd.get("pemilikId")) }`, uji `"pemilik diambil dari sesi, bukan dari formulir"` gagal (`Expected: { id: "u-admin", peran: "ADMIN" }`, `Received: { id: "u-2", peran: "ADMIN" }`).
  - **Integrasi (`docs/bukti/modul12-integrasi-gagal.txt`):** Saat `...cakupanItem(p)` dihapus sementara dari `hapusItemMilik` di `lib/layanan/item.ts`, uji `"menghapus item milik pengguna lain tidak menghapus apa pun"` gagal (`Expected: false`, `Received: true`).

## 4. Hasil Playwright
- **Keluaran `npx playwright test`:** **9 passed (45.2s)** — 3 uji `setup` (`pengguna1`, `pengguna2`, `admin`) dan 6 uji `chromium` (`e2e/akses.spec.ts`: 5, `e2e/item.spec.ts`: 1). Laporan HTML tersimpan di `playwright-report/`.
- **Tabel Skenario Akses Tidak Sah:**

| Skenario | Permintaan | Akun | Status Diharapkan | Status Aktual |
| :--- | :--- | :--- | :--- | :--- |
| Tanpa login (halaman) | `GET /dasbor` | Tanpa sesi (`cookies: []`) | Redirect ke `/masuk` | Redirect ke `/masuk` (lulus) |
| Tanpa login (API) | `PATCH /api/v1/item/9002` | Tanpa sesi (`cookies: []`) | `401` | `401` (lulus) |
| Peran salah | `GET /api/v1/pengguna` | `pengguna1` (`PENGGUNA`) | `403` (tanpa `@uji.local`) | `403` (lulus) |
| Objek milik pengguna lain | `GET /api/v1/item/9002` | `pengguna1` (item `pengguna2`) | `404` (tanpa judul item) | `404` (lulus) |
| Kontrol positif Admin | `GET /api/v1/pengguna` | `admin` (`ADMIN`) | `200` | `200` (lulus) |

## 5. Cakupan Kode dan Audit Dependensi
- **Laporan Cakupan (`npm run test:cakupan`):**
  - **All files:** `80.43%` Stmts | `61.11%` Branch | `77.77%` Funcs | `80.43%` Lines (lulus ambang `lines: 70, branches: 60`).
  - `schema/skema.ts`: `100%` Lines, `100%` Branch.
  - `lib/otorisasi.ts`: `100%` Lines, `50%` Branch (baris `20`: cabang `ADMIN` pada `cakupanItem` belum tersentuh unit test).
  - `app/dasbor/actions.ts`: `88%` Lines, `62.5%` Branch (baris `25, 30, 60`: cabang ID tidak valid dan item tidak ditemukan pada `hapusItem` serta gagal validasi Zod pada `buatItem`).
  - `lib/layanan/item.ts`: `40%` Lines, `100%` Branch (baris `8-24, 53`: `daftarItemPublik` memakai `"use cache"` Next.js dan `cariItem`).
- **Audit Dependensi (`docs/bukti/audit-modul-12.txt`):**
  - `npm audit --omit=dev --audit-level=high` melaporkan `4 high severity vulnerabilities` (`0 critical`) pada `effect <=3.22.0` (via `@prisma/config -> prisma`) dan `mysql2 <=3.24.6` (via `prisma`).
  - **Tindak lanjut:** Tidak menjalankan `npm audit fix --force` karena akan menurunkan paksa ke `prisma@6.19.3` (*breaking change* terhadap Prisma 7.x). Di runtime aplikasi, `mysql2` tidak digunakan (proyek memakai PostgreSQL `@prisma/adapter-pg`) dan `effect` hanya dipakai oleh CLI `@prisma/config`. Pembaruan akan dilakukan saat rilis patch Prisma 7.x tersedia melalui PR otomatis Dependabot.
- **Isi `.github/dependabot.yml`:**
  ```yaml
  version: 2
  updates:
    - package-ecosystem: "npm"
      directory: "/"
      schedule:
        interval: "weekly"
      open-pull-requests-limit: 5
  ```

## 6. Kendala dan Penyelesaian
1. `npm ci` awalnya gagal `EPERM: unlink ...\lightningcss.win32-x64-msvc.node` karena server `next dev` masih berjalan dan mengunci file biner tersebut; diselesaikan dengan menghentikan proses `next dev` terlebih dahulu.
2. Perintah `dotenv -e .env.test` bentrok dengan biner `dotenv` v18 yang memakai flag `-f`; diselesaikan dengan memanggil `dotenv-cli -e .env.test` pada skrip `db:uji`.
3. Skrip `prisma/seed-uji.ts` gagal impor `"server-only"` saat dijalankan langsung oleh `tsx`; diselesaikan dengan menambahkan flag `--conditions=react-server` pada `tsx`.
4. `skemaItem` yang diubah ke `z.strictObject` sempat menolak field internal React (`$ACTION_...`) pada `Object.fromEntries(formData)` di `app/katalog/actions.ts` dan `app/dasbor/actions.ts`; diselesaikan dengan membaca field yang diizinkan secara eksplisit dari `FormData`.

## 7. Catatan Pemanfaatan AI
- **Alat:** Antigravity (Gemini)
- **Perintah utama:** Membantu konfigurasi `vitest.config.mts`, `playwright.config.ts`, `.github/dependabot.yml`, penulisan unit/integration/E2E tests, `tests/fixture.ts`, `prisma/seed-uji.ts`, serta penyusunan dokumentasi.
- **Bagian yang digunakan:** Seluruh berkas konfigurasi dan uji baru pada Modul 12, penyesuaian `FormData` pada `app/dasbor/actions.ts` dan `app/katalog/actions.ts`, serta `z.strictObject` pada `schema/skema.ts`.
- **Cara memverifikasi:** Setiap uji buatan AI diverifikasi dengan menjalankannya langsung (`npm run test:unit`, `npm run test:integrasi`, `npm run test:cakupan`, `npx playwright test`), serta dibuktikan berubah merah saat kontrol kepemilikan di `app/dasbor/actions.ts` dan `lib/layanan/item.ts` dirusak sementara.
