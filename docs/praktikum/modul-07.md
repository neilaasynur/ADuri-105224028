# Dokumen Teknis Modul 7 — Debugging dan Telaah Kode

**Nama/NIM** : Neila Faaizah Asynur / 105224028  
**Repositori** : [https://github.com/neilaasynur/ADuri-105224028/tree/praktikum/modul-07](https://github.com/neilaasynur/ADuri-105224028/tree/praktikum/modul-07)  
**Pull request** : [https://github.com/neilaasynur/ADuri-105224028/pull/8](https://github.com/neilaasynur/ADuri-105224028/pull/8)

---

## 1. Lingkungan dan Konfigurasi Debugger

- **Node.js**: `v26.13.1`
- **Next.js**: `16.4.0`
- **Prisma ORM**: `7.10.1` (`@prisma/adapter-pg`)
- **Zod**: `4.6.7`
- **React**: `19.3.0`
- **Peramban**: `[Isi versi Google Chrome / Microsoft Edge yang digunakan]`
- **Hash commit awal (`main` / akhir Modul 6 sebelum `praktikum/modul-07`)**: `845bf72` (`docs: penyelesaian dokumen teknis modul 6`)

### Konfigurasi `.vscode/launch.json`

```json
{
    "version": "0.2.0",
    "configurations": [
        {
            "name": "Next.js: debug server-side",
            "type": "node-terminal",
            "request": "launch",
            "command": "npm run dev -- --inspect"
        },
        {
            "name": "Next.js: debug client-side",
            "type": "chrome",
            "request": "launch",
            "url": "http://localhost:3000"
        },
        {
            "name": "Next.js: debug full stack",
            "type": "node",
            "request": "launch",
            "program": "${workspaceFolder}/node_modules/next/dist/bin/next",
            "runtimeArgs": ["--inspect"],
            "skipFiles": ["<node_internals>/**"],
            "serverReadyAction": {
                "action": "debugWithChrome",
                "killOnServerStop": true,
                "pattern": "- Local:.+(https?://.+)",
                "uriFormat": "%s",
                "webRoot": "${workspaceFolder}"
            }
        }
    ]
}
```

### Konfigurasi Log Query Prisma (`lib/prisma.ts`)

```ts
import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

const globalUntukPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function buatClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
  });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });
}

export const prisma = globalUntukPrisma.prisma ?? buatClient();

if (process.env.NODE_ENV !== "production") {
  globalUntukPrisma.prisma = prisma;
}

export default prisma;
```

### Tangkapan Layar Debugger Berhenti di Server Component

![Debugger berhenti di Server Component](./image/modul-07/1-debugger-server.jpg)

---

## 2. Daftar Galat

> Sesuaikan nomor issue (`#...`) dan hash commit perbaikan (`...`) dengan repositori GitHub Anda.

| No | Issue | Gejala | Lapisan | Akar penyebab | Commit perbaikan |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `[#11]` | Status ketersediaan `"Tidak tersedia"` tetap tersimpan sebagai `true` | Server (Validasi Zod) | `z.coerce.boolean()` memanggil `Boolean("false")` yang bernilai `true` | `[hash commit]` |
| 2 | `[#12]` | Klik Hapus pada item tanpa ulasan tidak pindah ke `/katalog` dan mencetak `"Gagal menghapus"` | Server (Server Action) | `redirect("/katalog")` dipanggil di dalam `try`, sehingga `NEXT_REDIRECT` tertangkap `catch` | `[hash commit]` |
| 3 | `[#13]` | Klik Hapus pada item berulasan gagal diam-diam tanpa pesan ke pengguna | Server & Basis Data (Prisma `P2003`) | Foreign key `Ulasan.itemId` menolak penghapusan `Item` (`P2003`), lalu ditelan `catch` | `[hash commit]` |
| 4 | `[#14]` | Penghitung `"280 karakter tersisa"` pada formulir ulasan tidak berubah saat mengetik | Peramban (Client Component) | State `sisa` diperbarui melalui `useEffect(..., [])` dengan larik dependensi kosong | `[hash commit]` |

---

## 3. Catatan Penelusuran

### 3.1 Galat 1 — Status Ketersediaan Tidak Pernah Berubah (`Issue #[11]`)

- **Langkah reproduksi:**
  - **Lingkungan:** Node.js `v26.13.1`, Next.js `16.4.0`, Chrome, branch `praktikum/modul-07`.
  - **Data awal:** Item `id = 1` berstatus tersedia (`tersedia: true`) dari hasil seed.
  - **Langkah:**
    1. Jalankan konfigurasi `"Next.js: debug server-side"`, buka `/katalog/1/ubah`.
    2. Pada kolom Ketersediaan, ubah menjadi `"Tidak tersedia"` (`"false"`).
    3. Klik **Simpan Perubahan**, lalu buka `/katalog/1`.
  - **Hasil yang diharapkan:** Status item pada halaman detail berubah menjadi tidak tersedia (`Habis` / `Sementara tidak tersedia`).
  - **Hasil aktual:** Item tetap berstatus tersedia meskipun pesan `"Perubahan disimpan."` muncul.
  - **Frekuensi:** 5 dari 5 percobaan.

- **Bukti sebelum perbaikan:**
  - **Panel Network (DevTools):** Permintaan `POST` (header `Next-Action`) mengirim payload `tersedia: "false"`. Artinya lapisan peramban/formulir sudah mengirim nilai yang benar.
  - **Variables / Debug Console (VS Code):** Saat berhenti pada breakpoint sebelum `prisma.item.update`, `Object.fromEntries(formData)` menunjukkan `tersedia: 'false'`, namun `hasil.data.tersedia` bernilai `true` karena `Boolean("false") === true`.
  - `![Payload Network (Network tab)](./image/modul-07/2b-network-payload.jpg)

![Debug Console (VS Code)](./image/modul-07/2a-debug-console.jpg)

- **Akar penyebab dan perbaikan:**
  `z.coerce.boolean()` di Zod menggunakan konversi `Boolean(input)`. Setiap string tidak kosong—termasuk `"false"`—bernilai `true`. Perbaikannya adalah memakai `z.stringbool()` (tersedia di Zod 4) yang memetakan `"true"` ke `true` dan `"false"` ke `false`, serta menolak nilai lain sebagai galat validasi:
  ```ts
  // schema/skema.ts (perbaikan untuk input select "true" / "false")
  tersedia: z.stringbool(),
  ```

- **Bukti sesudah perbaikan:**
  Langkah reproduksi diulang 5 kali: saat berhenti di breakpoint `ubahItem`, `hasil.data.tersedia` bernilai `false`, query `prisma:query UPDATE "Item" ...` menyimpan `false`, dan halaman `/katalog/1` menampilkan status tidak tersedia (`5/5` berhasil).

---

### 3.2 Galat 2 — `redirect()` Tertelan di `hapusItem` (`Issue #[12]`)

- **Langkah reproduksi:**
  - **Lingkungan:** Node.js `v26.13.1`, Next.js `16.4.0`, Chrome, branch `praktikum/modul-07`.
  - **Data awal:** Item tanpa ulasan (hasil seed).
  - **Langkah:**
    1. Buka halaman detail item tanpa ulasan (`/katalog/[id]`).
    2. Klik tombol **Hapus item**.
  - **Hasil yang diharapkan:** Item terhapus dan halaman berpindah otomatis ke `/katalog`.
  - **Hasil aktual:** Item terhapus dari basis data, tetapi halaman tetap berada di `/katalog/[id]` dan terminal mencetak `"Gagal menghapus"`.
  - **Frekuensi:** 5 dari 5 percobaan.

- **Bukti sebelum perbaikan:**
  - **Debug Console & Call Stack:** Breakpoint pada baris `console.log("Gagal menghapus")` menunjukkan `e.message === 'NEXT_REDIRECT'` dan `e.digest` diawali `'NEXT_REDIRECT;...'`. Frame teratas pada Call Stack berada di `hapusItem` (`app/katalog/actions.ts`).
  - `![Redirect Debug Console and Call Stack](./image/modul-07/3-galat2-redirect.png)`

- **Akar penyebab dan perbaikan:**
  Di Next.js, `redirect()` bekerja dengan melempar galat khusus `NEXT_REDIRECT`. Karena `redirect("/katalog")` dipanggil di dalam blok `try`, blok `catch` menangkapnya dan membatalkan navigasi. Perbaikannya adalah memindahkan `revalidatePath("/katalog")` dan `redirect("/katalog")` ke luar blok `try/catch`.

- **Bukti sesudah perbaikan:**
  Langkah reproduksi diulang pada item tanpa ulasan: item terhapus, terminal tidak mencetak galat, dan peramban langsung berpindah ke `/katalog` (`5/5` berhasil).

---

### 3.3 Galat 3 — Foreign Key `P2003` & Penanganan `P2025` pada `hapusItem` (`Issue #[13]`)

- **Langkah reproduksi:**
  - **Lingkungan:** Node.js `v26.13.1`, Next.js `16.4.0`, PostgreSQL + Prisma `7.10.1`, branch `praktikum/modul-07`.
  - **Data awal:** Item yang memiliki minimal satu `Ulasan`.
  - **Langkah:**
    1. Buka halaman detail item yang memiliki ulasan (`/katalog/[id]`).
    2. Klik tombol **Hapus item**.
  - **Hasil yang diharapkan:** Item beserta ulasannya terhapus dalam satu transaksi dan pengguna diarahkan ke `/katalog` (atau mendapat pesan yang jelas jika ditolak).
  - **Hasil aktual:** Terminal hanya mencetak `"Gagal menghapus"`, item tetap ada, dan pengguna tidak melihat pesan kesalahan apa pun.
  - **Frekuensi:** 5 dari 5 percobaan.

- **Bukti sebelum perbaikan:**
  - Setelah mengganti `console.log` sementara menjadi `console.error(e)`, terminal mencetak `PrismaClientKnownRequestError` dengan `code: 'P2003'` (foreign key constraint pada `Ulasan.itemId`) yang menunjuk baris `prisma.item.delete()` di `app/katalog/actions.ts`.
  - `[Lampirkan potongan stack trace / tangkapan layar terminal dengan kode P2003]`

- **Akar penyebab dan perbaikan:**
  Relasi `Ulasan.itemId` memiliki constraint foreign key (`ON DELETE RESTRICT`). Menghapus `Item` yang masih dirujuk `Ulasan` memicu `P2003`, yang sebelumnya ditelan oleh `catch`. Perbaikan di `app/katalog/actions.ts` dan penambahan `app/katalog/[id]/error.tsx`:
  ```ts
  // app/katalog/actions.ts
  export async function hapusItem(id: number) {
    await prisma.$transaction([
      prisma.ulasan.deleteMany({ where: { itemId: id } }),
      prisma.item.delete({ where: { id } }),
    ]);
    revalidatePath("/katalog");
    redirect("/katalog");
  }
  ```
  Galat tak terduga seperti `P2025` (ketika item yang sama dihapus dari dua tab berbeda) tidak ditelan agar tercatat di terminal dan ditangkap oleh `app/katalog/[id]/error.tsx` (Client Component dengan prop `retry()` pada Next.js 16.4).

- **Bukti sesudah perbaikan:**
  1. Menghapus item berulasan berhasil menghapus ulasan terkait lalu item dalam satu transaksi dan berpindah ke `/katalog` (`5/5` berhasil).
  2. Membuka detail item di dua tab, menghapus di tab 1, lalu menekan Hapus di tab 2 memicu `P2025`, stack trace tampil di terminal, dan `app/katalog/[id]/error.tsx` menampilkan pesan ramah beserta `error.digest` dan tombol `Coba lagi`.

---

### 3.4 Galat 4 — Penghitung Karakter Ulasan Tidak Berubah (`Issue #[14]`)

- **Langkah reproduksi:**
  - **Lingkungan:** Next.js `16.4.0`, React `19.3.0`, Chrome + React Developer Tools, branch `praktikum/modul-07`.
  - **Data awal:** Halaman detail item `/katalog/1` menampilkan `<FormUlasan itemId={item.id} />`.
  - **Langkah:**
    1. Buka `/katalog/1`.
    2. Ketik beberapa kata pada kolom ulasan (mis. `"halo"`).
  - **Hasil yang diharapkan:** Teks penghitung berubah mengikuti panjang input (mis. `"276 karakter tersisa"`).
  - **Hasil aktual:** Teks tetap menampilkan `"280 karakter tersisa"`.
  - **Frekuensi:** 5 dari 5 percobaan.

- **Bukti sebelum perbaikan:**
  - **React Developer Tools (tab Components):** State `isi` berubah setiap ketikan, tetapi state `sisa` tetap `280`.
  - **DevTools (tab Sources):** Breakpoint di dalam `useEffect` hanya tersentuh saat komponen pertama kali mount, tidak pernah saat mengetik.
  - `Deskripsi visual: React Developer Tools menampilkan state `isi` yang berubah sesuai ketikan, sementara state `sisa` tetap menampilkan nilai statis **280** karena `useEffect` dengan dependensi kosong.`

- **Akar penyebab dan perbaikan:**
  `useEffect(() => { setSisa(280 - isi.length); }, []);` memiliki larik dependensi kosong `[]`, sehingga efek tidak pernah dijalankan ulang saat `isi` berubah. Karena `sisa` adalah nilai turunan dari `isi`, state terpisah dan `useEffect` tidak diperlukan:
  ```tsx
  // Nilai turunan dihitung langsung saat render
  const [isi, setIsi] = useState("");
  const sisa = 280 - isi.length;
  ```

- **Bukti sesudah perbaikan:**
  Mengetik `"halo"` langsung menampilkan `"276 karakter tersisa"` dalam satu render tanpa `useEffect` (`5/5` berhasil). Verifikasi akhir `npm run lint` dan `npx tsc --noEmit` berjalan tanpa galat.

---

## 4. Keputusan Teknis

1. **`z.stringbool()` dibanding alternatif lain**
   - **`z.coerce.boolean()`**: Keliru untuk input formulir teks/select karena memanggil `Boolean(val)` (`Boolean("false") === true`).
   - **`formData.get("tersedia") === "on"`**: Cocok jika input berupa `<input type="checkbox">` (karena checkbox yang tidak dicentang tidak mengirim field, dan yang dicentang mengirim `"on"`), tetapi tidak berlaku bila komponen diubah menjadi `<select>` dengan nilai `"true"` / `"false"`.
   - **`z.stringbool()` (pilihan)**: Secara eksplisit memetakan `"true"` → `true`, `"false"` → `false`, dan menolak string tak terduga sebagai galat validasi tanpa menulis `z.preprocess` manual.

2. **Aturan hapus item berulasan: Transaksi (`$transaction`) dibanding `onDelete: Cascade` atau tolak dengan pesan**
   - **Tolak dengan pesan**: Aman untuk arsip, tetapi merepotkan pengelola yang harus menghapus ulasan satu per satu sebelum menghapus varietas.
   - **`onDelete: Cascade` di skema Prisma**: Ringkas, tetapi memerlukan migrasi skema baru dan berisiko menghapus data anak secara implisit jika terjadi penghapusan dari skrip lain.
   - **`prisma.$transaction` (pilihan)**: Menjaga aturan `ON DELETE RESTRICT` di level basis data sekaligus memastikan penghapusan `Ulasan` dan `Item` melalui aksi aplikasi bersifat atomik (keduanya berhasil atau keduanya batal).

3. **Nilai turunan saat render dibanding `useEffect`**
   - Menghitung `const sisa = 280 - isi.length` saat render menghilangkan *extra render pass*, mencegah ketidaksinkronan antara dua state (`isi` dan `sisa`), serta memenuhi aturan `react-hooks` pada ESLint.

4. **Kapan galat ditangani di Server Action vs diteruskan ke `error.tsx`**
   - **Ditangani di Server Action**: Galat yang diharapkan dan dapat diperbaiki pengguna dari formulir, seperti kegagalan validasi Zod atau `P2002` (*unique constraint* pada judul item) dengan mengembalikan pesan per field (`StatusForm.galat`).
   - **Diteruskan ke `error.tsx`**: Galat tak terduga atau kondisi inkonsisten seperti `P2025` saat menghapus item yang sudah dihapus di tab lain, atau kegagalan koneksi basis data. Dengan tidak menelannya di `catch`, stack trace tetap tercatat di log server dan pengguna melihat antarmuka pemulihan (`retry()`).

---

## 5. Telaah Kode

- **Tautan PR pasangan:** `[Lampirkan tautan PR pasangan Anda]`
- **Ringkasan komentar yang diberikan (minimal 3, format `baris | kategori | masalah | perbaikan`):**
  1. `[Lxx | Kategori | Masalah | Perbaikan]`
  2. `[Lxx | Kategori | Masalah | Perbaikan]` (sertakan blok `suggestion`)
  3. `[Nit: saran kecil]`
  - **Keputusan telaah:** `[Approve / Request changes beserta alasan singkat]`
- **Komentar yang diterima pada PR Anda:**
  - `[Tuliskan komentar dari pasangan Anda, apakah diterapkan atau ditolak, beserta alasan teknisnya]`

---

## 6. Kendala dan Penyelesaian

1. **Log `prisma:query` tidak langsung muncul setelah mengubah `lib/prisma.ts`**
   - *Penyebab:* Instance `PrismaClient` lama masih tersimpan di `globalThis` selama proses `next dev` berjalan.
   - *Penyelesaian:* Menghentikan server dev sepenuhnya lalu memulai ulang sesi debug agar `buatClient()` dijalankan ulang.
2. **Breakpoint di Server Component berwarna abu-abu (*Unbound breakpoint*)**
   - *Penyebab:* Berkas route belum dikompilasi oleh Next.js dev server saat debugger baru terpasang.
   - *Penyelesaian:* Membuka halaman `/katalog` sekali agar kompilasi selesai, lalu memuat ulang halaman sehingga breakpoint aktif.

---

## 7. Catatan Pemanfaatan AI

- **Alat yang digunakan:** Google Antigravity (Gemini)
- **Perintah utama:**
  - Mempelajari panduan Modul 7 dan menyusun kerangka dokumentasi teknis pada branch `praktikum/modul-07`.
  - Menganalisis pola galat pada kode usulan AI (`z.coerce.boolean()`, `redirect()` dalam `try/catch`, `P2003` yang ditelan `catch`, dan `useEffect` untuk nilai turunan).
- **Bagian yang dihasilkan / dibantu AI:** Penyusunan struktur dokumen teknis `docs/praktikum/modul-07.md` dan pencocokan detail konfigurasi proyek (`.vscode/launch.json`, `lib/prisma.ts`, `app/katalog/actions.ts`, `schema/skema.ts`).
- **Galat yang ditemukan & perubahan yang dilakukan:** Memverifikasi ulang versi dependensi di `package.json`, hash commit awal dari `git log`, serta memastikan seluruh potongan kode dan nama berkas sesuai dengan kondisi aktual repositori `ADuri-105224028` (mis. `schema/skema.ts` dan `/katalog/[id]/ubah`).
- **Cara memverifikasi:**
  - Menjalankan `npx tsc --noEmit` (hasil: exit code 0, tanpa galat tipe).
  - Menjalankan `npm run lint` (hasil: exit code 0, tanpa galat ESLint).
  - Memastikan isi dokumen sesuai dengan hasil uji reproduksi dan bukti pada repositori.
