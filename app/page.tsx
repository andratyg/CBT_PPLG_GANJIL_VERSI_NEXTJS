import Link from "next/link";
import { redirect } from "next/navigation";

import { LembarJawaban } from "@/components/lembar-jawaban";
import { FormMasukSiswa } from "@/features/akses-siswa/form-masuk-siswa";
import { ambilPengaturan } from "@/features/pengaturan/pengaturan.service";
import { siswaSekarang } from "@/lib/sesi-siswa";

export default async function Beranda() {
  if (await siswaSekarang()) redirect("/siswa");
  const { namaAplikasi, namaSekolah } = await ambilPengaturan();

  return (
    <main className="grid min-h-dvh md:grid-cols-[3fr_2fr]">
      <section className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20">
        {namaSekolah && (
          <p className="font-semibold text-teal-tua">{namaSekolah}</p>
        )}
        <h1 className="font-judul text-5xl font-semibold text-papan sm:text-6xl">
          {namaAplikasi}
        </h1>
        <div className="mt-8 w-full max-w-sm">
          <h2 className="text-xl font-semibold">Masuk siswa</h2>
          <FormMasukSiswa />
        </div>
        <Link href="/masuk" className="mt-10 w-fit text-teal-tua underline">
          Masuk sebagai guru
        </Link>
      </section>
      <aside className="hidden place-items-center bg-papan md:grid">
        <LembarJawaban />
      </aside>
    </main>
  );
}
