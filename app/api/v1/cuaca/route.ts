import { NextRequest } from "next/server";
import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { problem } from "@/lib/problem-details";

// GET /api/v1/cuaca
export async function GET(request: NextRequest) {
  const cuaca = await ambilCuaca();
  if (!cuaca) {
    return problem(503, "Service Unavailable", {
      detail: "Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.",
      instance: request.nextUrl.pathname,
    });
  }

  return Response.json(cuaca, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
