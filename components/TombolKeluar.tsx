import { keluar } from "@/app/(auth)/actions";

interface TombolKeluarProps {
  onKlik?: () => void;
}

export function TombolKeluar({ onKlik }: TombolKeluarProps) {
  return (
    <form action={keluar}>
      <button
        type="submit"
        onClick={onKlik}
        className="flex items-center justify-center bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2.5 md:py-2 rounded-xl text-base md:text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white shadow-sm min-h-[44px] cursor-pointer"
      >
        Keluar
      </button>
    </form>
  );
}
