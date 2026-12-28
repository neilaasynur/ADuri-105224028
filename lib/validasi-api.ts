import { z } from "zod";
import { skemaItem } from "@/schema/skema";

export const KATEGORI_VALUES = [
  "lokal",
  "unggulan",
  "premium",
] as const;

// Validasi Parameter ID rute (integer positif sesuai tipe Int pada Prisma)
export const skemaIdParam = z.object({
  id: z.coerce
    .number({
      error: "ID harus berupa angka bilangan bulat",
    })
    .int("ID harus berupa bilangan bulat")
    .positive("ID harus bernilai positif"),
});

// Validasi Query untuk GET koleksi Item
export const skemaKueriItem = z.object({
  halaman: z.coerce.number().int().positive().default(1),
  batas: z.coerce
    .number()
    .int("Batas harus berupa bilangan bulat")
    .positive("Batas harus bernilai positif")
    .max(50, "Batas maksimal 50 item per halaman")
    .default(10),
  kategori: z.enum(KATEGORI_VALUES).optional(),
  tersedia: z.stringbool().optional(),
  cari: z
    .string()
    .trim()
    .min(1, "Kata kunci pencarian tidak boleh kosong")
    .max(80, "Kata kunci pencarian maksimal 80 karakter")
    .optional(),
});

const skemaGambar = z
  .string({ error: "URL/path gambar harus berupa teks" })
  .trim()
  .min(1, "URL/path gambar tidak boleh kosong")
  .max(500, "URL/path gambar maksimal 500 karakter")
  .nullable();

// Validasi Body POST /api/v1/item (memanfaatkan ulang skemaItem tanpa field harga)
export const skemaBuatItemApi = skemaItem
  .pick({
    judul: true,
    kategori: true,
    deskripsi: true,
  })
  .extend({
    tersedia: z
      .boolean({ error: "Status tersedia harus berupa boolean" })
      .default(true),
    gambar: skemaGambar.optional(),
  });

// Validasi Body PATCH /api/v1/item/[id] (parsial, strictObject menolak field asing, minimal satu field diisi)
export const skemaUbahItemApi = z
  .strictObject({
    judul: skemaItem.shape.judul.optional(),
    kategori: skemaItem.shape.kategori.optional(),
    deskripsi: skemaItem.shape.deskripsi.optional(),
    tersedia: z.boolean({ error: "Status tersedia harus berupa boolean" }).optional(),
    gambar: skemaGambar.optional(),
  })
  .refine((data) => Object.values(data).some((nilai) => nilai !== undefined), {
    message: "Minimal satu field harus diisi untuk pembaruan",
  });

export type KueriItemApi = z.infer<typeof skemaKueriItem>;
export type MasukanBuatItemApi = z.infer<typeof skemaBuatItemApi>;
export type MasukanUbahItemApi = z.infer<typeof skemaUbahItemApi>;
