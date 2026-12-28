# Analisis Peringatan: True Positive vs False Positive (`sec-0.3`)

Dokumen ini memilah hasil deteksi dari bukti log (`security/alerts-sample.txt`) dan menjelaskan penyetelan ambang aturan (*rule tuning*).

## 1. Hasil Pemilahan Peringatan

| Alert / Rule | Bukti Log | Klasifikasi | Alasan Analisis |
| :--- | :--- | :---: | :--- |
| **RULE-01-INFO** (`a***@contoh.test`, 2× `login_gagal`) | 2 percobaan gagal dalam 0.4 detik pada `/sign-in/email` | **False Positive** *(ditekan)* | Pengguna sah wajar salah mengetik kata sandi 1–2 kali (misal *Caps Lock* aktif). Tidak perlu memblokir akun atau membangunkan tim respons insiden. |
| **RULE-01** (`b***@contoh.test`, 6× `login_gagal`) | 6 percobaan beruntun dalam 2 detik (memicu HTTP `429` + `X-Retry-After: 60`) | **True Positive** | Pola otomatis/berulang melebihi ambang manusiawi dan menandakan serangan *brute-force* kredensial. |
| **RULE-02** (`u-budi-uji`, 3× `akses_ditolak`) | 2× `PATCH /api/v1/item/[id]` (IDOR ke item 11 & 12) + 1× `POST /api/v1/item` dalam 1 detik | **True Positive** | Percobaan sistematis memodifikasi objek milik pengguna lain dan mengakses endpoint khusus `ADMIN`. |
| **RULE-03** (`verifikasi_nota_gagal` & `injeksi_probe`) | Modifikasi nota pada `POST /api/v1/nota/verifikasi` + payload `%' OR 1=1 -- ` | **True Positive** | Upaya aktif memalsukan tanda tangan digital Ed25519 dan menguji celah SQL Injection. |

## 2. Penyetelan Aturan (*Rule Tuning*)
1. **Ambang RULE-01 dinaikkan dari `>= 2` menjadi `>= 5` per 60 detik:** Menekan *False Positive* akibat salah ketik password normal (1–2×), sekaligus tetap menangkap *brute-force* sebelum batas rate limiter Better Auth (`max: 5`).
2. **Ambang RULE-02 disetel `>= 2` dalam 60 detik:** Satu kali salah klik URL dapat terjadi saat navigasi, namun `>= 2` penolakan `akses_ditolak` dalam 1 menit menandakan enumerasi IDOR/otorisasi yang disengaja.
3. **Pengecualian `gitleaks` (`.gitleaks.toml`):** 4 temuan awal `gitleaks` pada riwayat Git dipilah sebagai *False Positive* karena merupakan string placeholder dokumentasi (`isi-dengan-32-karakter-*` dan data uji sintetis `DurianKamparManis123`), sehingga diizinkan secara eksplisit di `.gitleaks.toml`.
