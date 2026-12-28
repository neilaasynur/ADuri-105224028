import { expect, test } from "@playwright/test";

test.describe("tanpa login", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("halaman dasbor dialihkan ke /masuk", async ({ page }) => {
    await page.goto("/dasbor");
    await expect(page).toHaveURL(/\/masuk/);
  });

  test("PATCH /api/v1/item/9002 ditolak 401", async ({ page }) => {
    const res = await page.request.patch("/api/v1/item/9002", {
      data: { judul: "Tanpa sesi" },
    });
    expect(res.status()).toBe(401);
  });

  test("POST /api/v1/item ditolak 401", async ({ page }) => {
    const res = await page.request.post("/api/v1/item", {
      data: {
        judul: "Tanpa sesi",
        kategori: "unggulan",
        deskripsi: "Deskripsi minimal sepuluh karakter.",
      },
    });
    expect(res.status()).toBe(401);
  });
});

test.describe("sebagai pengguna1", () => {
  test.use({ storageState: "playwright/.auth/pengguna1.json" });

  test("peran salah: POST /api/v1/item ditolak 403", async ({ page }) => {
    const res = await page.request.post("/api/v1/item", {
      data: {
        judul: "Item Pengguna Biasa",
        kategori: "unggulan",
        deskripsi: "Deskripsi minimal sepuluh karakter.",
      },
    });
    expect(res.status()).toBe(403);
  });

  test("peran salah: daftar pengguna ditolak 403", async ({ page }) => {
    const res = await page.request.get("/api/v1/pengguna");
    expect(res.status()).toBe(403);
    expect(await res.text()).not.toContain("@uji.local");
  });

  test("objek milik pengguna2 menghasilkan 404 tanpa data", async ({
    page,
  }) => {
    const res = await page.request.get("/api/v1/item/9002");
    expect(res.status()).toBe(404);
    expect(await res.text()).not.toContain("Durian Bawor Pemilik Dua");
  });
});

test.describe("sebagai admin (kontrol positif)", () => {
  test.use({ storageState: "playwright/.auth/admin.json" });

  test("daftar pengguna dapat dibaca", async ({ page }) => {
    const res = await page.request.get("/api/v1/pengguna");
    expect(res.status()).toBe(200);
  });
});
