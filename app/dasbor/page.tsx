import { Suspense } from "react";
import { sesiWajib } from "@/lib/dal";
import { daftarItemMilik } from "@/lib/layanan/item";
import { FormHapusItem } from "./form-hapus-item";

export default function HalamanDasbor() {
  return (
    <main id="konten" className="mx-auto max-w-6xl p-4 sm:p-6">
      <h1 className="text-3xl font-bold text-[#26321f]">Item Saya</h1>
      <Suspense fallback={<p className="mt-4 text-stone-600">Memuat item Anda...</p>}>
        <DaftarMilik />
      </Suspense>
    </main>
  );
}

async function DaftarMilik() {
  const p = await sesiWajib();
  const items = await daftarItemMilik(p);

  if (items.length === 0) {
    return <p className="mt-4 text-stone-600">Belum ada item.</p>;
  }

  return (
    <ul className="mt-4 space-y-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-center justify-between rounded-lg border border-stone-200 bg-white p-3 shadow-sm"
        >
          <div>
            <span className="font-medium text-[#26321f]">{item.judul}</span>
            <span className="ml-2 text-xs uppercase tracking-wide text-stone-500">
              {item.kategori}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-stone-600">
              {item.tersedia ? "Tersedia" : "Habis"}
            </span>
            <FormHapusItem id={item.id} />
          </div>
        </li>
      ))}
    </ul>
  );
}
