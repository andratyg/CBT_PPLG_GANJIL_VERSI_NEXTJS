import Link from "next/link";
import { connection } from "next/server";

import { LembarJawaban } from "@/components/lembar-jawaban";
import { ambilPengaturan } from "@/features/pengaturan/pengaturan.service";

export default async function Beranda() {
  await connection();
  const { namaAplikasi, namaSekolah } = await ambilPengaturan();

  return (
    <main className="grid min-h-dvh md:grid-cols-[3fr_2fr]">
      <section className="flex flex-col justify-center gap-6 px-6 py-16 sm:px-12 lg:px-20">
        {namaSekolah && <p className="font-semibold text-teal">{namaSekolah}</p>}
        <h1 className="font-judul text-5xl font-semibold text-papan sm:text-6xl">
          {namaAplikasi}
        </h1>
        <p className="max-w-md text-lg">
          Tempat ujian dan kuis. Pintu masuk siswa dibuka setelah data kelas
          selesai diisi.
        </p>
        <Link
          href="/masuk"
          className="w-fit rounded-full bg-papan px-6 py-3 font-semibold text-kertas transition-colors hover:bg-teal"
        >
          Masuk sebagai guru
        </Link>
      </section>
      <aside className="hidden place-items-center bg-papan md:grid">
        <LembarJawaban />
      </aside>
    </main>
  );
}
