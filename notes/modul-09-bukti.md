# Bukti Pengujian Modul 9 — Bagian 1 (Layanan Cuaca Eksternal)

## 1. Pengujian `GET /api/v1/cuaca` (Status 200 OK)

```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
cache-control: no-store
content-type: application/json
Date: Tue, 08 Dec 2026 15:54:46 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"suhuC":26.9,"waktu":"2026-12-09T22:45"}
```

## 2. Pengujian `GET /api/v1/cuaca` saat Layanan Eksternal Tidak Tersedia (Status 503 Service Unavailable)

Mengubah sementara `CUACA_API_URL` ke `https://api.open-meteo.invalid/v1/forecast`:

```http
HTTP/1.1 503 Service Unavailable
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
content-type: application/problem+json
Date: Tue, 08 Dec 2026 15:55:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"type":"https://aduri.id/probs/service-unavailable","title":"Service Unavailable","status":503,"detail":"Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.","instance":"/api/v1/cuaca"}
```

Log server yang tercatat:

```text
cuaca: gagal TypeError
```

## 3. Bukti Uji Mutasi (Bagian 5)

Saat status pada `problemValidasi` di `lib/problem-details.ts` diubah sementara dari `422` menjadi `400`, `npm run test:run` gagal pada 3 kasus validasi (termasuk `"judul kosong"`):

```text
 ❯ tests/api/item.test.ts (7 tests | 2 failed)
   × judul kosong
   × kategori di luar pilihan
 ❯ tests/api/item-id.test.ts (6 tests | 1 failed)
   × PATCH 422 untuk judul kosong tanpa membatalkan cache

AssertionError: expected 400 to be 422 // Object.is equality
- Expected: 422
+ Received: 400

Test Files  2 failed | 2 passed (4)
Tests  3 failed | 16 passed (19)
```

Setelah kode dikembalikan ke `422`, seluruh 19 uji pada 4 berkas kembali lulus (`Test Files 4 passed (4)`, `Tests 19 passed (19)`).
