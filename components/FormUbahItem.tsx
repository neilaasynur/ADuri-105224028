"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ubahItem } from "@/app/katalog/actions";
import type { Item } from "@/lib/tipe";
import type { StatusForm } from "@/lib/status-form";

const awal: StatusForm = {};

export default function FormUbahItem({ item }: { item: Item }) {
  const [status, aksi, pending] = useActionState(
    ubahItem.bind(null, item.id),
    awal
  );
  const g = status.galat;

  return (
    <form action={aksi} className="space-y-6 bg-white p-6 sm:p-8 rounded-2xl border border-[#dedbcf] shadow-sm">
      {status.pesan && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900 font-semibold"
        >
          {status.pesan}
        </div>
      )}

      {/* Kolom 1: Judul */}
      <div>
        <label htmlFor="judul" className="block text-xs sm:text-sm font-bold text-[#26321f]">
          Nama / Judul Item <span className="text-red-500">*</span>:
        </label>
        <input
          id="judul"
          name="judul"
          type="text"
          defaultValue={item.judul}
          className={`mt-1.5 block w-full rounded-xl border border-[#dedbcf] bg-[#faf8f1] px-3.5 py-2.5 text-sm text-[#26321f] focus:outline-none focus:ring-2 focus:ring-[#31572c] ${
            g?.judul ? "border-red-500 bg-red-50/40" : ""
          }`}
        />
        {g?.judul && (
          <p className="mt-1 text-xs text-red-600 font-medium">⚠️ {g.judul[0]}</p>
        )}
      </div>

      {/* Kolom 2: Kategori */}
      <div>
        <label htmlFor="kategori" className="block text-xs sm:text-sm font-bold text-[#26321f]">
          Kategori Item <span className="text-red-500">*</span>:
        </label>
        <select
          id="kategori"
          name="kategori"
          defaultValue={item.kategori}
          className="mt-1.5 block w-full rounded-xl border border-[#dedbcf] bg-[#faf8f1] px-3.5 py-2.5 text-sm text-[#26321f] focus:outline-none focus:ring-2 focus:ring-[#31572c]"
        >
          <option value="lokal">lokal</option>
          <option value="unggulan">unggulan</option>
          <option value="premium">premium</option>
          <option value="energi">energi</option>
          <option value="lingkungan">lingkungan</option>
          <option value="kampus">kampus</option>
        </select>
      </div>

      {/* Kolom 3: Deskripsi */}
      <div>
        <label htmlFor="deskripsi" className="block text-xs sm:text-sm font-bold text-[#26321f]">
          Deskripsi Lengkap <span className="text-red-500">*</span>:
        </label>
        <textarea
          id="deskripsi"
          name="deskripsi"
          rows={4}
          defaultValue={item.deskripsi}
          className={`mt-1.5 block w-full rounded-xl border border-[#dedbcf] bg-[#faf8f1] px-3.5 py-2.5 text-sm text-[#26321f] focus:outline-none focus:ring-2 focus:ring-[#31572c] ${
            g?.deskripsi ? "border-red-500 bg-red-50/40" : ""
          }`}
        />
        {g?.deskripsi && (
          <p className="mt-1 text-xs text-red-600 font-medium">⚠️ {g.deskripsi[0]}</p>
        )}
      </div>

      {/* Kolom 4: Ketersediaan */}
      <div>
        <label htmlFor="tersedia" className="block text-xs sm:text-sm font-bold text-[#26321f]">
          Ketersediaan
        </label>
        <select
          id="tersedia"
          name="tersedia"
          defaultValue={String(item.tersedia)}
          className="mt-1.5 block w-full rounded-xl border border-[#dedbcf] bg-[#faf8f1] px-3.5 py-2.5 text-sm text-[#26321f] focus:outline-none focus:ring-2 focus:ring-[#31572c]"
        >
          <option value="true">Tersedia</option>
          <option value="false">Tidak tersedia</option>
        </select>
      </div>

      <div className="flex items-center gap-4 pt-4 border-t border-[#dedbcf]">
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-[#31572c] px-6 py-2.5 text-sm font-bold text-white shadow hover:bg-[#26321f] disabled:opacity-50 transition-colors"
        >
          {pending ? "Menyimpan Perubahan..." : "Simpan Perubahan"}
        </button>
        <Link href={`/katalog/${item.id}`} className="text-xs font-semibold text-neutral-500 hover:underline">
          Batal
        </Link>
      </div>
    </form>
  );
}
