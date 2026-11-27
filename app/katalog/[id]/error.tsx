"use client"; // error boundary harus Client Component

import { useEffect } from "react";
import Link from "next/link";

export default function GalatItem({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto max-w-xl my-8 rounded-2xl border border-red-200 bg-[#faf8f1] p-6 shadow-sm"
    >
      <h2 className="text-xl font-bold text-[#26321f]">Item gagal diproses</h2>
      <p className="mt-2 text-sm text-neutral-600">
        Terjadi galat saat memproses data item. Item mungkin sudah dihapus atau sedang tidak tersedia.
      </p>
      <p className="mt-2 text-xs font-mono text-neutral-500">
        Kode rujukan: {error.digest ?? "tidak ada"}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-xl bg-[#31572c] px-4 py-2 text-sm font-bold text-white shadow hover:bg-[#26321f] transition-colors cursor-pointer"
        >
          Coba lagi
        </button>
        <Link
          href="/katalog"
          className="rounded-xl border border-[#dedbcf] bg-white px-4 py-2 text-sm font-semibold text-[#26321f] hover:bg-neutral-100 transition-colors"
        >
          Kembali ke Katalog
        </Link>
      </div>
    </div>
  );
}
