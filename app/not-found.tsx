import Link from "next/link";

export default function TidakAda() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div>
        <h1 className="font-judul text-3xl font-semibold text-papan">
          Halaman tidak ditemukan
        </h1>
        <Link href="/" className="mt-4 inline-block text-teal-tua underline">
          Kembali ke beranda
        </Link>
      </div>
    </main>
  );
}
