import Link from "next/link";
import { FormDaftar } from "./formdaftar";

export default function HalamanDaftar() {
  return (
    <section className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-[#26321f] mb-1">Daftar Akun</h1>
        <p className="text-sm text-stone-600 mb-6">
          Buat akun baru untuk mulai menggunakan ADuri.
        </p>

        <FormDaftar />

        <p className="mt-4 text-center text-sm text-stone-600">
          Sudah punya akun?{" "}
          <Link
            href="/masuk"
            className="font-semibold text-[#31572c] underline hover:text-emerald-900"
          >
            Masuk di sini
          </Link>
        </p>
      </div>
    </section>
  );
}
