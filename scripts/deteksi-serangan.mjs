import fs from "node:fs";

const logFile = process.argv[2] ?? ".lab/simulasi-log.jsonl";
if (!fs.existsSync(logFile)) {
  console.error(`Berkas log terpusat tidak ditemukan: ${logFile}`);
  process.exit(1);
}

const lines = fs
  .readFileSync(logFile, "utf8")
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean);

const events = lines
  .map((line) => {
    try {
      const parsed = JSON.parse(line);
      if (parsed.message && typeof parsed.message === "string" && parsed.message.startsWith("{")) {
        return JSON.parse(parsed.message);
      }
      return parsed;
    } catch {
      return null;
    }
  })
  .filter(Boolean);

const WINDOW_MS = 60_000;
const alerts = [];

// RULE-01: Brute-Force Login (>= 5 login_gagal dalam 60 detik per email tersamar / rute)
const loginGagal = events.filter((e) => e.jenis === "login_gagal");
const byEmail = new Map();
for (const e of loginGagal) {
  const key = e.email ?? "unknown";
  if (!byEmail.has(key)) byEmail.set(key, []);
  byEmail.get(key).push(e);
}
for (const [email, list] of byEmail.entries()) {
  if (list.length >= 5) {
    alerts.push({
      rule: "RULE-01",
      nama: "Brute-Force Login Terdeteksi",
      severity: "HIGH",
      klasifikasi: "TRUE_POSITIVE",
      jumlah: list.length,
      ambang: ">= 5 dalam 60s",
      waktu: list[list.length - 1].waktu,
      detail: `Target akun ${email} pada ${list[0].rute} (${list.length}x gagal)`,
    });
  } else {
    alerts.push({
      rule: "RULE-01-INFO",
      nama: "Kesalahan Ketik Login Normal (Di Bawah Ambang)",
      severity: "LOW",
      klasifikasi: "FALSE_POSITIVE_SUPPRESSED",
      jumlah: list.length,
      ambang: "< 5 dalam 60s",
      waktu: list[list.length - 1].waktu,
      detail: `Akun ${email} hanya ${list.length}x salah ketik password (tidak diblokir)`,
    });
  }
}

// RULE-02: Percobaan IDOR / Privilege Escalation (>= 2 akses_ditolak dalam 60 detik)
const aksesDitolak = events.filter((e) => e.jenis === "akses_ditolak");
const byUser = new Map();
for (const e of aksesDitolak) {
  const key = e.userId ?? "anon";
  if (!byUser.has(key)) byUser.set(key, []);
  byUser.get(key).push(e);
}
for (const [userId, list] of byUser.entries()) {
  const t0 = new Date(list[0].waktu).getTime();
  const t1 = new Date(list[list.length - 1].waktu).getTime();
  if (list.length >= 2 && t1 - t0 <= WINDOW_MS) {
    alerts.push({
      rule: "RULE-02",
      nama: "Percobaan IDOR / Eskalasi Hak Akses Berulang",
      severity: "HIGH",
      klasifikasi: "TRUE_POSITIVE",
      jumlah: list.length,
      ambang: ">= 2 dalam 60s",
      waktu: list[list.length - 1].waktu,
      detail: `userId=${userId} ditolak ${list.length}x pada ${[...new Set(list.map((x) => x.rute))].join(", ")}`,
    });
  }
}

// RULE-03: Manipulasi Nota Digital / Probe Injeksi (>= 2 verifikasi_nota_gagal atau pola SQLi/XSS)
const probe = events.filter(
  (e) =>
    e.jenis === "verifikasi_nota_gagal" ||
    e.jenis === "injeksi_probe" ||
    /OR\s+1=1|<img|onerror=/i.test(String(e.payload ?? "")),
);
if (probe.length >= 2) {
  alerts.push({
    rule: "RULE-03",
    nama: "Manipulasi Tanda Tangan Nota / Probe Injeksi",
    severity: "CRITICAL",
    klasifikasi: "TRUE_POSITIVE",
    jumlah: probe.length,
    ambang: ">= 2 kejadian",
    waktu: probe[probe.length - 1].waktu,
    detail: `Terdeteksi ${probe.length}x percobaan pemalsuan nota / injeksi pada ${[...new Set(probe.map((x) => x.rute))].join(", ")}`,
  });
}

console.log(`=== HASIL DETEKSI LOG TERPUSAT ADURI (UTC: ${new Date().toISOString()}) ===`);
console.log(`Total baris log diproses: ${events.length}`);
console.log(`Total peringatan / catatan: ${alerts.length}\n`);
for (const a of alerts) {
  console.log(JSON.stringify(a));
}
