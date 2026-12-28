import { expect, it } from "vitest";
import { boleh, type Izin, type Peran } from "./otorisasi";

// Satu baris matriks akses = satu kasus uji
it.each<[Peran, Izin, boolean]>([
  ["PENGGUNA", "item:buat", false],
  ["PENGGUNA", "item:kelola-semua", false],
  ["PENGGUNA", "pengguna:lihat", false],
  ["PENGGUNA", "pengguna:ubah-peran", false],
  ["ADMIN", "item:buat", true],
  ["ADMIN", "item:kelola-semua", true],
  ["ADMIN", "pengguna:lihat", true],
  ["ADMIN", "pengguna:ubah-peran", true],
])("%s, izin %s: %s", (peran, izin, hasil) => {
  expect(boleh({ id: "u-uji", peran }, izin)).toBe(hasil);
});
