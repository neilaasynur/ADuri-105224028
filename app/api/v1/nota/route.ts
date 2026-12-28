import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { manajerKunciNota } from "@/lib/key-manager";
import { bacaJson, problem, problemValidasi } from "@/lib/problem-details";

const skemaBuatNota = z.strictObject({
  idPesanan: z.string().trim().min(3).max(60),
  produkSlug: z.string().trim().min(2).max(80),
  jumlah: z.number().int().min(1).max(20),
  totalRupiah: z.number().int().min(10000),
  metodePembayaran: z.enum(["qris", "transfer"]),
});

// POST /api/v1/nota — Menerbitkan nota pesanan bertanda tangan digital Ed25519
export async function POST(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const json = await bacaJson(request, instance);
  if (!json.ok) {
    return json.response;
  }

  const hasil = skemaBuatNota.safeParse(json.data);
  if (!hasil.success) {
    return problemValidasi(hasil.error, instance);
  }

  try {
    const payload = {
      ...hasil.data,
      dibuatPada: new Date().toISOString(),
    };
    const nota = manajerKunciNota.tandatanganiDenganKunciAktif(payload);
    return NextResponse.json({ data: nota }, { status: 201 });
  } catch {
    return problem(503, "Service Unavailable", {
      detail: "Layanan penandatanganan nota Ed25519 belum dikonfigurasi atau kunci aktif dicabut.",
      instance,
    });
  }
}
