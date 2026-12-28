import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { manajerKunciNota } from "@/lib/key-manager";
import { bacaJson, problemValidasi } from "@/lib/problem-details";

const skemaVerifikasiNota = z.strictObject({
  payload: z.record(z.string(), z.unknown()),
  keyId: z.string().trim().min(2).max(40),
  tandaTangan: z.string().trim().min(10),
});

// POST /api/v1/nota/verifikasi — Memverifikasi keaslian nota pesanan menggunakan kunci publik Ed25519
export async function POST(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const json = await bacaJson(request, instance);
  if (!json.ok) {
    return json.response;
  }

  const hasil = skemaVerifikasiNota.safeParse(json.data);
  if (!hasil.success) {
    return problemValidasi(hasil.error, instance);
  }

  const verifikasi = manajerKunciNota.verifikasiNota(hasil.data);
  if (!verifikasi.valid) {
    const status = verifikasi.statusKunci === "dicabut" ? 403 : 422;
    return NextResponse.json(verifikasi, { status });
  }

  return NextResponse.json(verifikasi, { status: 200 });
}
