# Dokumen Teknis Modul 9 — Konsumsi Layanan dan Pengujian API

**Nama/NIM** : Neila Faaizah Asynur / 105224028  
**Repositori** : https://github.com/neilaasynur/ADuri-105224028

---

## 1. Layanan Eksternal

- **Nama layanan**: Open-Meteo Weather Forecast API
- **URL dokumentasi**: https://open-meteo.com/en/docs
- **Data yang diambil**: Suhu udara terkini (`current.temperature_2m`, dalam °C) dan stempel waktu pengukuran (`current.time`) pada koordinat sekitar kebun durian ADuri di Kampar, Riau (`latitude=0.34`, `longitude=101.02`, `timezone=Asia/Jakarta`).
- **Ketentuan pemakaian**: Gratis untuk penggunaan nonkomersial tanpa kunci API; frekuensi permintaan dibatasi agar wajar dan tidak membebani layanan penyedia.
- **Nama environment variable (tanpa nilai rahasia)**:
  - `DATABASE_URL` — string koneksi PostgreSQL (pengembangan pada `.env`, basis data uji `produk_test` pada `.env.test`).
  - `CUACA_API_URL` — URL dasar endpoint Open-Meteo (`https://api.open-meteo.com/v1/forecast` pada `.env.local`, dan `https://api.open-meteo.invalid/v1/forecast` pada `.env.test`).
  - `CUACA_API_KEY` — disiapkan sebagai komentar cadangan apabila beralih ke layanan cuaca berkunci.

- **Isi `.env.example`**:
```env
# .env.example — Template environment variable
# Salin file ini menjadi .env.local lalu isi nilainya
# File ini AMAN untuk di-commit (tidak berisi nilai asli)

# Kunci enkripsi AES-256-GCM (WAJIB tepat 32 karakter)
ENCRYPTION_KEY=isi-dengan-32-karakter-acak-kamu

# Secret untuk HMAC integritas pesanan
HMAC_SECRET=isi-dengan-string-acak-panjang-untuk-hmac

# Akun Pengelola Kebun ADuri (Modul 5)
DEMO_EMAIL=
DEMO_KATA_SANDI=

# Basis Data PostgreSQL (Modul 6)
DATABASE_URL=

# Layanan Cuaca Eksternal (Modul 9)
CUACA_API_URL=
CUACA_API_KEY=
```

- **Timeout, Validasi, dan Fallback (`lib/eksternal/cuaca.ts` & `app/api/v1/cuaca/route.ts`)**:
  - **Proteksi server**: `import "server-only"` di baris pertama `lib/eksternal/cuaca.ts` mencegah modul terbawa ke bundel klien.
  - **Timeout**: `fetch(url, { signal: AbortSignal.timeout(3000) })` membatalkan permintaan setelah 3 detik (`TimeoutError`).
  - **Pemeriksaan status**: Memeriksa `res.ok`; jika gagal, mencatat `console.error("cuaca: status", res.status)` dan mengembalikan `null`.
  - **Validasi skema**: `skemaCuacaEksternal.safeParse(data)` (Zod) memverifikasi `{ current: { time: string, temperature_2m: number } }`; jika bentuk respons berubah, mencatat `console.error("cuaca: format respons berubah")` dan mengembalikan `null`.
  - **Fallback**: Fungsi `ambilCuaca()` tidak pernah melempar galat (`catch` mencatat `console.error("cuaca: gagal", namaGalat)` lalu mengembalikan `null`). Pada `GET /api/v1/cuaca`, nilai `null` dijawab `503 Service Unavailable` (`application/problem+json`) melalui helper `problem()`. Pada antarmuka `/katalog`, komponen `KartuCuaca` menampilkan peringatan amber `"Data suhu kebun belum tersedia. Katalog tetap dapat digunakan."`.

- **Keluaran `curl -i` kondisi `200` dan `503`**:

Kondisi normal (`200 OK`):
```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
cache-control: no-store
content-type: application/json
Date: Tue, 08 Dec 2026 15:54:46 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"suhuC":26.9,"waktu":"2026-12-09T22:45"}
```

Kondisi layanan gagal (`CUACA_API_URL` diarahkan sementara ke `https://api.open-meteo.invalid/v1/forecast`, status `503`):
```http
HTTP/1.1 503 Service Unavailable
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
content-type: application/problem+json
Date: Tue, 08 Dec 2026 15:55:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"type":"https://aduri.id/probs/service-unavailable","title":"Service Unavailable","status":503,"detail":"Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.","instance":"/api/v1/cuaca"}
```
Log server saat kondisi `503`:
```text
cuaca: gagal TypeError
```

---

## 2. Strategi Cache

- **Isi `next.config.ts`**:
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
```

- **Tabel Pemisahan Data (Bersama vs Per Pengguna)**:

| Data | Lokasi Implementasi | Jenis Data | Strategi Cache & `cacheLife` | Tag | Fungsi Pembatalan |
|---|---|---|---|---|---|
| Daftar katalog varietas `Item` | `lib/layanan/item.ts` (`daftarItemPublik`) | Data bersama (sama untuk semua pengunjung) | `"use cache"`, `cacheLife("hours")` | `"item"` | `revalidateTag("item", "max")` pada `POST`, `PATCH`, `DELETE` Route Handler |
| Suhu sekitar kebun terkini | `lib/eksternal/cuaca.ts`, `components/KartuCuaca.tsx`, `app/api/v1/cuaca/route.ts` | Data real-time dinamis (tidak di-cache) | Tanpa `"use cache"`; dibungkus `<Suspense>` di `/katalog` dan `Cache-Control: no-store` di API | – | – |
| Sesi masuk pengelola & data pesanan pengguna | `lib/sesi.ts` / formulir pesanan | Data per pengguna | Tidak masuk cache bersama | – | – |

- **Hasil Pengamatan Waktu `"Data diambil pukul ... WIB"` Sebelum dan Sesudah `PATCH`**:
  1. Muat ulang ke-1 sampai ke-3 sebelum `PATCH`: `Data diambil pukul 08.11.02 WIB` (tetap sama di setiap muat ulang; `Durian Tembaga Kampar` berstatus `Habis`).
  2. Mutasi `PATCH /api/v1/item/1` lewat `curl.exe`:
     - `curl.exe -i -X PATCH http://localhost:3000/api/v1/item/1 -H "Content-Type: application/json" -d '{\"tersedia\":false}'` → `HTTP/1.1 200 OK` (`"tersedia":false`), lalu muat ulang menampilkan `Data diambil pukul 08.12.24 WIB`.
     - Dilanjutkan `PATCH` mengembalikan `"tersedia":true` → `HTTP/1.1 200 OK`.
  3. Muat ulang ke-1 setelah `PATCH` (stale): masih menampilkan data dan stempel waktu cache sebelumnya (`08.11.02 WIB` / `08.12.24 WIB`) karena semantik *stale-while-revalidate* dari `revalidateTag("item", "max")`.
  4. Muat ulang ke-2 setelah `PATCH` (terbarui): menampilkan `Data diambil pukul 08.13.23 WIB` dan status `Durian Tembaga Kampar` kembali `Tersedia`.

![Pengamatan cache sebelum PATCH](./image/modul-09/cache-sebelum-patch.jpg)
![Mutasi PATCH melalui curl.exe](./image/modul-09/cache-curl-patch.jpg)
![Pengamatan cache setelah PATCH dan muat ulang kedua](./image/modul-09/cache-sesudah-patch.jpg)

---

## 3. Kondisi Antarmuka

1. **Kondisi Memuat (`app/katalog/loading.tsx`)** — kerangka skeleton `<main aria-busy="true">` dengan grid kartu `animate-pulse`:
   ![Kondisi memuat pada app/katalog/loading.tsx](./image/modul-09/kondisi-memuat.jpg)
2. **Kondisi Sebagian (`components/KartuCuaca.tsx` saat cuaca gagal)** — katalog tetap tampil normal dengan kotak peringatan amber `"Data suhu kebun belum tersedia. Katalog tetap dapat digunakan."`:
   ![Kondisi sebagian saat layanan cuaca gagal](./image/modul-09/kondisi-sebagian-a.jpg)
3. **Kondisi Galat (`app/katalog/error.tsx`) & Pemulihan `"Coba lagi"`** — tampilan `"Katalog gagal dimuat"` (`role="alert"`) dan pemulihan saat tombol `"Coba lagi"` ditekan:
   ![Kondisi galat pada error.tsx](./image/modul-09/kondisi-galat-b.jpg)
   ![Kondisi pulih setelah menekan tombol Coba lagi](./image/modul-09/kondisi-pulih-c.jpg)

---

## 4. Pengujian API

- **Tabel Endpoint, Skenario, Status Harapan (`docs/api/openapi.yaml`), dan Hasil (`npm run test:run`)**:

| No | Endpoint | Skenario Uji | Berkas Uji | Status Harapan (OpenAPI) | Hasil |
|---|---|---|---|---|---|
| 1 | `GET /api/v1/item` | Mengambil daftar item beserta metadata paginasi | `tests/api/item.test.ts` | `200` | Lulus |
| 2 | `GET /api/v1/item` | Menolak parameter kueri `kategori` tidak valid | `tests/api/item.test.ts` | `400` (`application/problem+json`) | Lulus |
| 3 | `POST /api/v1/item` | Menambah item baru, header `Location`, memanggil `revalidateTag("item", "max")` | `tests/api/item.test.ts` | `201` | Lulus |
| 4 | `POST /api/v1/item` | Menolak body JSON rusak | `tests/api/item.test.ts` | `400` (`application/problem+json`) | Lulus |
| 5 | `POST /api/v1/item` | Menolak `judul` kosong | `tests/api/item.test.ts` | `422` (`application/problem+json`) | Lulus |
| 6 | `POST /api/v1/item` | Menolak `kategori` di luar enum (`"energi"`) | `tests/api/item.test.ts` | `422` (`application/problem+json`) | Lulus |
| 7 | `POST /api/v1/item` | Menolak `judul` duplikat | `tests/api/item.test.ts` | `409` (`application/problem+json`) | Lulus |
| 8 | `GET /api/v1/item/{id}` | Mengambil detail item yang ada | `tests/api/item-id.test.ts` | `200` | Lulus |
| 9 | `GET /api/v1/item/{id}` | Menolak parameter `id` bukan angka | `tests/api/item-id.test.ts` | `400` (`application/problem+json`) | Lulus |
| 10 | `GET /api/v1/item/{id}` | Item tidak ditemukan (`999999`) | `tests/api/item-id.test.ts` | `404` (`application/problem+json`) | Lulus |
| 11 | `PATCH /api/v1/item/{id}` | Memperbarui field `tersedia` dan memanggil `revalidateTag("item", "max")` | `tests/api/item-id.test.ts` | `200` | Lulus |
| 12 | `PATCH /api/v1/item/{id}` | Menolak `judul` kosong tanpa membatalkan cache | `tests/api/item-id.test.ts` | `422` (`application/problem+json`) | Lulus |
| 13 | `DELETE /api/v1/item/{id}` | Menghapus item (`204`, memanggil `revalidateTag`), lalu `GET` (`404`), serta `DELETE` id tidak ada (`404`) | `tests/api/item-id.test.ts` | `204` / `404` | Lulus |
| 14 | `ambilCuaca()` (eksternal) | Respons valid Open-Meteo mengembalikan `{ suhuC, waktu }` dengan koordinat `0.34, 101.02` | `tests/eksternal/cuaca.test.ts` | `{ suhuC, waktu }` | Lulus |
| 15 | `ambilCuaca()` (eksternal) | Layanan membalas status `503` | `tests/eksternal/cuaca.test.ts` | `null` | Lulus |
| 16 | `ambilCuaca()` (eksternal) | Format respons JSON berubah | `tests/eksternal/cuaca.test.ts` | `null` | Lulus |
| 17 | `ambilCuaca()` (eksternal) | Waktu tunggu habis (`TimeoutError`) | `tests/eksternal/cuaca.test.ts` | `null` | Lulus |
| 18 | `GET /api/v1/cuaca` | Data cuaca tersedia dengan `Cache-Control: no-store` | `tests/api/cuaca.test.ts` | `200` | Lulus |
| 19 | `GET /api/v1/cuaca` | Layanan cuaca gagal (`ambilCuaca` mengembalikan `null`) | `tests/api/cuaca.test.ts` | `503` (`application/problem+json`) | Lulus |

- **Keluaran `npm run test:run`**:
```text
 RUN  v5.0.3 D:/Kuliah/Semester 5/projek-web

 ✓ tests/api/item.test.ts (7 tests) 369ms
 ✓ tests/api/item-id.test.ts (6 tests) 293ms
 ✓ tests/eksternal/cuaca.test.ts (4 tests) 38ms
 ✓ tests/api/cuaca.test.ts (2 tests) 11ms

 Test Files  4 passed (4)
      Tests  19 passed (19)
   Start at  08:06:53
   Duration  2.14s (tests 44%, import 43%, transform 11%, worker 1%)
```

- **Keluaran `npx @redocly/cli lint docs/api/openapi.yaml`**:
```text
validating docs\api\openapi.yaml...
[1] docs\api\openapi.yaml:209:7 at #/paths/~1cuaca/get/responses

Operation must have at least one `4XX` response.

docs\api\openapi.yaml: validated in 70ms

Woohoo! Your API description is valid. 🎉
You have 1 warning.
```

- **Tautan Koleksi Postman yang Diperbarui**:
  - [docs/api/postman-collection.json](../api/postman-collection.json) (koleksi Postman v2.1 berisi 6 endpoint Modul 8 serta `GET /api/v1/cuaca` Modul 9, selaras dengan `docs/api/openapi.yaml`; pengujian manual langsung juga diverifikasi menggunakan `curl.exe`).

- **Bukti Uji Mutasi (Sebelum dan Sesudah Dikembalikan)**:
  - Ketika status pada `problemValidasi` di `lib/problem-details.ts` diubah sementara dari `422` menjadi `400`, `npm run test:run` gagal pada 3 uji validasi (`judul kosong`, `kategori di luar pilihan`, dan `PATCH 422 untuk judul kosong tanpa membatalkan cache`):
```text
AssertionError: expected 400 to be 422 // Object.is equality

- Expected
+ Received

- 422
+ 400

Test Files  2 failed | 2 passed (4)
Tests  3 failed | 16 passed (19)
```
  - Setelah dikembalikan ke `422`, `npm run test:run` kembali lulus seluruhnya (`Test Files 4 passed (4)`, `Tests 19 passed (19)`).

---

## 5. Keputusan Teknis

1. **Pemilihan profil `cacheLife("hours")` pada `daftarItemPublik()`**:
   - Daftar varietas durian di kebun ADuri bersifat data bersama (sama untuk seluruh pengunjung) dan jarang berubah. Profil `"hours"` (stale 5 menit, revalidate 1 jam, expire 1 hari) mengurangi kueri berulang ke PostgreSQL tanpa membuat data terlalu lama kedaluwarsa.
2. **Pemilihan `revalidateTag("item", "max")` dan bukan `{ expire: 0 }` atau `updateTag`**:
   - Mutasi melalui API berada di Route Handler (`app/api/v1/item/route.ts` dan `app/api/v1/item/[id]/route.ts`), sedangkan `updateTag` hanya tersedia pada Server Action.
   - Profil `"max"` memakai semantik *stale-while-revalidate*: permintaan pertama setelah `PATCH`/`POST`/`DELETE` tetap menerima respons cepat dari salinan cache lama sambil meregenerasi cache baru di latar belakang, sehingga tidak memblokir pengguna saat regenerasi berlangsung (berbeda dengan `{ expire: 0 }` yang langsung menghapus cache dan memaksa permintaan berikutnya menunggu kueri baru secara sinkron).
3. **Teknik Tiruan (*Mocking*) yang Dipakai**:
   - `vi.stubGlobal("fetch", vi.fn(...))` (dengan `unstubGlobals: true` di `vitest.config.mts`) dipakai pada `tests/eksternal/cuaca.test.ts` agar 4 skenario `ambilCuaca()` (200, 503, format berubah, timeout) dapat diuji tanpa ketergantungan jaringan ke Open-Meteo.
   - `vi.mock("@/lib/eksternal/cuaca")` dipakai pada `tests/api/cuaca.test.ts` untuk mengisolasi Route Handler `GET /api/v1/cuaca` dari implementasi adapter cuaca.
   - `vi.mock("next/cache")` dipakai pada `tests/api/item.test.ts` dan `tests/api/item-id.test.ts` karena `revalidateTag`, `cacheLife`, dan `cacheTag` membutuhkan konteks runtime Next.js, sekaligus untuk memverifikasi bahwa `revalidateTag("item", "max")` hanya dipanggil saat mutasi berhasil.
   - `vi.mock("server-only", () => ({}))` dipakai pada berkas uji karena paket `server-only` melempar galat apabila diimpor di luar lingkungan server Next.js.

---

## 6. Kendala dan Penyelesaian

- **Penyelarasan kategori dan domain ADuri**: Pada awal sesi, skema Prisma, OpenAPI, validasi Zod, dan komponen formulir masih memuat kategori contoh modul (`energi`, `lingkungan`, `kampus`) serta teks/koordinat cuaca kampus Jakarta. Diselesaikan dengan menghapus ketiga kategori tersebut (menyisakan `lokal`, `unggulan`, `premium`) dan menyesuaikan `ambilCuaca()` ke koordinat Kampar, Riau (`0.34, 101.02`) serta label kebun pada `KartuCuaca`.
- **`NextRequest` pada pengujian Route Handler**: Handler Modul 8 membaca `request.nextUrl.pathname` dan `request.nextUrl.searchParams`, sehingga berkas uji menggunakan `new NextRequest(...)` dari `next/server` alih-alih `new Request(...)` polos.
- **Relasi `onDelete: Restrict` pada `Ulasan`**: Pembersihan basis data uji `produk_test` di `beforeEach` menjalankan `await prisma.ulasan.deleteMany()` sebelum `await prisma.item.deleteMany()` agar tidak terbentur constraint foreign key.
- **Pemahaman alur eksekusi Node.js, *Cache Components*, dan struktur kode**: Memerlukan waktu adaptasi untuk memahami cara kerja runtime Node.js pada Route Handler Next.js 16 (termasuk pemisahan kode server `server-only`, perilaku *stale-while-revalidate* pada `revalidateTag`, serta cara kerja *mocking* di Vitest) secara menyeluruh di luar jam praktikum. Diselesaikan dengan menelusuri alur kode baris per baris bersama dokumen modul dan memverifikasi langsung perilaku setiap endpoint melalui `curl` serta uji otomatis Vitest.

---

## 7. Catatan Pemanfaatan AI

- **Alat**: Antigravity (model Gemini 4 Hydrogen (Medium)).
- **Ringkasan prompt yang digunakan per bagian**:
  - *Eksplorasi & Penyesuaian Domain*: Memeriksa struktur proyek (`package.json`, `next.config.ts`, `prisma/schema.prisma`, `docs/api/openapi.yaml`, `lib/problem-details.ts`), memastikan branch `praktikum/modul-09`, dan menghapus kategori `energi`, `lingkungan`, `kampus`.
  - *Persiapan*: Memeriksa `npx tsc --noEmit`, memasang `dotenv-cli`, membuat basis data uji `produk_test` di PostgreSQL lokal, menyiapkan `.env.test`, menambahkan skrip `db:test`, dan menerapkan migrasi Prisma.
  - *Bagian 1*: Menambahkan `CUACA_API_URL` ke `.env.local` & `.env.example`, membuat `lib/eksternal/cuaca.ts` dan `app/api/v1/cuaca/route.ts`, memperbarui `docs/api/openapi.yaml`, serta menguji respons `200`/`503` dengan `curl`.
  - *Bagian 2*: Membuat `lib/layanan/item.ts` (`"use cache"`, `cacheLife("hours")`, `cacheTag("item")`), memperbarui `app/katalog/page.tsx`, serta menambahkan `revalidateTag("item", "max")` pada `POST`, `PATCH`, dan `DELETE`.
  - *Bagian 3 & Penyesuaian Proyek*: Membuat `components/KartuCuaca.tsx`, membungkusnya dengan `<Suspense>` di `app/katalog/page.tsx`, memperbarui `app/katalog/loading.tsx`, membuat `app/katalog/error.tsx`, lalu menyelaraskan koordinat & label cuaca ke kebun durian ADuri (Kampar, Riau).
  - *Bagian 4*: Memperbarui `vitest.config.mts` dan `package.json` (`test:run`), serta menulis `tests/api/item.test.ts` dan `tests/api/item-id.test.ts` terhadap `produk_test`.
  - *Bagian 5 & Dokumen Teknis*: Menulis `tests/eksternal/cuaca.test.ts` dan `tests/api/cuaca.test.ts`, menjalankan uji mutasi (`422`→`400`→`422`), memverifikasi seluruh pengujian dan lint, serta menyusun kerangka `docs/praktikum/modul-09.md`.
- **Cara memverifikasi**: Seluruh kode dan hasil keluaran diverifikasi langsung melalui eksekusi `npm run test:run` (19/19 uji lulus), `npx tsc --noEmit`, `npm run lint`, `npx @redocly/cli lint docs/api/openapi.yaml`, pengujian `curl` langsung untuk respons `200` dan `503`, serta uji mutasi pada `lib/problem-details.ts`.
