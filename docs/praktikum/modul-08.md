# Dokumen Teknis Modul 8 — RESTful API dengan Route Handlers

**Nama / NIM** : Neila Faaizah Asynur / 105224028  
**Repositori** : [https://github.com/neilaasynur/ADuri-105224028/tree/praktikum/modul-08](https://github.com/neilaasynur/ADuri-105224028/tree/praktikum/modul-08)

---

## 1. Daftar Endpoint

API v1 mengelola resource utama **`Item`** (varietas durian/produk katalog) dan resource berelasi **`Ulasan`** di bawah prefiks `/api/v1`. Metode `PUT` tidak diimplementasikan (otomatis dijawab `405 Method Not Allowed` oleh Next.js).

| No | Metode | Path | Kebutuhan yang Dilayani | Kode Status |
|---|---|---|---|---|
| 1 | `GET` | `/api/v1/item` | Mengambil daftar koleksi `Item` dengan paginasi (`halaman`, `batas`) serta filter `kategori`, `tersedia`, dan `cari` | `200`, `400`, `500` |
| 2 | `POST` | `/api/v1/item` | Menambahkan `Item` baru ke basis data dengan header `Location` | `201`, `400`, `409`, `422`, `500` |
| 3 | `GET` | `/api/v1/item/{id}` | Mengambil detail satu `Item` beserta daftar `ulasan` terkait | `200`, `400`, `404`, `500` |
| 4 | `PATCH` | `/api/v1/item/{id}` | Memperbarui sebagian field `Item` (minimal satu field) | `200`, `400`, `404`, `409`, `422`, `500` |
| 5 | `DELETE` | `/api/v1/item/{id}` | Menghapus `Item` berdasarkan `id` (menolak jika masih ada relasi `Ulasan`) | `204`, `400`, `404`, `409`, `500` |
| 6 | `GET` | `/api/v1/item/{id}/ulasan` | Mengambil daftar `Ulasan` milik `Item` tertentu | `200`, `400`, `404`, `500` |

> Catatan: Berkas `docs/kebutuhan.md` belum tersedia di repositori pada saat penyusunan dokumen ini, sehingga pemetaan kebutuhan dituliskan berdasarkan deskripsi fungsional modul dan fitur katalog yang berjalan.

---

## 2. Implementasi Route Handler dan Validasi

### a. Struktur Folder `app/api/v1` dan Helper Problem Details
- `app/api/v1/item/route.ts` — mengekspor handler `GET` (koleksi dengan `prisma.$transaction([findMany, count])`) dan `POST` (`create` dengan status `201` dan header `Location`).
- `app/api/v1/item/[id]/route.ts` — mengekspor handler `GET` (detail + `include: { ulasan }`), `PATCH` (pembaruan parsial), dan `DELETE` (hapus item, `204` tanpa body). Parameter `params` didefinisikan sebagai `Promise<{ id: string }>` dan di-*await* sesuai konvensi Next.js 16.
- `app/api/v1/item/[id]/ulasan/route.ts` — mengekspor handler `GET` untuk mengambil relasi `Ulasan` berdasarkan `itemId`.
- `lib/problem-details.ts` — berisi helper RFC 9457 (`Content-Type: application/problem+json`):
  - `problem(status, title, opsi)` (alias `problemResponse`): membentuk objek Problem Details standar (`type`, `title`, `status`, `detail`, `instance` opsional, dan ekstensi).
  - `bacaJson(request, instance)`: mem-parsing body JSON dan mengembalikan `400 Bad Request` apabila JSON rusak atau bukan objek JSON.
  - `problemValidasi(error, instance)`: memetakan `z.ZodError` via `z.flattenError()` ke status `422 Unprocessable Entity` dengan `errors` per field dan `formErrors`.
  - `bacaIdParam(params, instance)`: meng-*await* `params` dan memvalidasi `id` melalui `skemaIdParam`; mengembalikan `400 Bad Request` jika tidak valid.

### b. Skema Zod (`lib/validasi-api.ts`)
Skema API dipisahkan di `lib/validasi-api.ts` sambil tetap memanfaatkan aturan dari `schema/skema.ts` (`skemaItem`) agar formulir dan Server Actions Modul 5–6 tidak terganggu:
- **Parameter Path (`skemaIdParam`)**: `id` divalidasi dengan `z.coerce.number().int().positive()` sesuai tipe `Int` pada `Item.id`.
- **Parameter Kueri (`skemaKueriItem`)**: `halaman` (int ≥ 1, default `1`), `batas` (int 1..50, default `10`), `kategori` (`enum` 6 nilai: `lokal`, `unggulan`, `premium`, `energi`, `lingkungan`, `kampus`), `tersedia` (`z.stringbool().optional()`), dan `cari` (`string` 1..80 karakter, opsional).
- **Body POST (`skemaBuatItemApi`)**: mengambil `judul`, `kategori`, `deskripsi`, `tersedia` (default `true`) dari `skemaItem.pick(...)` tanpa `harga`, ditambah `gambar` (`string | null | undefined`).
- **Body PATCH (`skemaUbahItemApi`)**: seluruh field opsional (`tersedia` tanpa `.default(true)` agar tidak menimpa nilai lama) dengan `.refine()` yang menolak body kosong `{}` (wajib minimal satu field diisi).

### c. Aturan Pemetaan Hasil ke Kode Status
- **`400 Bad Request`**: parameter path `id` bukan bilangan bulat positif, parameter kueri melanggar batas/tipe (misal `batas=100`), atau body JSON rusak / bukan objek JSON.
- **`404 Not Found`**: `Item` dengan `id` tersebut tidak ditemukan pada `findUnique`, atau Prisma melempar `PrismaClientKnownRequestError` kode `P2025` pada `update`/`delete`.
- **`409 Conflict`**: pelanggaran constraint unik `judul` (`P2002`) pada `POST`/`PATCH`, atau penghapusan `Item` yang masih memiliki `Ulasan` (`P2003` pada `Ulasan_itemId_fkey` karena aturan `onDelete: Restrict`).
- **`422 Unprocessable Entity`**: sintaks JSON valid tetapi isi payload gagal validasi Zod (field tidak memenuhi panjang/enum atau body `PATCH` kosong `{}`).

---

## 3. Format Galat Problem Details

Semua respons galat mengembalikan `Content-Type: application/problem+json` sesuai RFC 9457. Berikut contoh hasil pengujian aktual dari endpoint:

### 400 Bad Request (Parameter ID tidak valid / kueri invalid)
```http
HTTP/1.1 400 Bad Request
Content-Type: application/problem+json

{
  "type": "https://aduri.id/probs/bad-request",
  "title": "Bad Request",
  "status": 400,
  "detail": "Parameter id harus berupa bilangan bulat positif.",
  "instance": "/api/v1/item/abc",
  "errors": {
    "id": ["ID harus berupa angka bilangan bulat"]
  }
}
```

### 404 Not Found (Resource tidak ditemukan)
```http
HTTP/1.1 404 Not Found
Content-Type: application/problem+json

{
  "type": "https://aduri.id/probs/not-found",
  "title": "Not Found",
  "status": 404,
  "detail": "Item dengan ID 99999 tidak ditemukan.",
  "instance": "/api/v1/item/99999"
}
```

### 409 Conflict (Duplikat unik `P2002` / Relasi `onDelete: Restrict` `P2003`)
```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json

{
  "type": "https://aduri.id/probs/conflict",
  "title": "Conflict",
  "status": 409,
  "detail": "Item tidak dapat dihapus karena masih memiliki ulasan terkait (onDelete: Restrict).",
  "instance": "/api/v1/item/1"
}
```

### 422 Unprocessable Entity (Validasi isi Zod gagal)
```http
HTTP/1.1 422 Unprocessable Entity
Content-Type: application/problem+json

{
  "type": "https://aduri.id/probs/validation-error",
  "title": "Unprocessable Entity",
  "status": 422,
  "detail": "Data yang dikirim tidak lolos validasi.",
  "instance": "/api/v1/item",
  "errors": {
    "judul": ["Judul/nama varietas minimal 3 karakter"],
    "kategori": ["Pilih salah satu kategori varietas"],
    "deskripsi": ["Deskripsi rasa & panen minimal 10 karakter"]
  }
}
```

---

## 4. Spesifikasi OpenAPI

- **Berkas Spesifikasi**: [docs/api/openapi.yaml](../api/openapi.yaml) (`openapi: 3.1.0`, `servers: http://localhost:3000/api/v1`, `security: []`).
- **Keluaran `npx @redocly/cli lint docs/api/openapi.yaml`**:
  ```text
  validating docs\api\openapi.yaml...
  docs\api\openapi.yaml: validated in 46ms

  Woohoo! Your API description is valid. 🎉
  ```
  ![Hasil Redocly Lint OpenAPI Valid](./image/modul-08/redocly-lint-valid.jpg)
- **Selisih & Perbaikan yang Dilakukan**:
  1. Pada lint awal terdapat 2 peringatan: `info-license` (belum ada field `license`) dan `no-server-example.com` (penggunaan `http://localhost:3000/api/v1`). Diperbaiki dengan menambahkan `license` (`MIT`) di `docs/api/openapi.yaml` serta konfigurasi [redocly.yaml](../../redocly.yaml) (`no-server-example.com: off`), sehingga lint ulang lulus bersih tanpa galat maupun peringatan.
  2. Penamaan berkas helper mengikuti struktur repositori aktual (`lib/problem-details.ts` dan `lib/validasi-api.ts`) agar konsisten dengan modul sebelumnya.
  3. `Kategori` pada `openapi.yaml` disamakan dengan `prisma/schema.prisma` (`lokal`, `unggulan`, `premium`, `energi`, `lingkungan`, `kampus`).
  4. Field nullable `gambar` pada `Item` ditulis menggunakan sintaks OpenAPI 3.1 (`type: ["string", "null"]`), dan `UpdateItemInput` menambahkan `minProperties: 1` sesuai `.refine()` pada `skemaUbahItemApi`.
  5. Filter tambahan `tersedia` dan `cari` pada `GET /item` dicantumkan dalam `parameters` agar kontrak OpenAPI sama persis dengan implementasi handler.

---

## 5. Hasil Pengujian Manual

Pengujian dijalankan terhadap server lokal (`http://localhost:3099/api/v1`) dengan basis data PostgreSQL dummy lokal. Item dummy sementara yang dibuat pada `TC-04` (ID `9`) langsung dihapus kembali pada `TC-15`.

### a. Tabel 15 Kasus Uji HTTP (`curl` / PowerShell `Invoke-WebRequest`)

| No | Permintaan | Status Harapan | Status Aktual | Lulus / Gagal |
|---|---|---|---|---|
| `TC-01` | `GET /api/v1/item?halaman=1&batas=2` | `200` | `200` (`application/json`, `meta` lengkap) | Lulus |
| `TC-02` | `GET /api/v1/item?kategori=unggulan&tersedia=true&cari=kampar` | `200` | `200` (`application/json`) | Lulus |
| `TC-03` | `GET /api/v1/item?batas=100` | `400` | `400` (`application/problem+json`) | Lulus |
| `TC-04` | `POST /api/v1/item` (data dummy baru valid) | `201` + `Location` | `201`, `Location: /api/v1/item/9` | Lulus |
| `TC-05` | `POST /api/v1/item` (duplikat `judul` `"Durian Tembaga Kampar"`) | `409` | `409` (`application/problem+json`) | Lulus |
| `TC-06` | `POST /api/v1/item` (JSON rusak `'{"judul":"Rusak"'`) | `400` | `400` (`application/problem+json`) | Lulus |
| `TC-07` | `POST /api/v1/item` (`judul`, `kategori`, `deskripsi` invalid) | `422` | `422` (`application/problem+json`) | Lulus |
| `TC-08` | `GET /api/v1/item/1` | `200` | `200` (`application/json`, menyertakan `ulasan`) | Lulus |
| `TC-09` | `GET /api/v1/item/abc` | `400` | `400` (`application/problem+json`) | Lulus |
| `TC-10` | `GET /api/v1/item/99999` | `404` | `404` (`application/problem+json`) | Lulus |
| `TC-11` | `GET /api/v1/item/1/ulasan` | `200` | `200` (`application/json`, `{ item, data, meta }`) | Lulus |
| `TC-12` | `PATCH /api/v1/item/9` (`{"tersedia":false}`) | `200` | `200` (`tersedia` terbarui menjadi `false`) | Lulus |
| `TC-13` | `PATCH /api/v1/item/9` (`{}`) | `422` | `422` (`application/problem+json`) | Lulus |
| `TC-14` | `DELETE /api/v1/item/1` (masih memiliki ulasan) | `409` | `409` (`application/problem+json`, `P2003`) | Lulus |
| `TC-15` | `DELETE /api/v1/item/9` (item dummy tanpa ulasan) | `204` | `204` (body kosong 0 byte) | Lulus |

**Persentase kasus lulus**: **15 / 15 (100%)** — melampaui target minimal 90%.

### b. Cuplikan Keluaran Pengujian Nyata
```text
[TC-04] STATUS=201 CT=application/json LOC=/api/v1/item/9 LEN=214
[TC-05] STATUS=409 CT=application/problem+json BODY={"type":"https://aduri.id/probs/conflict","title":"Conflict","status":409,"detail":"Judul item sudah terdaftar.","instance":"/api/v1/item","errors":{"judul":["Judul item sudah terdaftar"]}}
[TC-06] STATUS=400 CT=application/problem+json BODY={"type":"https://aduri.id/probs/bad-request","title":"Bad Request","status":400,"detail":"Body permintaan bukan JSON yang valid atau rusak.","instance":"/api/v1/item"}
[TC-13] STATUS=422 CT=application/problem+json BODY={"type":"https://aduri.id/probs/validation-error","title":"Unprocessable Entity","status":422,"detail":"Data yang dikirim tidak lolos validasi.","instance":"/api/v1/item/9","errors":{},"formErrors":["Minimal satu field harus diisi untuk pembaruan"]}
[TC-14] STATUS=409 CT=application/problem+json BODY={"type":"https://aduri.id/probs/conflict","title":"Conflict","status":409,"detail":"Item tidak dapat dihapus karena masih memiliki ulasan terkait (onDelete: Restrict).","instance":"/api/v1/item/1"}
[TC-15] STATUS=204 CT= LOC= LEN=0
```

> Catatan: 6 skenario uji klien grafis (Bruno / Thunder Client) juga telah disiapkan pada alur `GET /item`, `POST /item`, `GET /item/{{itemId}}`, `PATCH /item/{{itemId}}`, `GET /item/1/ulasan`, dan `DELETE /item/{{itemId}}`, namun eksekusi GUI Bruno/Thunder Client belum dijalankan pada sesi ini.

---

## 6. Keputusan Teknis dan Kendala

1. **Pemilihan `400 Bad Request` vs `422 Unprocessable Content`**:
   - Merujuk pada **RFC 9110** dan **RFC 9457**, `400` digunakan ketika *sintaks* atau *struktur* permintaan rusak (JSON tidak dapat di-parse, bukan objek JSON, atau parameter path/kueri tidak sesuai format dasar seperti `id=abc` dan `batas=100`).
   - `422` digunakan ketika sintaks JSON sudah sah, tetapi *semantik/isi* data melanggar aturan bisnis/validasi Zod (misal `judul` < 3 karakter, `kategori` di luar enum, atau body `PATCH` kosong `{}`).
2. **Penanganan `409 Conflict` pada `DELETE`**:
   - Skema Prisma menetapkan relasi `Ulasan.item` dengan `onDelete: Restrict`. Ketika `DELETE /api/v1/item/{id}` dipanggil pada item yang masih memiliki ulasan (seperti item ID `1`), basis data menolak penghapusan dengan galat FK `P2003`. Handler memetakan `P2003` menjadi `409 Conflict` agar data relasi tidak terhapus diam-diam dan klien mendapat penjelasan yang jelas sesuai RFC 9457.
3. **Batas Maksimum Paginasi (`batas <= 50`)**:
   - `skemaKueriItem` membatasi `batas` maksimal `50` item per permintaan agar satu panggilan API dengan nilai besar (misal `batas=1000000`) tidak membebani kueri PostgreSQL maupun memori server.
4. **Struktur Path `/api/v1` dan Tanpa `PUT`**:
   - Seluruh endpoint ditempatkan di `app/api/v1/item/...` untuk memisahkan kontrak API berversi dari rute halaman UI `/katalog`. `PUT` sengaja tidak diekspor sehingga Next.js otomatis mengembalikan `405 Method Not Allowed`.
5. **Kendala yang Ditemui dan Penyelesaiannya**:
   - `lib/generated/prisma/enums.ts` sempat tertinggal hanya memuat 3 nilai enum (`lokal`, `unggulan`, `premium`) sementara `prisma/schema.prisma` telah memiliki 6 nilai (`+ energi, lingkungan, kampus`), sehingga muncul galat tipe `TS2322` pada `route.ts`. Diselesaikan dengan menjalankan `prisma generate` hingga `npx tsc --noEmit` dan `npm run lint` lulus tanpa galat.
   - Redocly lint awal memunculkan 2 peringatan (`info-license` dan `no-server-example.com`), dan diselesaikan dengan menambahkan `license` pada `openapi.yaml` serta berkas `redocly.yaml`.

---

## 7. Catatan Pemanfaatan AI

- **Alat yang digunakan**: Asisten AI Antigravity.
- **Perintah utama**:
  1. Inspeksi *read-only* struktur repositori, skema Prisma, skema Zod, dan alur Server Actions yang ada.
  2. Penyusunan skema validasi Zod API (`lib/validasi-api.ts`) dan helper RFC 9457 (`lib/problem-details.ts`).
  3. Implementasi enam operasi Route Handler di `app/api/v1/item/route.ts`, `app/api/v1/item/[id]/route.ts`, dan `app/api/v1/item/[id]/ulasan/route.ts`.
  4. Penyusunan spesifikasi OpenAPI 3.1.0 (`docs/api/openapi.yaml`) dan skenario pengujian manual.
- **Bagian yang digunakan**: Struktur kode Route Handler, helper `bacaJson`/`problemValidasi`/`bacaIdParam`, skema Zod API, dokumen `docs/api/openapi.yaml`, serta draf dokumen teknis ini.
- **Cara memverifikasi**:
  1. Membaca ulang seluruh berkas yang dibuat (`lib/validasi-api.ts`, `lib/problem-details.ts`, `app/api/v1/item/...`, `docs/api/openapi.yaml`).
  2. Menjalankan server lokal (`npm run dev`) dan menguji langsung 15 skenario HTTP terhadap basis data PostgreSQL dummy lokal (hasil nyata 15/15 lulus).
  3. Menjalankan pemeriksaan tipe (`npx tsc --noEmit`) dan linter (`npm run lint`).
