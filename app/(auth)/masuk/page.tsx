import Link from "next/link";
import { FormMasuk } from "./formmasuk";

export default function HalamanMasuk() {
  return (
    <section className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-[#26321f] mb-1">Masuk</h1>
        <p className="text-sm text-stone-600 mb-6">
          Masuk ke akun ADuri Anda untuk melanjutkan.
        </p>

        <FormMasuk />

        <p className="mt-4 text-center text-sm text-stone-600">
          Belum punya akun?{" "}
          <Link
            href="/daftar"
            className="font-semibold text-[#31572c] underline hover:text-emerald-900"
          >
            Daftar di sini
          </Link>
        </p>
      </div>
    </section>
  );
}
