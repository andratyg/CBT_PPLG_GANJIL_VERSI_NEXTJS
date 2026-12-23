import type { Metadata } from "next";

import { ambilRombel } from "@/features/rombel/rombel.service";
import { wajibSiswa } from "@/lib/sesi-siswa";

export const metadata: Metadata = { title: "Beranda siswa" };

export default async function BerandaSiswa() {
  const siswa = await wajibSiswa();
  const kelas = await ambilRombel(siswa.rombelId);

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-judul text-4xl font-semibold text-papan">
        Halo, {siswa.nama}
      </h1>
      {kelas && <p className="mt-2">{kelas.nama}</p>}
      <p className="mt-8 rounded-xl border border-garis bg-kartu p-5">
        Belum ada ujian buat kelasmu.
      </p>
    </main>
  );
}
