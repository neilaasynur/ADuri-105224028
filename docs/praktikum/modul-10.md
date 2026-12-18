# Dokumen Teknis Modul 10 — Autentikasi dan Otorisasi

Nama/NIM   : Neila Faaizah Asynur / 105224028  
Repositori : https://github.com/neilaasynur/ADuri-105224028  
Pustaka    : better-auth 1.7.30

---

## 1. Rancangan Autentikasi

- **Metode masuk:** Autentikasi email dan kata sandi menggunakan `emailAndPassword` pada Better Auth (`lib/auth.ts`) melalui Server Action `daftar`, `masuk`, dan `keluar` di `app/(auth)/actions.ts`, serta endpoint `/api/auth/[...all]/route.ts`. Pesan galat dibuat netral (`"Email atau kata sandi salah."` dan `"Pendaftaran gagal. Gunakan email lain."`) agar penyerang tidak dapat menebak email yang terdaftar.
- **Strategi sesi, masa berlaku, dan atribut cookie:** Sesi disimpan di basis data PostgreSQL pada tabel `session` (model `Session` di `prisma/schema.prisma`) dengan masa berlaku bawaan **7 hari**. Peramban hanya menerima token acak pada cookie `better-auth.session_token` yang bersifat `httpOnly` (dan `secure` pada mode produksi), dipasang otomatis oleh plugin `nextCookies()` (elemen terakhir di `plugins`). Karena sesi tersimpan di database, sesi dapat dicabut langsung dengan menghapus barisnya.
- **Algoritma hash kata sandi & batas panjang:** Better Auth menggunakan fungsi hash **`scrypt`** bawaan (dengan *salt* unik per pengguna, sesuai rekomendasi OWASP Password Storage Cheat Sheet). Panjang kata sandi dibatasi **8 sampai 128 karakter** (`minPasswordLength: 8`, `maxPasswordLength: 128`), divalidasi ulang di Server Action dengan Zod.
- **Pembuatan akun `ADMIN` & proteksi kolom `role`:** Akun yang mendaftar melalui formulir umum selalu ber-role `"PENGGUNA"`. Akun `ADMIN` hanya dinaikkan melalui skrip server `prisma/jadikan-admin.ts` (`npx tsx prisma/jadikan-admin.ts <email>`). Pada `lib/auth.ts`, `user.additionalFields.role` disetel `input: false` dan `defaultValue: "PENGGUNA"` sehingga API pendaftaran menolak/mengabaikan injeksi `role` dari body request. Selain itu, skema Zod di `app/(auth)/actions.ts` membuang kunci tak dikenal, dan `lib/dal.ts` memetakan nilai peran selain `"ADMIN"` menjadi `"PENGGUNA"`.

---

## 2. Matriks Akses

Matriks akses berikut disalin juga ke [`docs/keamanan.md`](../keamanan.md) dan diimplementasikan sebagai data di `lib/otorisasi.ts`:

| Aksi / Izin (`resource:aksi`) | Tamu | PENGGUNA | ADMIN |
| :--- | :---: | :---: | :---: |
| Melihat katalog publik (`/katalog`, `/api/v1/item`) | Ya | Ya | Ya |
| Membuat item / menambah stok (`item:buat`) | Tidak (`401`) | Tidak (`403`) | Ya |
| Menghapus/mengubah item milik sendiri | Tidak (`401`) | Ya | Ya |
| Mengelola item milik pengguna lain (`item:kelola-semua`) | Tidak (`401`) | Tidak (`404`) | Ya |
| Melihat daftar pengguna (`pengguna:lihat`) | Tidak (`401`) | Tidak (`403`) | Ya |
| Mengubah peran pengguna (`pengguna:ubah-peran`) | Tidak (`401`) | Tidak (`403`) | Ya |

- **Aturan kepemilikan objek:** Model `Item` memiliki kolom opsional `pemilikId String?` yang berelasi ke `User.id` (`onDelete: Cascade`, `@@index([pemilikId])`). Kueri di `lib/layanan/item.ts` (`daftarItemMilik`, `hapusItemMilik`) dan `app/api/v1/item/[id]/route.ts` selalu menggabungkan syarat `cakupanItem(p)` (`{}` untuk `ADMIN`, `{ pemilikId: p.id }` untuk `PENGGUNA`).
- **Kode status penolakan:** `401 Unauthorized` bila belum masuk/sesi tidak sah; `403 Forbidden` bila sesi valid tetapi peran tidak memiliki izin (`PENGGUNA` mencoba `item:buat` atau `pengguna:lihat`); `404 Not Found` bila objek tidak ditemukan atau milik pengguna lain.

---

## 3. Penegakan di Server

- **Daftar pintu masuk & penegakannya:**
  - `app/dasbor/page.tsx`: Membungkus `DaftarMilik` di dalam `<Suspense>`, memanggil `sesiWajib()` (mengalihkan ke `/masuk` jika tanpa sesi) dan `daftarItemMilik(p)` yang memfilter `cakupanItem(p)`.
  - `app/dasbor/actions.ts`:
    - `buatItem`: memeriksa `ambilSesi()`, memeriksa `boleh(p, "item:buat")` (menolak non-`ADMIN` dengan `"Akses ditolak."`), memvalidasi input tanpa `pemilikId`, lalu memanggil `buatItemMilik(p, h.data)`.
    - `hapusItem`: memeriksa `ambilSesi()`, memvalidasi `id` (`z.coerce.number().int().positive()`), lalu memanggil `hapusItemMilik(p, id.data)` dan mengembalikan `"Item tidak ditemukan."` jika `false`.
  - `app/api/v1/item/[id]/route.ts` (`GET`, `PATCH`, `DELETE`): Memanggil `ambilSesi()` di baris pertama (`401` `application/problem+json` jika `null`), memvalidasi `id` (`400`), lalu menjalankan kueri dengan `cakupanItem(p)` / `hapusItemMilik(p, param.id)` (`404` jika tidak ditemukan atau milik pengguna lain; `204` untuk `DELETE` berhasil).
  - `app/api/v1/pengguna/route.ts` (`GET`): Memanggil `ambilSesi()` (`401`), memeriksa `boleh(p, "pengguna:lihat")` (`403` untuk `PENGGUNA`), dan hanya mengembalikan DTO minimal (`id`, `name`, `email`, `role`) untuk `ADMIN`.
- **Peran `proxy.ts`:** `proxy.ts` hanya melakukan pengalihan optimistik ke `/masuk` pada matcher `["/dasbor/:path*"]` menggunakan `getSessionCookie(request)` (tanpa kueri database). Jika cookie palsu `better-auth.session_token=palsu` disisipkan, `proxy.ts` meloloskan permintaan, tetapi `sesiWajib()` di `lib/dal.ts` tetap menolak karena `auth.api.getSession()` memverifikasi token ke basis data dan mengalihkan kembali ke `/masuk`.

---

## 4. Bukti Uji Akses Tidak Sah

### Tabel Skenario (10 Uji Vitest)

| No | Pintu Masuk | Peran / Sesi | Permintaan | Status Diharapkan | Status Aktual |
| :-: | :--- | :--- | :--- | :---: | :---: |
| 1 | `DELETE /api/v1/item/{id}` | Tamu (`null`) | Hapus item milik A | `401` | `401` (Lulus) |
| 2 | `DELETE /api/v1/item/{id}` | `PENGGUNA` B (IDOR) | Hapus item milik A | `404` | `404` (Lulus) |
| 3 | `DELETE /api/v1/item/{id}` | `PENGGUNA` A (Pemilik) | Hapus item milik A | `204` | `204` (Lulus) |
| 4 | `DELETE /api/v1/item/{id}` | `ADMIN` | Hapus item milik A | `204` | `204` (Lulus) |
| 5 | `GET /api/v1/pengguna` | Tamu (`null`) | Ambil daftar pengguna | `401` | `401` (Lulus) |
| 6 | `GET /api/v1/pengguna` | `PENGGUNA` A | Ambil daftar pengguna | `403` | `403` (Lulus) |
| 7 | `GET /api/v1/pengguna` | `ADMIN` | Ambil daftar pengguna | `200` | `200` (Lulus) |
| 8 | Server Action `hapusItem` | Tamu (`null`) | Kirim `FormData` `id` item A | `"Silakan masuk terlebih dahulu."` (sisa: 1) | `"Silakan masuk terlebih dahulu."` (sisa: 1) |
| 9 | Server Action `hapusItem` | `PENGGUNA` B (IDOR) | Kirim `FormData` `id` item A | `"Item tidak ditemukan."` (sisa: 1) | `"Item tidak ditemukan."` (sisa: 1) |
| 10 | Server Action `hapusItem` | `PENGGUNA` A (Pemilik) | Kirim `FormData` `id` item A | `"Item dihapus."` (sisa: 0) | `"Item dihapus."` (sisa: 0) |

### Keluaran `npx vitest run` (Seluruh Uji Lulus)

```text
 RUN  v5.0.3 D:/Kuliah/Semester 5/projek-web

 ✓ tests/api/aksesitem.test.ts (7 tests) 322ms
 ✓ tests/aksi/hapus-item.test.ts (3 tests) 262ms
 ✓ tests/api/item-id.test.ts (6 tests) 282ms
 ✓ tests/api/item.test.ts (7 tests) 263ms
 ✓ tests/eksternal/cuaca.test.ts (4 tests) 23ms
 ✓ tests/api/cuaca.test.ts (2 tests) 12ms

 Test Files  6 passed (6)
      Tests  29 passed (29)
```

### Keluaran Uji Regresi IDOR (Saat `cakupanItem` Dilepas Sementara menjadi `() => ({})`)

```text
 RUN  v5.0.3 D:/Kuliah/Semester 5/projek-web

 ❯ tests/api/aksesitem.test.ts (7 tests | 1 failed) 360ms
   ❯ DELETE /api/v1/item/{id} (4)
     ✓ tanpa sesi menghasilkan NaN 290ms
     × pengguna lain (IDOR) menghasilkan NaN 17ms
     ✓ pemilik menghasilkan NaN 9ms
     ✓ admin menghasilkan NaN 7ms
   ✓ GET /api/v1/pengguna (3)
 ❯ tests/aksi/hapus-item.test.ts (3 tests | 1 failed) 312ms
   ❯ Server Action hapusItem dipanggil langsung (3)
     ✓ tanpa sesi 262ms
     × pengguna lain (IDOR) 32ms
     ✓ pemilik 15ms

 FAIL  tests/aksi/hapus-item.test.ts > Server Action hapusItem dipanggil langsung > pengguna lain (IDOR)
Expected: "Item tidak ditemukan."
Received: "Item dihapus."

 FAIL  tests/api/aksesitem.test.ts > DELETE /api/v1/item/{id} > pengguna lain (IDOR) menghasilkan NaN
Expected: 404
Received: 204
```

### Uji Manual `curl` (`401`, `403`, `200`, dan Injeksi `role=ADMIN`)

*(Nilai token cookie dan `set-cookie` disensor sesuai ketentuan keamanan repository.)*

```text
# 1. Tanpa sesi -> 401 Unauthorized
PS D:\Kuliah\Semester 5\projek-web> curl.exe -i http://localhost:3000/api/v1/pengguna
HTTP/1.1 401 Unauthorized
content-type: application/problem+json

{"type":"https://aduri.id/probs/unauthorized","title":"Unauthorized","status":401,"detail":"Silakan masuk terlebih dahulu."}

# 2. Sesi PENGGUNA -> 403 Forbidden
PS D:\Kuliah\Semester 5\projek-web> curl.exe -i http://localhost:3000/api/v1/pengguna -H "Cookie: better-auth.session_token=<disensor-PENGGUNA>"
HTTP/1.1 403 Forbidden
content-type: application/problem+json

{"type":"https://aduri.id/probs/forbidden","title":"Forbidden","status":403,"detail":"Peran Anda tidak memiliki izin ini."}

# 3. Sesi ADMIN (pengelola@aduri.id) -> 200 OK
PS D:\Kuliah\Semester 5\projek-web> curl.exe -i http://localhost:3000/api/v1/pengguna -H "Cookie: better-auth.session_token=<disensor-ADMIN>"
HTTP/1.1 200 OK
content-type: application/json

{"data":[{"id":"RHd0Kz6iSXx4N1WgAbDb9F2qbQoU5JJG","name":"neila asynur","email":"pengguna@contoh.test","role":"PENGGUNA"},{"id":"0ijrMtzF97IfrDc9IHjcSsgKDRM5P4H1","name":"Syaiful","email":"pengelola@aduri.id","role":"ADMIN"},{"id":"Q3fcWOyMxYvfiBl0BpBKlWWWldJt8LBR","name":"Neila","email":"a@contoh.test","role":"PENGGUNA"},{"id":"Ww7KfPKhVUb10lx3KIDDf5cI62J1tZw8","name":"Penyusup","email":"penyusup@contoh.test","role":"PENGGUNA"}]}

# 4. Uji injeksi role=ADMIN -> tersimpan sebagai PENGGUNA
PS D:\Kuliah\Semester 5\projek-web> curl.exe -i -X POST http://localhost:3000/api/auth/sign-up/email -H "Content-Type: application/json" -H "Origin: http://localhost:3000" -d '{\"name\":\"Penyusup\",\"email\":\"penyusup@contoh.test\",\"password\":\"rahasia-uji-123\",\"role\":\"ADMIN\"}'
HTTP/1.1 200 OK
content-type: application/json
set-cookie: better-auth.session_token=<disensor>; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax

{"token":"<disensor>","user":{"name":"Penyusup","email":"penyusup@contoh.test","emailVerified":false,"image":null,"createdAt":"2026-12-18T05:04:18.636Z","updatedAt":"2026-12-18T05:04:18.636Z","role":"PENGGUNA","id":"Ww7KfPKhVUb10lx3KIDDf5cI62J1tZw8"}}
```

---

## 5. Keputusan Teknis

1. **Pilihan Better Auth 1.x dibanding Auth.js v5:**
   - Memilih `better-auth@1.7.30` karena berstatus stabil (sedangkan `next-auth@beta` masih beta dan pengelolaannya sejak September 2025 juga berada di bawah tim Better Auth).
   - Better Auth menyediakan adaptor Prisma 7, hashing `scrypt` bawaan, sesi berbasis tabel database (mudah dicabut), plugin `nextCookies()` untuk Server Action, serta `additionalFields.role` dengan `input: false` untuk mencegah injeksi peran.
2. **Pilihan `404` dibanding `403` untuk objek milik pengguna lain:**
   - Memilih `404 Not Found` (melalui filter `cakupanItem(p)` pada `deleteMany`/`updateMany`/`findFirst`) sesuai panduan OWASP A01:2025 agar penyerang tidak dapat membedakan apakah suatu ID item tidak ada atau dimiliki pengguna lain (*object enumeration*). Status `403 Forbidden` hanya digunakan untuk penolakan berbasis peran pada endpoint/aksi yang memang diketahui keberadaannya (`PENGGUNA` mengakses `/api/v1/pengguna` atau `buatItem`).

---

## 6. Kendala dan Penyelesaian

1. **`npx auth@latest generate` gagal karena `import "server-only"`:** CLI Better Auth tidak dapat memuat konfigurasi `lib/auth.ts` karena mengimpor `lib/prisma.ts` yang memuat `import "server-only"`. Diselesaikan dengan melepas sementara baris `import "server-only"` saat menjalankan `npx auth@latest generate --yes`, lalu mengembalikannya segera setelah skema selesai dibangkitkan.
2. **`prisma migrate dev` tertahan pada mode non-interaktif:** Migrasi awal Modul 6 memiliki nilai enum `Kategori` lama (`energi`, `lingkungan`, `kampus`) yang memicu peringatan interaktif. Diselesaikan dengan membangkitkan SQL migrasi via `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, menyimpannya ke folder migrasi, lalu menerapkannya menggunakan `npx prisma migrate deploy` (dev) dan `npm run db:test` (basis data uji `produk_test`).
3. **Uji Modul 9 (`tests/api/item-id.test.ts`) gagal setelah proteksi sesi dipasang:** Karena `/api/v1/item/[id]` kini memanggil `ambilSesi()` yang membaca `headers()` Next.js, uji lama memunculkan galat `headers was called outside a request scope`. Diselesaikan dengan menambahkan mock `@/lib/dal` dan membuat item uji melalui `buatDataUji()` pada `beforeEach`.

---

## 7. Catatan Pemanfaatan AI

- **Alat:** Antigravity (asisten pengkodean berbasis AI).
- **Bagian yang dibantu:** Penyusunan konfigurasi `lib/auth.ts`, `lib/otorisasi.ts`, `lib/dal.ts`, Server Action `(auth)` dan `dasbor`, pembaruan Route Handler `/api/v1/item/[id]` dan `/api/v1/pengguna`, skrip `prisma/jadikan-admin.ts`, 10 skenario uji Vitest, serta penyusunan kerangka dokumentasi teknis ini.
- **Cara memverifikasi:** Seluruh kode dan skema diperiksa langsung terhadap persyaratan Modul 10, diverifikasi dengan `npx next typegen`, `npx tsc --noEmit`, `npm run lint`, seluruh 29 uji `npx vitest run` (lulus), serta uji regresi IDOR dengan melepas sementara filter `cakupanItem` hingga 2 skenario IDOR terbukti gagal sebelum dikembalikan.
