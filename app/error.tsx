"use client";

export default function Kesalahan({ retry }: { retry: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="max-w-sm">
        <h1 className="font-judul text-3xl font-semibold text-papan">
          Halaman ini belum bisa dibuka
        </h1>
        <p className="mt-2">
          Servernya sedang bermasalah. Tunggu sebentar, lalu coba lagi.
        </p>
        <button
          onClick={retry}
          className="mt-6 rounded-full bg-papan px-6 py-3 font-semibold text-kertas"
        >
          Coba lagi
        </button>
      </div>
    </main>
  );
}
