"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { skemaBuatItemApi } from "@/lib/validasi-api";
import { buatItemMilik, hapusItemMilik } from "@/lib/layanan/item";

export type StatusAksi = { pesan?: string };

const IdItem = z.coerce.number().int().positive();

export async function hapusItem(
  _s: StatusAksi,
  fd: FormData
): Promise<StatusAksi> {
  const p = await ambilSesi();
  if (!p) {
    return { pesan: "Silakan masuk terlebih dahulu." };
  }

  const id = IdItem.safeParse(fd.get("id"));
  if (!id.success) {
    return { pesan: "ID item tidak valid." };
  }

  const terhapus = await hapusItemMilik(p, id.data);
  if (!terhapus) {
    return { pesan: "Item tidak ditemukan." };
  }

  revalidatePath("/dasbor");
  return { pesan: "Item dihapus." };
}

export async function buatItem(
  _s: StatusAksi,
  fd: FormData
): Promise<StatusAksi> {
  const p = await ambilSesi();
  if (!p) {
    return { pesan: "Silakan masuk terlebih dahulu." };
  }
  if (!boleh(p, "item:buat")) {
    return { pesan: "Akses ditolak." };
  }

  const tersedia = fd.has("tersedia")
    ? fd.get("tersedia") === "on" || fd.get("tersedia") === "true"
    : true;

  const h = skemaBuatItemApi.safeParse({
    judul: fd.get("judul"),
    kategori: fd.get("kategori"),
    deskripsi: fd.get("deskripsi"),
    tersedia: String(tersedia),
  });
  if (!h.success) {
    return { pesan: "Periksa kembali isian formulir." };
  }

  await buatItemMilik(p, h.data);
  revalidatePath("/dasbor");
  return { pesan: "Item tersimpan." };
}
