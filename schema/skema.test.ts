import { describe, expect, it } from "vitest";
import { skemaItem } from "./skema";

const sah = {
  judul: "Durian Musang King",
  kategori: "premium",
  deskripsi: "Daging lembut creamy berwarna keemasan.",
};

describe("skemaItem", () => {
  it.each([
    ["data lengkap", sah],
    ["judul tepat 3 karakter", { ...sah, judul: "abc" }],
  ])("menerima %s", (_, data) => {
    expect(skemaItem.safeParse(data).success).toBe(true);
  });

  it.each([
    ["judul 2 karakter", { ...sah, judul: "ab" }, "judul"],
    ["judul hanya spasi", { ...sah, judul: "   " }, "judul"],
    ["kategori di luar pilihan", { ...sah, kategori: "energi" }, "kategori"],
    ["deskripsi kurang dari 10 karakter", { ...sah, deskripsi: "pendek" }, "deskripsi"],
  ])("menolak %s pada field yang tepat", (_, data, field) => {
    const hasil = skemaItem.safeParse(data);
    expect(hasil.success).toBe(false);
    expect(hasil.error?.issues[0].path).toEqual([field]);
  });

  it("menolak field tambahan pemilikId (mass assignment)", () => {
    const hasil = skemaItem.safeParse({ ...sah, pemilikId: "u-lain" });
    expect(hasil.success).toBe(false);
  });
});
