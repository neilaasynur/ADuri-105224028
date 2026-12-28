# Simulasi Insiden & Evaluasi Pascainsiden — ADuri (`sec-0.3`)

## 1. Skenario Simulasi Insiden
Simulasi menguji respons terhadap skenario gabungan: serangan *brute-force* login, percobaan IDOR, dan upaya pemalsuan nota digital Ed25519 disertai dugaan kompromi kunci `aduri-ed25519-v1` serta kebutuhan pemulihan basis data.

## 2. Kronologi Simulasi (Deteksi → Pemulihan)
| Tahap | Waktu (UTC / Durasi) | Aktivitas & Bukti |
| :--- | :--- | :--- |
| **1. Deteksi** | `T+0s` | Menjalankan `node scripts/demo-serangan-kks.mjs`. Log terpusat memicu 3 peringatan `TRUE_POSITIVE`: `RULE-01` (6× `login_gagal`), `RULE-02` (3× `akses_ditolak`), dan `RULE-03` (`CRITICAL`, pemalsuan nota + probe SQLi) sebagaimana tercatat di `security/alerts-sample.txt`. |
| **2. Analisis & Decision Point** | `T+30s` | Responder memilah 2× `login_gagal` akun `a***@contoh.test` sebagai `FALSE_POSITIVE_SUPPRESSED`, dan menetapkan `RULE-01`/`02`/`03` sebagai `TRUE_POSITIVE` (`DP-1`). Diputuskan eksekusi `DP-2` (cabut kunci) dan `DP-3` (uji pemulihan DB). |
| **3. Penahanan (*Containment*)** | `T+45s` | 1) Firewall UFW diverifikasi menutup port `3000` & `5432` (`security/nmap-after.txt`).<br>2) Kunci `kunci-kompromi` dicabut lewat `cabutKunci()`, terbukti pada `lib/crypto-t3.test.ts` mengembalikan `403 Forbidden` (`statusKunci: "dicabut"`). |
| **4. Pemulihan (*Recovery*)** | `T+60s` | 1) Backup & pemulihan basis data dijalankan via `scripts/backup-restore-uji.ps1`: `pg_dump` selesai dalam **`985 ms`** dan `psql` restore ke `produk_uji` selesai dalam **`400 ms`** dengan integritas terjaga (`Item: 7`, `user: 7` di `security/backup-restore-proof.txt`).<br>2) Pasangan kunci baru dibangkitkan via `scripts/buat-kunci-ed25519.mjs` dan diuji rotasinya (`kunci-v1` → `kunci-v2`). |

## 3. Evaluasi Ketercapaian RTO / RPO
- **RTO Target ≤ 15 menit:** **TERCAPAI.** Pemulihan basis data aktual hanya membutuhkan **`400 ms`** (total simulasi dari deteksi hingga layanan pulih selesai dalam **< 2 menit**).
- **RPO Target ≤ 24 jam:** **TERCAPAI.** Seluruh data `Item` (7 baris) dan `user` (7 baris) pulih utuh sesuai titik backup terakhir.

## 4. Perbaikan Konkret Pascainsiden (*Lessons Learned*)
1. **Penyetelan Ambang Deteksi (`RULE-01`):** Ambang dinaikkan ke `>= 5` dalam 60 detik agar tidak memicu *False Positive* saat pengguna salah ketik 1–2 kali (`security/alert-analysis.md`).
2. **Otomasi Pemindaian Secrets (`.gitleaks.toml`):** Menambahkan konfigurasi allowlist placeholder dokumentasi agar `gitleaks` berjalan bersih (`0 leaks found`) di pipeline CI tanpa mengganggu alur kerja.
3. **Rencana Peningkatan Lanjutan (Final Project):** Memindahkan penyimpanan rate limiter dari *in-memory* ke Redis serta menambahkan pengiriman alert real-time ke webhook pengelola kebun.
