"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ambilSesi } from "@/lib/dal";
import { boleh, cakupanItem } from "@/lib/otorisasi";
import { catatKejadian } from "@/lib/log-keamanan";
import { skemaItem } from "@/lib/skema";
import type { StatusForm } from "@/lib/status-form";

function bacaForm(formData: FormData) {
  const tersedia = formData.get("tersedia");
  return skemaItem.safeParse({
    judul: formData.get("judul"),
    kategori: formData.get("kategori"),
    deskripsi: formData.get("deskripsi"),
    tersedia:
      tersedia === "true" || tersedia === "false"
        ? tersedia
        : String(tersedia === "on"),
  });
}

export async function tambahItem(
  _prev: StatusForm,
  formData: FormData,
): Promise<StatusForm> {
  const p = await ambilSesi();
  if (!p) {
    return { pesan: "Silakan masuk terlebih dahulu." };
  }
  if (!boleh(p, "item:buat")) {
    catatKejadian("akses_ditolak", {
      userId: p.id,
      rute: "tambahItem",
    });
    return { pesan: "Akses ditolak. Hanya admin yang dapat menambah item." };
  }

  const hasil = bacaForm(formData);
  if (!hasil.success) {
    return { galat: z.flattenError(hasil.error).fieldErrors };
  }
  try {
    const { judul, kategori, deskripsi, tersedia } = hasil.data;
    await prisma.item.create({
      data: { judul, kategori, deskripsi, tersedia, pemilikId: p.id },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { galat: { judul: ["Judul item sudah terdaftar"] } };
    }
    throw e;
  }
  revalidatePath("/katalog");
  return { pesan: "Item tersimpan." };
}

export async function ubahItem(
  id: number,
  _prev: StatusForm,
  formData: FormData,
): Promise<StatusForm> {
  const p = await ambilSesi();
  if (!p) {
    return { pesan: "Silakan masuk terlebih dahulu." };
  }

  const hasil = bacaForm(formData);
  if (!hasil.success) {
    return { galat: z.flattenError(hasil.error).fieldErrors };
  }
  try {
    const { judul, kategori, deskripsi, tersedia } = hasil.data;
    const { count } = await prisma.item.updateMany({
      where: { id, ...cakupanItem(p) },
      data: { judul, kategori, deskripsi, tersedia },
    });
    if (count === 0) {
      catatKejadian("akses_ditolak", {
        userId: p.id,
        itemId: id,
        rute: "ubahItem",
      });
      return { pesan: "Item tidak ditemukan atau Anda tidak memiliki izin." };
    }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2002") {
        return { galat: { judul: ["Judul item sudah terdaftar"] } };
      }
    }
    throw e;
  }
  revalidatePath("/katalog");
  revalidatePath(`/katalog/${id}`);
  return { pesan: "Perubahan disimpan." };
}

export async function hapusItem(id: number) {
  const p = await ambilSesi();
  if (!p) {
    redirect("/masuk");
  }

  const item = await prisma.item.findFirst({
    where: { id, ...cakupanItem(p) },
    select: { id: true },
  });
  if (!item) {
    catatKejadian("akses_ditolak", {
      userId: p.id,
      itemId: id,
      rute: "hapusItem",
    });
    redirect("/katalog");
  }

  await prisma.$transaction([
    prisma.ulasan.deleteMany({ where: { itemId: id } }),
    prisma.item.delete({ where: { id } }),
  ]);
  revalidatePath("/katalog");
  redirect("/katalog");
}
