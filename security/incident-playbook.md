# Playbook Incident Response — ADuri (`sec-0.3`)

## 1. Peran & Tanggung Jawab
| Peran | Tanggung Jawab Utama |
| :--- | :--- |
| **Incident Commander (Pemilik Produk)** | Mengambil keputusan eskalasi (`DP-1` s.d. `DP-3`), menyetujui pencabutan kunci/pemulihan DB, dan memimpin evaluasi pascainsiden. |
| **Security Responder** | Memantau log terpusat (`scripts/deteksi-serangan.mjs`), memilah *True Positive* vs *False Positive*, serta menutup akses penyerang di UFW/Nginx. |
| **Database & Key Custodian** | Menjalankan pencabutan & rotasi kunci (`lib/key-manager.ts`, `scripts/buat-kunci-ed25519.mjs`) serta pemulihan basis data (`scripts/backup-restore-uji.ps1`). |

## 2. Target Pemulihan (RTO & RPO)
- **RTO (*Recovery Time Objective*):** **≤ 15 menit** (layanan kembali pulih dan aman diakses via HTTPS).
- **RPO (*Recovery Point Objective*):** **≤ 24 jam** (mengacu pada jadwal backup harian `pg_dump`).

## 3. Decision Points
1. **`DP-1` (Validasi Peringatan):** Apakah peringatan dari `deteksi-serangan.mjs` merupakan `TRUE_POSITIVE`?
   - *Tidak (`FALSE_POSITIVE`):* Catat di `alert-analysis.md` dan setel ambang aturan bila perlu.
   - *Ya (`TRUE_POSITIVE`):* Lanjut ke fase Penahanan (*Containment*).
2. **`DP-2` (Kompromi Kunci / Kredensial):** Apakah terdapat indikasi kebocoran `ED25519_PRIVATE_KEY`, `BETTER_AUTH_SECRET`, atau akun admin?
   - *Ya:* Wajib eksekusi `cabutKunci(keyId)` → `rotasiKunci(keyIdBaru)` dan rotasi secret `.env.local`.
3. **`DP-3` (Integritas Basis Data):** Apakah data pada tabel `Item`, `Ulasan`, atau `user` mengalami perubahan/penghapusan tidak sah?
   - *Ya:* Hentikan sementara endpoint mutasi, pulihkan dari backup terbaru via `psql`, dan verifikasi jumlah baris.

## 4. Langkah Penahanan (*Containment*) & Pemulihan (*Recovery*)
1. **Penahanan (*Containment*):**
   - Pastikan UFW firewall hanya membuka port `80`/`443` dan memblokir `3000`/`5432` (`security/firewall-setup.sh`).
   - Blokir IP penyerang di Nginx/UFW bila berasal dari sumber tunggal, serta pastikan *rate limiting* `/api/auth/sign-in/email` aktif.
   - Jika `DP-2` terpenuhi, panggil `cabutKunci(keyId)` agar seluruh nota dari kunci kompromi ditolak `403`.
2. **Pemulihan (*Recovery*):**
   - Jalankan `scripts/buat-kunci-ed25519.mjs <keyId-baru>` dan perbarui `.env.local` pada server.
   - Jika `DP-3` terpenuhi, jalankan pemulihan backup PostgreSQL (`scripts/backup-restore-uji.ps1`) dan verifikasi integritas jumlah baris tabel.
   - Uji kembali endpoint utama dan verifikasi `scripts/cek-header.mjs` serta `nmap` sebelum membuka layanan penuh.
