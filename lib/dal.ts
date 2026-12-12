import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export type Pengguna = { id: string };

export const ambilSesi = cache(async (): Promise<Pengguna | null> => {
  const sesi = await auth.api.getSession({ headers: await headers() });
  if (!sesi) return null;
  return { id: sesi.user.id };
});

// Untuk halaman: tanpa sesi langsung dialihkan ke /masuk
export async function sesiWajib(): Promise<Pengguna> {
  const p = await ambilSesi();
  if (!p) redirect("/masuk");
  return p;
}
