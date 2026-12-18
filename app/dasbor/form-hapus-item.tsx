"use client";

import { useActionState } from "react";
import { hapusItem } from "./actions";

export function FormHapusItem({ id }: { id: number }) {
  const [status, aksi, pending] = useActionState(hapusItem, {});

  return (
    <form action={aksi} className="flex items-center gap-2">
      {/* nilai id dapat diubah pengguna; server tetap memeriksa pemilik */}
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="rounded border border-red-300 px-3 py-1 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 cursor-pointer"
      >
        {pending ? "Menghapus..." : "Hapus"}
      </button>
      <span aria-live="polite" className="text-sm text-stone-600">
        {status.pesan}
      </span>
    </form>
  );
}
