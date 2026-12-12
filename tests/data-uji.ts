import { prisma } from "@/lib/prisma";
import type { Pengguna } from "@/lib/dal";

export const A: Pengguna = { id: "uji-a" };
export const B: Pengguna = { id: "uji-b" };

const akun = (p: Pengguna) => ({
  id: p.id,
  name: p.id,
  email: `${p.id}@contoh.test`,
  emailVerified: false,
  createdAt: new Date(),
  updatedAt: new Date(),
});

export async function buatDataUji() {
  await prisma.ulasan.deleteMany();
  await prisma.item.deleteMany();
  await prisma.user.deleteMany({
    where: { email: { endsWith: "@contoh.test" } },
  });
  await prisma.user.createMany({ data: [A, B].map(akun) });

  return prisma.item.create({
    data: {
      judul: "Durian Musang King Uji",
      kategori: "unggulan",
      deskripsi: "Data uji isolasi kepemilikan item.",
      tersedia: true,
      pemilikId: A.id,
    },
  });
}
