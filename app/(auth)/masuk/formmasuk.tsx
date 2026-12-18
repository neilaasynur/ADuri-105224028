"use client";

import { useActionState } from "react";
import { masuk } from "../actions";

export function FormMasuk() {
  const [status, aksi, pending] = useActionState(masuk, {});

  return (
    <form action={aksi} className="space-y-4">
      <div>
        <label htmlFor="email" className="block text-sm font-semibold mb-1">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-semibold mb-1">
          Kata sandi
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-[#31572c] hover:bg-emerald-900 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
      >
        {pending ? "Memproses..." : "Masuk"}
      </button>

      <p aria-live="polite" className="text-sm text-red-700 min-h-[1.25rem]">
        {status.pesan}
      </p>
    </form>
  );
}
