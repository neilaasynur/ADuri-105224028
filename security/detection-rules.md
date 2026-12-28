# Security Logging & Aturan Deteksi — ADuri (`sec-0.3`)

## 1. Pengumpulan Log Terpusat & Sinkronisasi Waktu
- **Sumber Log Aplikasi:** `lib/log-keamanan.ts` mencetak log keamanan JSON satu baris ke stdout/stderr server (`waktu`, `jenis`, `userId`, `itemId`, `rute`, dan `email` yang disamarkan).
- **Sumber Log Reverse Proxy:** `security/nginx-aduri.conf` menulis log akses HTTP/HTTPS terstruktur (`aduri_sec_json`) dengan `$time_iso8601`, status HTTP, dan versi TLS (`TLSv1.2`/`TLSv1.3`).
- **Sinkronisasi Waktu:** Seluruh catatan waktu menggunakan format standar **ISO 8601 UTC (`Z`)** agar korelasi antar-komponen (Nginx ↔ Next.js ↔ PostgreSQL) akurat tanpa selisih zona waktu.

## 2. Tiga Aturan Deteksi (`scripts/deteksi-serangan.mjs`)

| Rule ID | Nama Aturan | Kondisi Pemicu | Tingkat Keparahan | Cara Memicu Ulang saat Demo |
| :--- | :--- | :--- | :---: | :--- |
| **RULE-01** | Brute-Force Login | `>= 5` kejadian `login_gagal` per akun dalam 60 detik pada `/sign-in/email` | **HIGH** | Jalankan `node scripts/demo-serangan-kks.mjs` atau kirim 6× login salah ke `/api/auth/sign-in/email` |
| **RULE-02** | Percobaan IDOR / Eskalasi Hak Akses | `>= 2` kejadian `akses_ditolak` oleh `userId` yang sama dalam 60 detik | **HIGH** | Kirim `PATCH /api/v1/item/11` & `POST /api/v1/item` memakai akun `PENGGUNA` (`budi@contoh.test`) |
| **RULE-03** | Pemalsuan Nota / Probe Injeksi | `>= 2` kejadian `verifikasi_nota_gagal` atau pola injeksi (`OR 1=1`, `<img`, `onerror=`) | **CRITICAL** | Kirim nota dengan `totalRupiah` dimodifikasi ke `/api/v1/nota/verifikasi` atau payload SQLi ke `/api/v1/item?q=` |
