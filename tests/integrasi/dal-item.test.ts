import { beforeEach, describe, expect, it } from "vitest";
import {
  buatItemMilik,
  daftarItemMilik,
  hapusItemMilik,
} from "@/lib/layanan/item";
import { prisma } from "@/lib/prisma";
import { bersihkanDb, buatAkunUji, buatItemUji } from "../fixture";

let a: { id: string; peran: "PENGGUNA" | "ADMIN" };
let b: { id: string; peran: "PENGGUNA" | "ADMIN" };

beforeEach(async () => {
  await bersihkanDb();
  const userA = await buatAkunUji("pemilik-a");
  const userB = await buatAkunUji("pemilik-b");
  a = { id: userA.id, peran: "PENGGUNA" };
  b = { id: userB.id, peran: "PENGGUNA" };
  await buatItemUji(a.id, "Durian Tembaga A");
});

describe("DAL item dengan basis data uji", () => {
  it("daftarItemMilik hanya mengembalikan item milik pemanggil", async () => {
    await buatItemUji(b.id, "Durian Bawor B", "lokal");
    const hasil = await daftarItemMilik(a);
    expect(hasil.map((i) => i.judul)).toEqual(["Durian Tembaga A"]);
  });

  it("buatItemMilik menyimpan item dengan pemilikId pemanggil", async () => {
    const dibuat = await buatItemMilik(a, {
      judul: "Durian Musang King A",
      kategori: "premium",
      deskripsi: "Deskripsi item uji minimal sepuluh karakter.",
      tersedia: true,
    });
    expect(dibuat.pemilikId).toBe(a.id);
    const diDb = await prisma.item.findUnique({ where: { id: dibuat.id } });
    expect(diDb?.pemilikId).toBe(a.id);
  });

  it("menghapus item milik pengguna lain tidak menghapus apa pun", async () => {
    const milikB = await buatItemUji(b.id, "Jangan dihapus B");
    const terhapus = await hapusItemMilik(a, milikB.id);
    expect(terhapus).toBe(false);
    expect(await prisma.item.count({ where: { id: milikB.id } })).toBe(1);
  });
});
