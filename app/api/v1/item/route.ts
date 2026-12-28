import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { bacaJson, problem, problemValidasi } from "@/lib/problem-details";
import { skemaBuatItemApi, skemaKueriItem } from "@/lib/validasi-api";
import { cariItem } from "@/lib/layanan/item";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { catatKejadian } from "@/lib/log-keamanan";

// GET /api/v1/item?halaman=1&batas=10&kategori=unggulan&tersedia=true&cari=kampar
export async function GET(request: NextRequest) {
  const instance = request.nextUrl.pathname;

  const qParam = request.nextUrl.searchParams.get("q");
  if (qParam !== null) {
    const parsedQ = z.string().trim().max(50).safeParse(qParam);
    if (!parsedQ.success) {
      return problem(422, "Unprocessable Entity", {
        detail: "Kata kunci pencarian maksimal 50 karakter.",
        instance,
      });
    }
    try {
      const hasilCari = await cariItem(parsedQ.data);
      return NextResponse.json(hasilCari);
    } catch {
      return problem(500, "Internal Server Error", {
        detail: "Terjadi kesalahan saat mencari item.",
        instance,
      });
    }
  }
  const kueri = skemaKueriItem.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );

  if (!kueri.success) {
    return problem(400, "Bad Request", {
      detail: "Parameter kueri tidak valid.",
      errors: z.flattenError(kueri.error).fieldErrors,
      instance,
    });
  }

  const { halaman, batas, kategori, tersedia, cari } = kueri.data;

  const where: Prisma.ItemWhereInput = {
    ...(kategori !== undefined ? { kategori } : {}),
    ...(tersedia !== undefined ? { tersedia } : {}),
    ...(cari !== undefined
      ? {
          OR: [
            { judul: { contains: cari, mode: "insensitive" } },
            { deskripsi: { contains: cari, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  try {
    const [data, total] = await prisma.$transaction([
      prisma.item.findMany({
        where,
        orderBy: { id: "asc" },
        skip: (halaman - 1) * batas,
        take: batas,
      }),
      prisma.item.count({ where }),
    ]);

    return NextResponse.json({
      data,
      meta: {
        halaman,
        batas,
        total,
        totalHalaman: Math.ceil(total / batas),
      },
    });
  } catch {
    return problem(500, "Internal Server Error", {
      detail: "Terjadi kesalahan saat mengambil daftar item.",
      instance,
    });
  }
}

// POST /api/v1/item
export async function POST(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const p = await ambilSesi();
  if (!p) {
    return problem(401, "Unauthorized", {
      detail: "Silakan masuk terlebih dahulu.",
      instance,
    });
  }
  if (!boleh(p, "item:buat")) {
    catatKejadian("akses_ditolak", {
      userId: p.id,
      rute: "POST /api/v1/item",
    });
    return problem(403, "Forbidden", {
      detail: "Peran Anda tidak memiliki izin untuk menambah item.",
      instance,
    });
  }

  const json = await bacaJson(request, instance);
  if (!json.ok) {
    return json.response;
  }

  const hasil = skemaBuatItemApi.safeParse(json.data);
  if (!hasil.success) {
    return problemValidasi(hasil.error, instance);
  }

  const { judul, kategori, deskripsi, tersedia, gambar } = hasil.data;

  try {
    const itemBaru = await prisma.item.create({
      data: {
        judul,
        kategori,
        deskripsi,
        tersedia,
        pemilikId: p.id,
        ...(gambar !== undefined ? { gambar } : {}),
      },
    });

    revalidateTag("item", "max");

    return NextResponse.json(
      { data: itemBaru },
      {
        status: 201,
        headers: {
          Location: `${instance}/${itemBaru.id}`,
        },
      },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return problem(409, "Conflict", {
        detail: "Judul item sudah terdaftar.",
        errors: { judul: ["Judul item sudah terdaftar"] },
        instance,
      });
    }

    return problem(500, "Internal Server Error", {
      detail: "Terjadi kesalahan saat menyimpan item baru.",
      instance,
    });
  }
}
