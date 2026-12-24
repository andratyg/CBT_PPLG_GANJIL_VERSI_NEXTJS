import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Kartu } from "@/components/dasar";
import { Kembali } from "@/components/kembali";
import { FormKuis } from "@/features/kuis/form-kuis";
import { ubahUjian } from "@/features/kuis/kuis.actions";
import { ambilKuis } from "@/features/kuis/kuis.service";
import { daftarRombel } from "@/features/rombel/rombel.service";
import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Pengaturan ujian" };

export default async function HalamanAturUjian({
  params,
}: PageProps<"/guru/ujian/[id]/atur">) {
  const guru = await wajibGuru();
  const { id } = await params;
  const [kuis, kelas] = await Promise.all([ambilKuis(id, guru), daftarRombel()]);
  if (!kuis) notFound();

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Kembali ke={`/guru/ujian/${id}`}>ujian ini</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">Pengaturan</h1>
      <p className="mt-2 mb-8">
        Durasi dan jadwal baru berlaku buat siswa yang belum mulai. Batas pelanggaran
        berlaku saat itu juga, jadi siswa yang sudah mencapainya langsung dihentikan.
      </p>
      <Kartu>
        <FormKuis
          aksi={ubahUjian.bind(null, id)}
          tombol="Simpan"
          kelas={kelas}
          isi={kuis}
        />
      </Kartu>
    </main>
  );
}
