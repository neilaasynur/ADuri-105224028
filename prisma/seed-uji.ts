import { prisma } from "@/lib/prisma";
import { bersihkanDb, buatAkunUji, buatItemUji } from "../tests/fixture";

async function main() {
  await bersihkanDb();
  const p1 = await buatAkunUji("pengguna1");
  const p2 = await buatAkunUji("pengguna2");
  await buatAkunUji("admin", "ADMIN");

  await buatItemUji(p1.id, "Durian Tembaga Pemilik Satu", "unggulan", 9001);
  await buatItemUji(p2.id, "Durian Bawor Pemilik Dua", "lokal", 9002);

  console.log("Seed uji selesai: 3 akun dan 2 item sintetis.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
