import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import {
  bangkitkanPasanganKunciEd25519,
  KunciTidakValid,
  tandatanganiNotaEd25519,
  verifikasiNotaEd25519,
} from "./crypto";
import { ManajerKunciEd25519, manajerKunciNota } from "./key-manager";
import { POST as postNota } from "@/app/api/v1/nota/route";
import { POST as postVerifikasi } from "@/app/api/v1/nota/verifikasi/route";

const contohNota = {
  idPesanan: "ORD-ADURI-2026-001",
  produkSlug: "durian-musang-king-riau",
  jumlah: 2,
  totalRupiah: 360000,
  metodePembayaran: "qris",
};

describe("Tugas 3 Bagian A — Tanda Tangan Digital Ed25519 pada Alur Nota ADuri", () => {
  it("1. pembangkitan pasangan kunci dan penandatanganan nota menghasilkan signature Ed25519", () => {
    const pasang = bangkitkanPasanganKunciEd25519("uji-v1");
    const nota = tandatanganiNotaEd25519(contohNota, pasang.privateKeyPem, pasang.keyId);

    expect(nota.algoritma).toBe("Ed25519");
    expect(nota.keyId).toBe("uji-v1");
    expect(nota.tandaTangan.length).toBeGreaterThan(40);
  });

  it("2. verifikasi nota asli menggunakan kunci publik yang sesuai berhasil (true)", () => {
    const pasang = bangkitkanPasanganKunciEd25519("uji-v1");
    const nota = tandatanganiNotaEd25519(contohNota, pasang.privateKeyPem, pasang.keyId);

    expect(verifikasiNotaEd25519(nota.payload, nota.tandaTangan, pasang.publicKeyPem)).toBe(true);
  });

  it("3. verifikasi tetap berhasil walaupun urutan properti JSON payload diacak (kanonisasi T1)", () => {
    const pasang = bangkitkanPasanganKunciEd25519("uji-v1");
    const nota = tandatanganiNotaEd25519(contohNota, pasang.privateKeyPem, pasang.keyId);

    const payloadAcak = {
      metodePembayaran: contohNota.metodePembayaran,
      totalRupiah: contohNota.totalRupiah,
      idPesanan: contohNota.idPesanan,
      jumlah: contohNota.jumlah,
      produkSlug: contohNota.produkSlug,
    };

    expect(verifikasiNotaEd25519(payloadAcak, nota.tandaTangan, pasang.publicKeyPem)).toBe(true);
  });

  it("4. integrasi endpoint POST /api/v1/nota (201) -> POST /api/v1/nota/verifikasi (200)", async () => {
    manajerKunciNota.daftarkanKunciBaru("api-ed25519-v1");

    const resBuat = await postNota(
      new NextRequest("http://localhost/api/v1/nota", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contohNota),
      }),
    );
    expect(resBuat.status).toBe(201);
    const { data: nota } = await resBuat.json();
    expect(nota.keyId).toBe("api-ed25519-v1");

    const resVerif = await postVerifikasi(
      new NextRequest("http://localhost/api/v1/nota/verifikasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payload: nota.payload,
          keyId: nota.keyId,
          tandaTangan: nota.tandaTangan,
        }),
      }),
    );
    expect(resVerif.status).toBe(200);
    const hasil = await resVerif.json();
    expect(hasil.valid).toBe(true);
    expect(hasil.statusKunci).toBe("aktif");
  });

  it("5. (Negatif) manipulasi 1 digit totalRupiah ditolak (false dan 422)", async () => {
    manajerKunciNota.daftarkanKunciBaru("api-ed25519-v2");
    const nota = manajerKunciNota.tandatanganiDenganKunciAktif(contohNota);
    const payloadPalsu = { ...nota.payload, totalRupiah: 36000 };

    const resVerif = await postVerifikasi(
      new NextRequest("http://localhost/api/v1/nota/verifikasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payload: payloadPalsu,
          keyId: nota.keyId,
          tandaTangan: nota.tandaTangan,
        }),
      }),
    );
    expect(resVerif.status).toBe(422);
    const hasil = await resVerif.json();
    expect(hasil.valid).toBe(false);
  });

  it("6. (Negatif) verifikasi dengan kunci publik salah atau signature rusak mengembalikan false", () => {
    const pasangAsli = bangkitkanPasanganKunciEd25519("asli");
    const pasangLain = bangkitkanPasanganKunciEd25519("lain");
    const nota = tandatanganiNotaEd25519(contohNota, pasangAsli.privateKeyPem, pasangAsli.keyId);

    expect(verifikasiNotaEd25519(nota.payload, nota.tandaTangan, pasangLain.publicKeyPem)).toBe(false);
    expect(verifikasiNotaEd25519(nota.payload, "tanda-tangan-palsu", pasangAsli.publicKeyPem)).toBe(false);
  });
});

describe("Tugas 3 Bagian B — Manajemen Kunci (Pembangkitan, Rotasi, & Pencabutan)", () => {
  it("1. rotasi kunci ke v2 menandai v1 pensiun namun nota v1 tetap valid diverifikasi", () => {
    const manajer = new ManajerKunciEd25519();
    manajer.daftarkanKunciBaru("kunci-v1");
    const notaLama = manajer.tandatanganiDenganKunciAktif(contohNota);

    manajer.rotasiKunci("kunci-v2");
    expect(manajer.getKeyIdAktif()).toBe("kunci-v2");
    const notaBaru = manajer.tandatanganiDenganKunciAktif(contohNota);

    const verifLama = manajer.verifikasiNota(notaLama);
    expect(verifLama.valid).toBe(true);
    expect(verifLama.statusKunci).toBe("pensiun");

    const verifBaru = manajer.verifikasiNota(notaBaru);
    expect(verifBaru.valid).toBe(true);
    expect(verifBaru.statusKunci).toBe("aktif");
  });

  it("2. (Negatif) pencabutan kunci (revocation) langsung menolak verifikasi nota dari kunci tersebut", async () => {
    manajerKunciNota.daftarkanKunciBaru("kunci-kompromi");
    const nota = manajerKunciNota.tandatanganiDenganKunciAktif(contohNota);

    manajerKunciNota.cabutKunci("kunci-kompromi", "Diduga bocor saat insiden uji");

    const resVerif = await postVerifikasi(
      new NextRequest("http://localhost/api/v1/nota/verifikasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payload: nota.payload,
          keyId: nota.keyId,
          tandaTangan: nota.tandaTangan,
        }),
      }),
    );
    expect(resVerif.status).toBe(403);
    const hasil = await resVerif.json();
    expect(hasil.valid).toBe(false);
    expect(hasil.statusKunci).toBe("dicabut");
  });

  it("3. (Negatif) menandatangani setelah kunci aktif dicabut melempar KunciTidakValid (fail-closed)", () => {
    const manajer = new ManajerKunciEd25519();
    manajer.daftarkanKunciBaru("kunci-sementara");
    manajer.cabutKunci("kunci-sementara", "Rotasi darurat");

    expect(() => manajer.tandatanganiDenganKunciAktif(contohNota)).toThrow(KunciTidakValid);
  });
});
