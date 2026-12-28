import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("@/lib/layanan/item", () => ({
  buatItemMilik: vi.fn(),
  hapusItemMilik: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { ambilSesi } from "@/lib/dal";
import { buatItemMilik, hapusItemMilik } from "@/lib/layanan/item";
import { buatItem, hapusItem } from "./actions";

function form(isi: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(isi)) fd.set(k, v);
  return fd;
}

const awal = {};
const sah = {
  judul: "Durian Uji Kebun",
  kategori: "unggulan",
  deskripsi: "Deskripsi varietas durian uji minimal sepuluh karakter.",
};

describe("buatItem (Server Action)", () => {
  it("tanpa sesi: ditolak dan DAL tidak dipanggil", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const hasil = await buatItem(awal, form(sah));
    expect(hasil.pesan).toBe("Silakan masuk terlebih dahulu.");
    expect(buatItemMilik).not.toHaveBeenCalled();
  });

  it("peran PENGGUNA tanpa izin item:buat: ditolak dan DAL tidak dipanggil", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    const hasil = await buatItem(awal, form(sah));
    expect(hasil.pesan).toBe("Akses ditolak.");
    expect(buatItemMilik).not.toHaveBeenCalled();
  });

  it("pemilik diambil dari sesi, bukan dari formulir", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-admin", peran: "ADMIN" });
    const hasil = await buatItem(awal, form({ ...sah, pemilikId: "u-2" }));
    expect(hasil.pesan).toBe("Item tersimpan.");
    expect(buatItemMilik).toHaveBeenCalledWith(
      { id: "u-admin", peran: "ADMIN" },
      expect.objectContaining({ judul: sah.judul }),
    );
  });
});

describe("hapusItem (Server Action)", () => {
  it("tanpa sesi: ditolak dan DAL tidak dipanggil", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const hasil = await hapusItem(awal, form({ id: "10" }));
    expect(hasil.pesan).toBe("Silakan masuk terlebih dahulu.");
    expect(hapusItemMilik).not.toHaveBeenCalled();
  });

  it("meneruskan pengguna dari sesi dan id numerik ke DAL", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-1", peran: "PENGGUNA" });
    vi.mocked(hapusItemMilik).mockResolvedValue(true);
    const hasil = await hapusItem(awal, form({ id: "10" }));
    expect(hasil.pesan).toBe("Item dihapus.");
    expect(hapusItemMilik).toHaveBeenCalledWith(
      { id: "u-1", peran: "PENGGUNA" },
      10,
    );
  });
});
