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
