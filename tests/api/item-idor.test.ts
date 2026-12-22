import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    item: {
      updateMany: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

import { ambilSesi } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { PATCH } from "@/app/api/v1/item/[id]/route";

const ubah = (id: string) =>
  PATCH(
    new Request(`http://localhost/api/v1/item/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ judul: "Judul baru" }),
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/v1/item/[id] — Proteksi IDOR & RBAC", () => {
  it("tanpa sesi menghasilkan 401", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const res = await ubah("1");
    expect(res.status).toBe(401);
  });

  it("Budi (PENGGUNA) tidak dapat mengubah item milik Ani (IDOR) -> 404", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-budi", peran: "PENGGUNA" });
    vi.mocked(prisma.item.updateMany).mockResolvedValue({ count: 0 });

    const res = await ubah("1");
    expect(res.status).toBe(404);
    expect(prisma.item.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1, pemilikId: "u-budi" },
      }),
    );
  });

  it("ADMIN dapat mengubah item milik Ani -> 200 tanpa pembatasan pemilikId", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-admin", peran: "ADMIN" });
    vi.mocked(prisma.item.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.item.findFirst).mockResolvedValue({
      id: 1,
      judul: "Judul baru",
    } as never);

    const res = await ubah("1");
    expect(res.status).toBe(200);
    expect(prisma.item.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
      }),
    );
    const arg = vi.mocked(prisma.item.updateMany).mock.calls[0][0];
    expect(arg?.where).not.toHaveProperty("pemilikId");
  });
});
