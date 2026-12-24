import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Kembali } from "@/components/kembali";
import { ambilKuis } from "@/features/kuis/kuis.service";
import { PantauUjian } from "@/features/pengerjaan/pantau-ujian";
import { daftarRombel } from "@/features/rombel/rombel.service";
import { daftarSiswa } from "@/features/siswa/siswa.service";
import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Pantau ujian" };

export default async function HalamanPantau({
  params,
}: PageProps<"/guru/ujian/[id]/pantau">) {
  const guru = await wajibGuru();
  const { id } = await params;
  const kuis = await ambilKuis(id, guru);
  if (!kuis) notFound();

  const kelas = (await daftarRombel()).filter((k) => kuis.rombelIds.includes(k.id));
  const siswa = await Promise.all(
    kelas.map(async (k) =>
      (await daftarSiswa(k.id)).map(({ nis, nama }) => ({ nis, nama, kelas: k.nama })),
    ),
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Kembali ke={`/guru/ujian/${id}`}>ujian ini</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">
        Pantau {kuis.judul}
      </h1>
      <p className="mt-2">
        Token <span className="font-mono font-semibold">{kuis.token}</span>. Halaman ini
        berubah sendiri, tidak perlu dimuat ulang.
      </p>
      <PantauUjian kuisId={id} jumlahSoal={kuis.jumlahSoal} siswa={siswa.flat()} />
    </main>
  );
}
