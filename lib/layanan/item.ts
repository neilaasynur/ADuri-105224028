import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { Pengguna } from "@/lib/dal";
import type { MasukanBuatItemApi } from "@/lib/validasi-api";

export async function daftarItemPublik() {
  "use cache";
  cacheLife("hours");
  cacheTag("item");

  const items = await prisma.item.findMany({
    select: {
      id: true,
      judul: true,
      kategori: true,
      deskripsi: true,
      tersedia: true,
      gambar: true,
    },
    orderBy: { id: "asc" },
  });

  return {
    items,
    diambilPada: new Date().toISOString(),
  };
}

export function daftarItemMilik(p: Pengguna) {
  return prisma.item.findMany({
    where: { pemilikId: p.id },
    select: { id: true, judul: true, kategori: true, tersedia: true },
    orderBy: { id: "desc" },
  });
}

export async function hapusItemMilik(p: Pengguna, id: number) {
  const hasil = await prisma.item.deleteMany({
    where: { id, pemilikId: p.id },
  });
  return hasil.count > 0;
}

export function buatItemMilik(p: Pengguna, data: MasukanBuatItemApi) {
  return prisma.item.create({
    data: { ...data, pemilikId: p.id },
  });
}
