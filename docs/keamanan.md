# Kebijakan Keamanan dan Matriks Akses — ADuri

## Matriks Akses (`lib/otorisasi.ts`)

Izin ditulis dengan prinsip *deny by default* dan *least privilege* (izin yang tidak tercantum berarti ditolak).

| Aksi / Izin (`resource:aksi`) | Tamu | PENGGUNA | ADMIN |
| :--- | :---: | :---: | :---: |
| Melihat katalog publik (`/katalog`, `/api/v1/item`) | Ya | Ya | Ya |
| Membuat item / menambah stok (`item:buat`) | Tidak (`401`) | Tidak (`403`) | Ya |
| Menghapus/mengubah item milik sendiri | Tidak (`401`) | Ya | Ya |
| Mengelola item milik pengguna lain (`item:kelola-semua`) | Tidak (`401`) | Tidak (`404`) | Ya |
| Melihat daftar pengguna (`pengguna:lihat`) | Tidak (`401`) | Tidak (`403`) | Ya |
| Mengubah peran pengguna (`pengguna:ubah-peran`) | Tidak (`401`) | Tidak (`403`) | Ya |

## Aturan Kepemilikan Objek

- Setiap baris `Item` menyimpan kolom opsional `pemilikId` yang merujuk ke `User.id`.
- Fungsi `cakupanItem(p)` pada `lib/otorisasi.ts` mengembalikan `{}` apabila pengguna memiliki izin `item:kelola-semua` (`ADMIN`), dan mengembalikan `{ pemilikId: p.id }` untuk `PENGGUNA`.
- Item lama tanpa `pemilikId` (`null`) hanya dapat dikelola oleh `ADMIN`.
- Akses ke item milik pengguna lain oleh `PENGGUNA` dijawab **`404 Not Found`** (bukan `403`) agar server tidak membocorkan keberadaan ID milik pengguna lain.

## Tabel Risiko OWASP Top 10:2025 (Modul 11)

| Kategori | Ancaman pada produk | Kontrol | Bukti sebelum | Bukti sesudah |
| :--- | :--- | :--- | :--- | :--- |
| A01 | Budi mengubah item Ani lewat `PATCH /api/v1/item/[id]` | `updateMany` + filter `pemilikId` (`cakupanItem`), validasi Zod `strictObject` (`422`), respons `404` | [a01-sebelum.txt](bukti/a01-sebelum.txt) (`200 OK`) | [a01-sesudah.txt](bukti/a01-sesudah.txt) (`404 Not Found`), `tests/api/item-idor.test.ts` (3/3 lulus) |
| A05 SQL | Payload `%' OR 1=1 -- ` pada `GET /api/v1/item?q=` membocorkan item `tersedia = false` | Query builder `prisma.item.findMany` (`contains`, `mode: "insensitive"`, `take: 50`) + Zod `max(50)` | [a05-sql-sebelum.txt](bukti/a05-sql-sebelum.txt) (item tersembunyi tampil) | [a05-sql-sesudah.txt](bukti/a05-sql-sesudah.txt) (`[]`) |
| A05 XSS | `<img onerror>` di deskripsi item pada `app/katalog/[id]/page.tsx` mengeksekusi JS | Render teks React `{item.deskripsi}` + `whitespace-pre-line`, tanpa `dangerouslySetInnerHTML` | [a05-xss-sebelum.png](bukti/a05-xss-sebelum.png) (`alert("XSS localhost")`) | [a05-xss-sesudah.png](bukti/a05-xss-sesudah.png) (tampil sebagai teks biasa) |
| A02 | 4 *security header* hilang dan `X-Powered-By: Next.js` bocor | `poweredByHeader: false` & `headers()` di `next.config.ts` | [a02-sebelum.txt](bukti/a02-sebelum.txt) (4 `HILANG`, 1 `BOCOR`) | [a02-sesudah.txt](bukti/a02-sesudah.txt) (`OK` semua, exit `0`) |
| A03 | Dependensi rentan (`cross-spawn`, `vite` critical; `effect` high) | `npm audit fix` (tanpa `--force`), `npm audit signatures` | [a03-sebelum.txt](bukti/a03-sebelum.txt) (3 high, 2 critical) | [a03-sesudah.txt](bukti/a03-sesudah.txt) (0 critical; 3 high ditriase karena butuh downgrade `prisma@6.12.0`); diperbarui di [audit-modul-12.txt](bukti/audit-modul-12.txt) (4 high pada `effect` & `mysql2` via `prisma` CLI) |
| A07 | Tebak kata sandi berulang di `/api/auth/sign-in/email` tanpa batas | `rateLimit.enabled: true` dengan aturan `/sign-in/email` maks 5/60s di `lib/auth.ts` | [a07-sebelum.txt](bukti/a07-sebelum.txt) (`8×401`) | [a07-sesudah.txt](bukti/a07-sesudah.txt) (`5×401`, `3×429`, `X-Retry-After: 60`) |
| A09 | Kejadian `login_gagal` dan `akses_ditolak` tidak tercatat | `catatKejadian` JSON satu baris di `lib/log-keamanan.ts` + `samarkanEmail` | Tidak ada log keamanan | [a09-sesudah.txt](bukti/a09-sesudah.txt) (log JSON tanpa data sensitif) |

## Pengujian Keamanan Otomatis (Vitest & Playwright)

Seluruh skenario kontrol akses diuji secara otomatis menggunakan data sintetis (`@uji.local`) pada basis data uji terpisah (`produk_uji`):

| Skenario | Lapisan Uji & Berkas | Hasil Diharapkan | Hasil Aktual |
| :--- | :--- | :--- | :--- |
| Akses halaman privat `/dasbor` tanpa sesi | E2E (`e2e/akses.spec.ts`) | Dialihkan ke `/masuk` | Lulus (URL cocok `/\/masuk/`) |
| `POST /api/v1/item` & `PATCH /api/v1/item/9002` tanpa sesi | Unit (`item-idor.test.ts`), E2E (`e2e/akses.spec.ts`) | `401 Unauthorized` | Lulus (`401`) |
| Peran salah: `PENGGUNA` memanggil `POST /api/v1/item` atau `GET /api/v1/pengguna` | Unit (`otorisasi.test.ts`, `actions.test.ts`), E2E (`e2e/akses.spec.ts`) | `403 Forbidden`, tanpa bocoran data email | Lulus (`403`) |
| Akses IDOR ke item milik pengguna lain (`9002`) | Unit (`item-idor.test.ts`), Integrasi (`dal-item.test.ts`), E2E (`e2e/akses.spec.ts`) | `404 Not Found` (API) / `false` (DAL), tanpa judul item | Lulus (`404` / `false`) |
| Kontrol positif: `ADMIN` mengakses `GET /api/v1/pengguna` & menambah item | E2E (`e2e/akses.spec.ts`, `e2e/item.spec.ts`) | `200 OK` & item tampil di `/katalog` | Lulus (`200` & tampil) |

## Keterbatasan Implementasi dan Risiko Residual (Menuju Final Project v1.0)

1. **Header `Strict-Transport-Security` (HSTS):** Belum diaktifkan karena aplikasi masih berjalan di lingkungan lokal HTTP (`localhost`). Akan diaktifkan saat deployment produksi menggunakan HTTPS pada Final Project (`v1.0`).
2. **CSP Statis (`'unsafe-inline'`):** `next.config.ts` saat ini menerapkan CSP statis dengan `'unsafe-inline'` agar halaman statis/cacheable tetap berjalan tanpa memaksa rendering dinamis penuh. Peningkatan ke CSP berbasis *nonce* di `proxy.ts` menjadi target penyempurnaan lanjutan.
3. **Penyimpanan Rate Limiter In-Memory:** Rate limiter bawaan Better Auth menyimpan hitungan percobaan login di memori server (akan ter-reset jika server dimulai ulang). Untuk skala produksi multi-instance perlu penyimpanan eksternal (misalnya Redis atau tabel basis data).
4. **Temuan Audit Dependensi (`prisma` CLI):** `npm audit --omit=dev --audit-level=high` mencatat 4 temuan `high` pada dependensi transitif CLI `prisma` (`effect <=3.22.0` dan `mysql2 <=3.24.6`) yang perbaikannya memaksa *downgrade* ke `prisma@6.19.3` (*breaking change*). `mysql2` tidak digunakan di runtime karena proyek memakai driver PostgreSQL (`@prisma/adapter-pg`). Pemantauan pembaruan upstream Prisma 7.x diotomasi lewat `.github/dependabot.yml`.
5. **Proteksi CSRF Tambahan:** Cookie sesi Better Auth sudah bersifat `httpOnly` dan `SameSite=Lax`, namun validasi eksplisit header `Origin` pada seluruh Route Handler mutasi dapat ditambahkan sebagai pertahanan berlapis pada Final Project.
