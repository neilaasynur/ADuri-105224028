export default function Loading() {
  return (
    <main id="konten" aria-busy="true" className="mx-auto max-w-6xl p-4 sm:p-8">
      <p className="sr-only">Memuat katalog…</p>

      <div className="border-b border-[#dedbcf] pb-4 mb-6 space-y-2.5 animate-pulse">
        <div className="h-9 w-72 rounded-lg bg-[#e6e3d8]" />
        <div className="h-4 w-full max-w-lg rounded bg-[#ece9df]" />
        <div className="h-3 w-44 rounded bg-[#ece9df]" />
      </div>

      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-center">
          <div className="h-4 w-48 rounded bg-[#ece9df]" />
          <div className="h-9 w-44 rounded-xl bg-[#e6e3d8]" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="rounded-2xl border border-[#dedbcf] bg-white p-5 space-y-3"
            >
              <div className="h-5 w-20 rounded-full bg-[#ece9df]" />
              <div className="h-6 w-3/4 rounded bg-[#e6e3d8]" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-full rounded bg-[#ece9df]" />
                <div className="h-3.5 w-5/6 rounded bg-[#ece9df]" />
              </div>
              <div className="pt-2 flex justify-between items-center">
                <div className="h-4 w-24 rounded bg-[#ece9df]" />
                <div className="h-8 w-20 rounded-lg bg-[#e6e3d8]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
