"use client";

import { useEffect } from "react";

export default function KatalogError({
  error,
  reset: retry,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("galat katalog", error.digest);
  }, [error]);

  return (
    <main id="konten" role="alert" className="mx-auto max-w-6xl p-4 sm:p-8">
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-6 sm:p-8 space-y-3">
        <h1 className="text-2xl font-extrabold text-red-900">
          Katalog gagal dimuat
        </h1>
        <p className="text-sm text-red-800">
          Periksa koneksi Anda, lalu coba lagi.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-2 inline-flex items-center rounded-xl bg-[#31572c] px-4 py-2 text-sm font-semibold text-white shadow hover:bg-[#26321f] transition-colors"
        >
          Coba lagi
        </button>
      </div>
    </main>
  );
}
