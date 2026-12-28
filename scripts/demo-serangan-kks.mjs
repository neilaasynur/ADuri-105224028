import fs from "node:fs";
import { execSync } from "node:child_process";

fs.mkdirSync(".lab", { recursive: true });
const out = ".lab/simulasi-log.jsonl";

const now = Date.now();
const ts = (offsetMs) => new Date(now + offsetMs).toISOString();

const logEvents = [
  // Aktivitas Normal (False Positive jika ambang terlalu rendah = 1)
  { waktu: ts(100), jenis: "login_gagal", email: "a***@contoh.test", rute: "/sign-in/email" },
  { waktu: ts(500), jenis: "login_gagal", email: "a***@contoh.test", rute: "/sign-in/email" },

  // Skenario 1 (RULE-01): Brute-Force Login 6x dalam 3 detik
  { waktu: ts(1000), jenis: "login_gagal", email: "b***@contoh.test", rute: "/sign-in/email" },
  { waktu: ts(1400), jenis: "login_gagal", email: "b***@contoh.test", rute: "/sign-in/email" },
  { waktu: ts(1800), jenis: "login_gagal", email: "b***@contoh.test", rute: "/sign-in/email" },
  { waktu: ts(2200), jenis: "login_gagal", email: "b***@contoh.test", rute: "/sign-in/email" },
  { waktu: ts(2600), jenis: "login_gagal", email: "b***@contoh.test", rute: "/sign-in/email" },
  { waktu: ts(3000), jenis: "login_gagal", email: "b***@contoh.test", rute: "/sign-in/email" },

  // Skenario 2 (RULE-02): Percobaan IDOR & Akses Admin Berulang
  { waktu: ts(4000), jenis: "akses_ditolak", userId: "u-budi-uji", itemId: 11, rute: "PATCH /api/v1/item/[id]" },
  { waktu: ts(4500), jenis: "akses_ditolak", userId: "u-budi-uji", itemId: 12, rute: "PATCH /api/v1/item/[id]" },
  { waktu: ts(5000), jenis: "akses_ditolak", userId: "u-budi-uji", rute: "POST /api/v1/item" },

  // Skenario 3 (RULE-03): Pemalsuan Nota Digital Ed25519 & Probe SQLi/XSS
  { waktu: ts(6000), jenis: "verifikasi_nota_gagal", keyId: "aduri-ed25519-v1", rute: "POST /api/v1/nota/verifikasi", alasan: "Tanda tangan tidak cocok" },
  { waktu: ts(6500), jenis: "injeksi_probe", rute: "GET /api/v1/item", payload: "%' OR 1=1 -- " },
];

fs.writeFileSync(out, logEvents.map((e) => JSON.stringify(e)).join("\n") + "\n", "utf8");
const output = execSync(`node scripts/deteksi-serangan.mjs ${out}`, { encoding: "utf8" });
console.log(output);
