import { expect, test } from "@playwright/test";

test.use({ storageState: "playwright/.auth/pengguna1.json" });

test("pengguna menambah item dan melihatnya di katalog", async ({ page }) => {
  await page.goto("/katalog/tambah");
  await page.getByLabel(/Nama \/ Judul Item/).fill("Durian Pelangi Uji E2E");
  await page.getByLabel(/Kategori Item/).selectOption("premium");
  await page
    .getByLabel(/Deskripsi Lengkap/)
    .fill("Data sintetis dari pengujian end-to-end Playwright.");
  await page.getByRole("button", { name: "Simpan Item" }).click();
  await expect(page.getByText("Item tersimpan.")).toBeVisible();

  await page.goto("/katalog");
  await expect(
    page.getByRole("heading", { name: "Durian Pelangi Uji E2E" }),
  ).toBeVisible();
});
