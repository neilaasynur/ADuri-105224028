import "server-only";
import { z } from "zod";

const skemaCuacaEksternal = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
  }),
});

export type Cuaca = {
  suhuC: number;
  waktu: string;
};

/**
 * Mengambil data cuaca terkini di sekitar kebun durian ADuri (Kampar, Riau) dari Open-Meteo.
 * Tidak pernah melempar galat; mengembalikan null jika jaringan gagal,
 * status HTTP tidak OK, atau bentuk respons tidak sesuai skema.
 */
export async function ambilCuaca(
  lat = 0.34,
  lon = 101.02,
): Promise<Cuaca | null> {
  try {
    const url = new URL(
      process.env.CUACA_API_URL ?? "https://api.open-meteo.com/v1/forecast",
    );
    url.searchParams.set("latitude", String(lat));
    url.searchParams.set("longitude", String(lon));
    url.searchParams.set("current", "temperature_2m");
    url.searchParams.set("timezone", "Asia/Jakarta");

    const res = await fetch(url, {
      signal: AbortSignal.timeout(3000),
    });

    if (!res.ok) {
      console.error("cuaca: status", res.status);
      return null;
    }

    const data: unknown = await res.json();
    const hasil = skemaCuacaEksternal.safeParse(data);
    if (!hasil.success) {
      console.error("cuaca: format respons berubah");
      return null;
    }

    return {
      suhuC: hasil.data.current.temperature_2m,
      waktu: hasil.data.current.time,
    };
  } catch (error) {
    const namaGalat = error instanceof Error ? error.name : String(error);
    console.error("cuaca: gagal", namaGalat);
    return null;
  }
}
