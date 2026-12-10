import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

import { revalidateTag } from "next/cache";
import { DELETE, GET, PATCH } from "@/app/api/v1/item/[id]/route";
import { prisma } from "@/lib/prisma";

const req = (id: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) =>
  new NextRequest(`http://localhost/api/v1/item/${id}`, init);

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

const patchJson = (body: unknown) => ({
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

let id = "";

beforeEach(async () => {
  await prisma.ulasan.deleteMany();
  await prisma.item.deleteMany();
  const item = await prisma.item.create({
    data: {
      judul: "Durian Kampung Uji",
      kategori: "lokal",
      deskripsi: "Data uji sintetis varietas durian kampung lokal.",
      tersedia: true,
    },
  });
  id = String(item.id);
});

describe("/api/v1/item/{id}", () => {
  it("GET 200 untuk item yang ada", async () => {
    const res = await GET(req(id), ctx(id));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.id).toBe(Number(id));
  });

  it("GET 400 untuk parameter id bukan angka", async () => {
    const res = await GET(req("bukan-angka"), ctx("bukan-angka"));
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("GET 404 untuk item yang tidak ada", async () => {
    const res = await GET(req("999999"), ctx("999999"));
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("PATCH 200 memperbarui item dan membatalkan cache", async () => {
    const res = await PATCH(req(id, patchJson({ tersedia: false })), ctx(id));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.tersedia).toBe(false);
    expect(revalidateTag).toHaveBeenCalledWith("item", "max");
  });

  it("PATCH 422 untuk judul kosong tanpa membatalkan cache", async () => {
    const res = await PATCH(req(id, patchJson({ judul: "" })), ctx(id));
    expect(res.status).toBe(422);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("DELETE 204 lalu GET 404, dan DELETE 404 untuk id tidak ada", async () => {
    const resDel = await DELETE(req(id, { method: "DELETE" }), ctx(id));
    expect(resDel.status).toBe(204);
    expect(revalidateTag).toHaveBeenCalledWith("item", "max");

    const resGet = await GET(req(id), ctx(id));
    expect(resGet.status).toBe(404);

    const resDelNotFound = await DELETE(
      req("999999", { method: "DELETE" }),
      ctx("999999"),
    );
    expect(resDelNotFound.status).toBe(404);
  });
});
