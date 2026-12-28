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
| A01 | Budi mengubah item Ani lewat `PATCH /api/v1/item/[id]` | `updateMany` + filter `pemilikId` (`cakupanItem`), validasi Zod `strictObject` (`422`), respons `404` | [a01-sebelum.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a01-sebelum.txt) (`200 OK`) | [a01-sesudah.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a01-sesudah.txt) (`404 Not Found`), `tests/api/item-idor.test.ts` (3/3 lulus) |
| A05 SQL | Payload `%' OR 1=1 -- ` pada `GET /api/v1/item?q=` membocorkan item `tersedia = false` | Query builder `prisma.item.findMany` (`contains`, `mode: "insensitive"`, `take: 50`) + Zod `max(50)` | [a05-sql-sebelum.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a05-sql-sebelum.txt) (item tersembunyi tampil) | [a05-sql-sesudah.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a05-sql-sesudah.txt) (`[]`) |
| A05 XSS | `<img onerror>` di deskripsi item pada `app/katalog/[id]/page.tsx` mengeksekusi JS | Render teks React `{item.deskripsi}` + `whitespace-pre-line`, tanpa `dangerouslySetInnerHTML` | [a05-xss-sebelum.png](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a05-xss-sebelum.png) (`alert("XSS localhost")`) | [a05-xss-sesudah.png](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a05-xss-sesudah.png) (tampil sebagai teks biasa) |
| A02 | 4 *security header* hilang dan `X-Powered-By: Next.js` bocor | `poweredByHeader: false` & `headers()` di `next.config.ts` | [a02-sebelum.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a02-sebelum.txt) (4 `HILANG`, 1 `BOCOR`) | [a02-sesudah.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a02-sesudah.txt) (`OK` semua, exit `0`) |
| A03 | Dependensi rentan (`cross-spawn`, `vite` critical; `effect` high) | `npm audit fix` (tanpa `--force`), `npm audit signatures` | [a03-sebelum.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a03-sebelum.txt) (3 high, 2 critical) | [a03-sesudah.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a03-sesudah.txt) (0 critical; 3 high ditriase karena butuh downgrade `prisma@6.12.0`); diperbarui di [audit-modul-12.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/audit-modul-12.txt) (4 high pada `effect` & `mysql2` via `prisma` CLI) |
| A07 | Tebak kata sandi berulang di `/api/auth/sign-in/email` tanpa batas | `rateLimit.enabled: true` dengan aturan `/sign-in/email` maks 5/60s di `lib/auth.ts` | [a07-sebelum.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a07-sebelum.txt) (`8×401`) | [a07-sesudah.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a07-sesudah.txt) (`5×401`, `3×429`, `X-Retry-After: 60`) |
| A09 | Kejadian `login_gagal` dan `akses_ditolak` tidak tercatat | `catatKejadian` JSON satu baris di `lib/log-keamanan.ts` + `samarkanEmail` | Tidak ada log keamanan | [a09-sesudah.txt](file:///d:/Kuliah/Semester%205/projek-web/docs/bukti/a09-sesudah.txt) (log JSON tanpa data sensitif) |
