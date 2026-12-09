import { ambilCuaca } from "@/lib/eksternal/cuaca";

function formatJamWib(waktuIso: string): string {
  const cocok = /T(\d{2}:\d{2})/.exec(waktuIso);
  if (cocok) {
    return cocok[1];
  }
  return new Date(waktuIso)
    .toLocaleTimeString("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
    .replace(".", ":");
}

export default async function KartuCuaca() {
  const cuaca = await ambilCuaca();

  if (!cuaca) {
    return (
      <p
        role="status"
        className="mt-3 rounded-xl border border-amber-400 bg-amber-50 px-4 py-2.5 text-xs sm:text-sm text-amber-900"
      >
        Data suhu kebun belum tersedia. Katalog tetap dapat digunakan.
      </p>
    );
  }

  const jamWib = formatJamWib(cuaca.waktu);

  return (
    <p className="mt-3 rounded-xl border border-[#dedbcf] bg-[#faf8f1] px-4 py-2.5 text-xs sm:text-sm text-[#26321f]">
      Suhu di sekitar kebun: <strong>{cuaca.suhuC} °C</strong> (data pukul {jamWib} WIB, sumber Open-Meteo)
    </p>
  );
}
