import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ambilSesi } from "@/lib/dal";
import { cakupanItem } from "@/lib/otorisasi";
import { catatKejadian } from "@/lib/log-keamanan";
import { hapusItemMilik } from "@/lib/layanan/item";
import {
  bacaIdParam,
  problem,
} from "@/lib/problem-details";
import { skemaUbahItemApi } from "@/lib/validasi-api";

const skemaId = z.coerce.number().int().positive();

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
export async function PATCH(request: Request, context: RouteContext) {
  const instance = new URL(request.url).pathname;
  const p = await ambilSesi();
  if (!p) {
    return problem(401, "Unauthorized", {
      detail: "Silakan masuk terlebih dahulu.",
      instance,
    });
  }

  const id = skemaId.safeParse((await context.params).id);
  const bodyMentah = await request.json().catch(() => null);
  const hasil = skemaUbahItemApi.safeParse(bodyMentah);

  if (!id.success || !hasil.success) {
    return problem(422, "Unprocessable Entity", {
      detail: "Data atau parameter ID tidak valid.",
      instance,
    });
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
    // ADMIN boleh semua item; peran lain hanya item miliknya
    const cakupan = p.peran === "ADMIN" ? {} : { pemilikId: p.id };
    const { count } = await prisma.item.updateMany({
      where: { id: id.data, ...cakupan },
      data: dataUpdate,
    });

    if (count === 0) {
      catatKejadian("akses_ditolak", {
        userId: p.id,
        itemId: id.data,
        rute: "PATCH /api/v1/item/[id]",
      });
      return problem(404, "Not Found", {
        detail: `Item dengan ID ${id.data} tidak ditemukan.`,
        instance,
      });
    }

    const itemTerbarui = await prisma.item.findFirst({
      where: { id: id.data, ...cakupan },
    });

    revalidateTag("item", "max");

    return NextResponse.json({
      data: itemTerbarui ?? { id: id.data, ...dataUpdate },
    });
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
