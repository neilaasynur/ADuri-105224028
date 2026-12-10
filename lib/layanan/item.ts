import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";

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
