import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bacaIdParam, problem } from "@/lib/problem-details";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET /api/v1/item/[id]/ulasan
export async function GET(request: NextRequest, context: RouteContext) {
  const instance = request.nextUrl.pathname;
  const param = await bacaIdParam(context.params, instance);
  if (!param.ok) {
    return param.response;
  }

  try {
    const item = await prisma.item.findUnique({
      where: { id: param.id },
      select: { id: true, judul: true },
    });

    if (!item) {
      return problem(404, "Not Found", {
        detail: `Item dengan ID ${param.id} tidak ditemukan.`,
        instance,
      });
    }

    const ulasan = await prisma.ulasan.findMany({
      where: { itemId: param.id },
      orderBy: { dibuatPada: "desc" },
    });

    return NextResponse.json({
      item,
      data: ulasan,
      meta: { total: ulasan.length },
    });
  } catch {
    return problem(500, "Internal Server Error", {
      detail: "Terjadi kesalahan saat mengambil daftar ulasan.",
      instance,
    });
  }
}
