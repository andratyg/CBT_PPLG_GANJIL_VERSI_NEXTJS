import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Kembali } from "@/components/kembali";
import { EditorSoal } from "@/features/kuis/editor-soal";
import { ambilKuis, ambilSoal } from "@/features/kuis/kuis.service";
import { sudahAdaSesi } from "@/features/pengerjaan/sesi.service";
import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Soal" };

export default async function HalamanSoal({
  params,
}: PageProps<"/guru/ujian/[id]/soal">) {
  const guru = await wajibGuru();
  const { id } = await params;
  const kuis = await ambilKuis(id, guru);
  if (!kuis) notFound();
  const [soal, terkunci] = await Promise.all([ambilSoal(id), sudahAdaSesi(id)]);

  return (
    <main className="mx-auto max-w-3xl px-4 pt-10">
      <Kembali ke={`/guru/ujian/${id}`}>ujian ini</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">
        Soal {kuis.judul}
      </h1>
      <EditorSoal kuisId={id} awal={soal} terkunci={terkunci} />
    </main>
  );
}
