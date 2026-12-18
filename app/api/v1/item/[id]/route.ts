import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ambilSesi } from "@/lib/dal";
import { cakupanItem } from "@/lib/otorisasi";
import { hapusItemMilik } from "@/lib/layanan/item";
import {
  bacaIdParam,
  bacaJson,
  problem,
  problemValidasi,
} from "@/lib/problem-details";
import { skemaUbahItemApi } from "@/lib/validasi-api";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET /api/v1/item/[id]
export async function GET(request: NextRequest, context: RouteContext) {
  const instance = request.nextUrl.pathname;
  const p = await ambilSesi();
  if (!p) {
    return problem(401, "Unauthorized", {
      detail: "Silakan masuk terlebih dahulu.",
      instance,
    });
  }

  const param = await bacaIdParam(context.params, instance);
  if (!param.ok) {
    return param.response;
  }

  try {
    const item = await prisma.item.findFirst({
      where: { id: param.id, ...cakupanItem(p) },
      include: {
        ulasan: {
          select: {
            id: true,
            nama: true,
            nilai: true,
            komentar: true,
            dibuatPada: true,
          },
          orderBy: { dibuatPada: "desc" },
        },
      },
    });

    if (!item) {
      return problem(404, "Not Found", {
        detail: `Item dengan ID ${param.id} tidak ditemukan.`,
        instance,
      });
    }

    return NextResponse.json({ data: item });
  } catch {
    return problem(500, "Internal Server Error", {
      detail: "Terjadi kesalahan saat mengambil detail item.",
      instance,
    });
  }
}

// PATCH /api/v1/item/[id]
export async function PATCH(request: NextRequest, context: RouteContext) {
  const instance = request.nextUrl.pathname;
  const p = await ambilSesi();
  if (!p) {
    return problem(401, "Unauthorized", {
      detail: "Silakan masuk terlebih dahulu.",
      instance,
    });
  }

  const param = await bacaIdParam(context.params, instance);
  if (!param.ok) {
    return param.response;
  }

  const json = await bacaJson(request, instance);
  if (!json.ok) {
    return json.response;
  }

  const hasil = skemaUbahItemApi.safeParse(json.data);
  if (!hasil.success) {
    return problemValidasi(hasil.error, instance);
  }

  const { judul, kategori, deskripsi, tersedia, gambar } = hasil.data;
  const dataUpdate: Prisma.ItemUpdateManyMutationInput = {
    ...(judul !== undefined ? { judul } : {}),
    ...(kategori !== undefined ? { kategori } : {}),
    ...(deskripsi !== undefined ? { deskripsi } : {}),
    ...(tersedia !== undefined ? { tersedia } : {}),
    ...(gambar !== undefined ? { gambar } : {}),
  };

  try {
    const terbarui = await prisma.item.updateMany({
      where: { id: param.id, ...cakupanItem(p) },
      data: dataUpdate,
    });

    if (terbarui.count === 0) {
      return problem(404, "Not Found", {
        detail: `Item dengan ID ${param.id} tidak ditemukan.`,
        instance,
      });
    }

    const itemTerbarui = await prisma.item.findFirst({
      where: { id: param.id, ...cakupanItem(p) },
    });

    revalidateTag("item", "max");

    return NextResponse.json({ data: itemTerbarui });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return problem(409, "Conflict", {
          detail: "Judul item sudah terdaftar.",
          errors: { judul: ["Judul item sudah terdaftar"] },
          instance,
        });
      }
    }

    return problem(500, "Internal Server Error", {
      detail: "Terjadi kesalahan saat memperbarui item.",
      instance,
    });
  }
}

// DELETE /api/v1/item/[id]
export async function DELETE(request: NextRequest, context: RouteContext) {
  const instance = request.nextUrl.pathname;
  const p = await ambilSesi();
  if (!p) {
    return problem(401, "Unauthorized", {
      detail: "Silakan masuk terlebih dahulu.",
      instance,
    });
  }

  const param = await bacaIdParam(context.params, instance);
  if (!param.ok) {
    return param.response;
  }

  try {
    if (!(await hapusItemMilik(p, param.id))) {
      return problem(404, "Not Found", {
        detail: `Item dengan ID ${param.id} tidak ditemukan.`,
        instance,
      });
    }

    revalidateTag("item", "max");

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2003") {
        return problem(409, "Conflict", {
          detail:
            "Item tidak dapat dihapus karena masih memiliki ulasan terkait (onDelete: Restrict).",
          instance,
        });
      }
    }

    return problem(500, "Internal Server Error", {
      detail: "Terjadi kesalahan saat menghapus item.",
      instance,
    });
  }
}
