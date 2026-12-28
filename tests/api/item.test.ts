import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn().mockResolvedValue({ id: "u-admin-test", peran: "ADMIN" }),
}));

import { revalidateTag } from "next/cache";
import { GET, POST } from "@/app/api/v1/item/route";
import { prisma } from "@/lib/prisma";

const URL_ITEM = "http://localhost/api/v1/item";

const kirimPost = (body: string) =>
  POST(
    new NextRequest(URL_ITEM, {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json" },
    }),
  );

const dataBaru = {
  judul: "Durian Musang King Uji",
  kategori: "premium",
  deskripsi: "Daging lembut creamy berwarna keemasan untuk data uji sintetis.",
  tersedia: true,
};

beforeEach(async () => {
  await prisma.ulasan.deleteMany();
  await prisma.item.deleteMany();
  await prisma.user.upsert({
    where: { id: "u-admin-test" },
    update: { role: "ADMIN" },
    create: {
      id: "u-admin-test",
      name: "Admin Test",
      email: "admin-test@uji.local",
      role: "ADMIN",
    },
  });
  await prisma.item.create({
    data: {
      judul: "Durian Tembaga Uji",
      kategori: "unggulan",
      deskripsi: "Data uji sintetis varietas durian tembaga Kampar.",
      tersedia: true,
    },
  });
});

describe("GET dan POST /api/v1/item", () => {
  it("GET 200 berisi satu item dan metadata paginasi", async () => {
    const res = await GET(new NextRequest(URL_ITEM));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toHaveLength(1);
    expect(body.meta.total).toBe(1);
  });

  it("GET 400 Problem Details bila parameter kueri tidak valid", async () => {
    const res = await GET(new NextRequest(`${URL_ITEM}?kategori=tidak-ada`));
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("POST 201, header Location, dan cache ditandai basi", async () => {
    const res = await kirimPost(JSON.stringify(dataBaru));
    expect(res.status).toBe(201);
    expect(res.headers.get("Location")).toMatch(/\/api\/v1\/item\/\d+$/);
    expect(revalidateTag).toHaveBeenCalledWith("item", "max");
  });
});

describe("POST /api/v1/item menolak masukan salah", () => {
  it.each([
    ["JSON rusak", "{rusak", 400],
    ["judul kosong", JSON.stringify({ ...dataBaru, judul: "" }), 422],
    [
      "kategori di luar pilihan",
      JSON.stringify({ ...dataBaru, kategori: "energi" }),
      422,
    ],
    [
      "judul duplikat",
      JSON.stringify({ ...dataBaru, judul: "Durian Tembaga Uji" }),
      409,
    ],
  ])("%s", async (_nama, body, status) => {
    const res = await kirimPost(body);
    expect(res.status).toBe(status);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
