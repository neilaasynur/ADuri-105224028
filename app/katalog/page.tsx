import type { Metadata } from "next";
import { Suspense } from "react";
import Bagian from "@/components/Bagian";
import DaftarItem from "@/components/DaftarItem";
import KartuCuaca from "@/components/KartuCuaca";
import { daftarItemPublik } from "@/lib/layanan/item";

export const metadata: Metadata = {
  title: "Katalog | ADuri Kebun Durian Riau",
  description: "Daftar katalog varietas durian panen kebun keluarga Asynur berbasis PostgreSQL dan Prisma ORM 7.",
};

export default async function HalamanKatalog() {
  const { items, diambilPada } = await daftarItemPublik();
  const waktuWib = new Date(diambilPada).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
  });

  return (
    <main id="konten" className="mx-auto max-w-6xl p-4 sm:p-8">
      <div className="border-b border-[#dedbcf] pb-4 mb-6">
        <h1 className="text-3xl font-extrabold text-[#26321f]">Katalog Varietas Durian</h1>
        <p className="text-sm text-neutral-600 mt-1">
          Inventaris panen durian Kampar & Pekanbaru yang tersimpan langsung di basis data PostgreSQL.
        </p>
        <p className="text-xs text-neutral-500 mt-2">
          Data diambil pukul {waktuWib} WIB
        </p>
        <Suspense
          fallback={
            <p className="mt-3 text-xs text-neutral-500">Memuat suhu kebun…</p>
          }
        >
          <KartuCuaca />
        </Suspense>
      </div>
      <Bagian id="daftar" judul="Daftar Item">
        <DaftarItem items={items} />
      </Bagian>
    </main>
  );
}
