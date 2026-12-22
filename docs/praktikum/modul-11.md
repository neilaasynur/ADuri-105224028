# Dokumen Teknis Modul 11 — Laboratorium Keamanan Aplikasi Web

Nama/NIM   : Neila Faaizah Asynur / 105224028
Repositori : https://github.com/neilaasynur/ADuri-105224028 (branch `praktikum/modul-11`)

## 1. Pernyataan Batas Etis dan Lingkungan Uji
- **Pernyataan Batas Etis:** Pengujian keamanan hanya dilakukan terhadap produk aplikasi web milik sendiri pada lingkungan lokal (`http://localhost:3000`) menggunakan akun dan data sintetis berdomain `contoh.test`. Saya tidak mengirimkan payload uji ke produk teman, situs kampus, maupun layanan publik, dan akan menerapkan *responsible disclosure* (melapor secara pribadi ke pemilik repositori atau asisten) jika menemukan celah pada produk lain.
- **Lingkungan Uji:**
  - Target: `http://localhost:3000`
  - Node.js: `v26.13.1`
  - Next.js: `16.5.0`
  - Better Auth: `1.7.30`
  - Prisma Client: `7.10.1`
- **Akun Sintetis:**
  - `ani@contoh.test` (peran: `PENGGUNA`, pemilik item ID `11` dan `12`)
  - `budi@contoh.test` (peran: `PENGGUNA`)
  - `admin@contoh.test` (peran: `ADMIN`)

## 2. Matriks Akses dan Uji Akses Tidak Sah
- **Matriks Akses:** Menggunakan prinsip *deny by default* pada `lib/otorisasi.ts` (`PENGGUNA` dan `ADMIN`), diperbarui dengan dokumentasi tabel risiko OWASP Top 10:2025 di `docs/keamanan.md`.
- **Hasil Uji `PATCH /api/v1/item/11` (Budi terhadap item Ani):**
  - **Sebelum (`docs/bukti/a01-sebelum.txt`):** `HTTP/1.1 200 OK` (judul item Ani berubah menjadi `"Diubah oleh Budi"`).
  - **Sesudah (`docs/bukti/a01-sesudah.txt`):** `HTTP/1.1 404 Not Found` (keberadaan item milik Ani tidak bocor; Ani dan Admin tetap mendapat `HTTP/1.1 200 OK`).
- **Keputusan Teknis:** Memakai `prisma.item.updateMany({ where: { id: id.data, ...cakupan }, data: dataUpdate })` karena menerima filter non-unik (`pemilikId`) dan mengembalikan `count` sehingga akses tidak sah dan item tidak ada sama-sama dijawab `404`.
- **Keluaran `npx vitest run tests/api/item-idor.test.ts`:**
  - `3 passed (3)`: (1) tanpa sesi -> `401`, (2) Budi (`PENGGUNA`) -> `404` dengan `where: { id: 1, pemilikId: "u-budi" }`, (3) `ADMIN` -> `200` tanpa filter `pemilikId`.

## 3. Analisis dan Mitigasi Injection (A05)
- **SQL Injection (`GET /api/v1/item?q=`):**
  - **Kode rentan (sementara):** `prisma.$queryRawUnsafe(\`SELECT id, judul, kategori, tersedia FROM "Item" WHERE tersedia = true AND judul ILIKE '%${q}%'\`)`
  - **Payload:** `q=%' OR 1=1 -- `
  - **Bukti sebelum (`docs/bukti/a05-sql-sebelum.txt`):** Seluruh item termasuk item milik Ani yang `tersedia: false` (ID `12`) ikut bocor.
  - **Kode perbaikan (`lib/layanan/item.ts` & `app/api/v1/item/route.ts`):** Menggunakan query builder `prisma.item.findMany({ where: { tersedia: true, judul: { contains: q, mode: "insensitive" } }, select: { id: true, judul: true, kategori: true }, take: 50 })` serta validasi panjang `q` dengan `z.string().trim().max(50)`.
  - **Bukti sesudah (`docs/bukti/a05-sql-sesudah.txt`):** Menghasilkan larik kosong `[]`.
- **Stored XSS (`app/katalog/[id]/page.tsx`):**
  - **Payload:** `<img src=x onerror="alert('XSS ' + document.domain)">`
  - **Bukti sebelum (`docs/bukti/a05-xss-sebelum.png`):** Saat dirender dengan `dangerouslySetInnerHTML`, dialog `alert("XSS localhost")` tereksekusi dan elemen `<img>` tersisip di DOM.
  - **Bukti sesudah (`docs/bukti/a05-xss-sesudah.png`):** Dirender sebagai teks standar React (`{item.deskripsi}`) dengan kelas `whitespace-pre-line`; payload tampil sebagai teks biasa tanpa eksekusi skrip.
  - **Verifikasi `git grep -n "dangerouslySetInnerHTML\|queryRawUnsafe"`:** Hasil kosong (tidak ada sisa kode rentan).

## 4. Konfigurasi dan Rantai Pasok (A02, A03)
- **Pemeriksaan Header (`scripts/cek-header.mjs`):**
  - **Sebelum (`docs/bukti/a02-sebelum.txt`):** `content-security-policy`, `x-content-type-options`, `referrer-policy`, `permissions-policy` berstatus `HILANG`, dan `x-powered-by: Next.js` berstatus `BOCOR` (exit code `1`).
  - **Sesudah (`docs/bukti/a02-sesudah.txt`):** Keempat header berstatus `OK`, `X-Powered-By` hilang (exit code `0`).
  - **Isi CSP & Alasannya:** Memasang `poweredByHeader: false` dan `headers()` pada `next.config.ts` dengan CSP statis (`default-src 'self'`, `script-src 'self' 'unsafe-inline'` ditambah `'unsafe-eval'` khusus saat `NODE_ENV === "development"` agar React debug berjalan, `object-src 'none'`, `frame-ancestors 'none'`). Dipilih CSP statis agar halaman statis/cacheable tetap berjalan tanpa memaksa seluruh halaman dirender dinamis seperti pada CSP berbasis *nonce*.
- **Pemeriksaan Secrets:**
  - `git ls-files | grep -i "\.env"` hanya menampilkan `.env.example`.
  - `git log --all --oneline -- .env .env.local` kosong.
  - Tidak ada variabel rahasia berawalan `NEXT_PUBLIC_` pada `.env.local` maupun `.env`.
- **Audit Dependensi (`npm audit`):**
  - **Sebelum (`docs/bukti/a03-sebelum.txt`):** `5 vulnerabilities (3 high, 2 critical)` pada `cross-spawn` (critical), `vite` (critical), dan `effect` via `@prisma/config -> prisma` (high).
  - **Tindakan & Sesudah (`docs/bukti/a03-sesudah.txt`):** Menjalankan `npm audit fix` (tanpa `--force`) sehingga temuan `critical` (`cross-spawn`, `vite`) menjadi **0**. `npm audit signatures` memverifikasi 560 paket memiliki tanda tangan registry yang valid.
  - **Triase Temuan Tersisa:** `3 high` pada `effect` (`<=3.22.0`) di dalam `@prisma/config` / `prisma` tidak diperbaiki karena `npm audit fix --force` akan menurunkan versi `prisma` secara paksa ke `prisma@6.12.0` (*breaking change* terhadap Prisma 7.x). Rencana tindak lanjut: memantau pembaruan patch `prisma` / `@prisma/config` versi 7.x yang sudah memperbarui `effect`.

## 5. Autentikasi dan Log (A07, A09)
- **Rate Limiting (`lib/auth.ts`):**
  - **Sebelum (`docs/bukti/a07-sebelum.txt`):** Delapan percobaan login salah menghasilkan `8×401`.
  - **Mitigasi & Sesudah (`docs/bukti/a07-sesudah.txt`):** Mengaktifkan `rateLimit: { enabled: true, window: 60, max: 100, customRules: { "/sign-in/email": { window: 60, max: 5 } } }`. Hasilnya lima percobaan pertama `401`, percobaan ke-6 s.d. ke-8 `429 Too Many Requests` dengan header `x-retry-after: 60`. Pesan galat akun ada dan tidak ada seragam (`Invalid email or password`).
- **Log Keamanan (`lib/log-keamanan.ts` & `docs/bukti/a09-sesudah.txt`):**
  - Contoh baris log `login_gagal`: `{"waktu":"2026-12-21T16:49:15.100Z","jenis":"login_gagal","email":"b***@contoh.test","rute":"/sign-in/email"}`
  - Contoh baris log `akses_ditolak`: `{"waktu":"2026-12-21T16:49:17.466Z","jenis":"akses_ditolak","userId":"aUxIAD3flgo0fN6CATnp68LXvopRlUxU","itemId":11,"rute":"PATCH /api/v1/item/[id]"}`
  - **Data yang sengaja tidak dicatat:** kata sandi, isi cookie, token sesi, `BETTER_AUTH_SECRET`, dan alamat email lengkap.

## 6. Ringkasan Risiko
- Tabel risiko lengkap (7 baris mencakup 6 kategori OWASP Top 10:2025: A01, A05 SQL, A05 XSS, A02, A03, A07, A09) tersedia di [docs/keamanan.md](../keamanan.md).
- **Risiko yang belum ditutup:**
  1. `effect` (*high*) pada dependensi dev `prisma` / `@prisma/config` yang membutuhkan pembaruan upstream Prisma 7.x.
  2. `Strict-Transport-Security` (HSTS) yang baru akan ditambahkan pada pekan 14 setelah aplikasi diakses melalui HTTPS.
  3. CSP saat ini masih menggunakan `'unsafe-inline'` (CSP berbasis *nonce* di `proxy.ts` menjadi pengayaan opsional).

## 7. Catatan Pemanfaatan AI
- **Alat:** Antigravity (Gemini)
- **Perintah utama:** Membantu persiapan lingkungan uji (`praktikum/modul-11`), reproduksi & mitigasi kerentanan A01, A05, A02, A03, A07, A09, pembuatan unit test `tests/api/item-idor.test.ts` serta skrip `scripts/cek-header.mjs`, dan penyusunan draf dokumentasi.
- **Bagian yang digunakan:** Perubahan pada `app/api/v1/item/[id]/route.ts`, `lib/layanan/item.ts`, `app/api/v1/item/route.ts`, `app/katalog/[id]/page.tsx`, `next.config.ts`, `lib/auth.ts`, `lib/log-keamanan.ts`, `tests/api/item-idor.test.ts`, serta berkas bukti di `docs/bukti/`.
- **Cara memverifikasi:** Seluruh perubahan diverifikasi secara langsung dengan menjalankan `curl` sebelum dan sesudah mitigasi, `npx vitest run tests/api/item-idor.test.ts`, `node scripts/cek-header.mjs`, `npm audit`, `npx tsc --noEmit`, `npm run lint`, `git grep`, dan verifikasi visual langsung di browser untuk Stored XSS.
