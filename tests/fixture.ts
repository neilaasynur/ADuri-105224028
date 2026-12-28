import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Peran } from "@/lib/otorisasi";

export type KategoriUji = "lokal" | "unggulan" | "premium";

export async function bersihkanDb() {
  await prisma.ulasan.deleteMany();
  await prisma.item.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
}

export async function buatAkunUji(
  nama: string,
  peran: Peran = "PENGGUNA",
) {
  const res = await auth.api.signUpEmail({
    body: {
      name: nama,
      email: `${nama}@uji.local`,
      password: process.env.SANDI_UJI ?? "Sandi-Uji-Lokal-2026!",
    },
  });

  if (peran === "ADMIN") {
    return prisma.user.update({
      where: { id: res.user.id },
      data: { role: "ADMIN" },
    });
  }

  return prisma.user.findUniqueOrThrow({
    where: { id: res.user.id },
  });
}

export async function buatItemUji(
  pemilikId: string,
  judul: string,
  kategori: KategoriUji = "unggulan",
  id?: number,
) {
  return prisma.item.create({
    data: {
      ...(id !== undefined ? { id } : {}),
      judul,
      kategori,
      deskripsi: "Data sintetis untuk pengujian otomatis Modul 12.",
      tersedia: true,
      pemilikId,
    },
  });
}
