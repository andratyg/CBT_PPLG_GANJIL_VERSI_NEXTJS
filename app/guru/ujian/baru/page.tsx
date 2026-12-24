import type { Metadata } from "next";
import Link from "next/link";

import { Kartu } from "@/components/dasar";
import { Kembali } from "@/components/kembali";
import { FormKuis } from "@/features/kuis/form-kuis";
import { tambahUjian } from "@/features/kuis/kuis.actions";
import { daftarRombel } from "@/features/rombel/rombel.service";
import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Bikin ujian" };

export default async function HalamanUjianBaru() {
  await wajibGuru();
  const kelas = await daftarRombel();

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Kembali ke="/guru/ujian">daftar ujian</Kembali>
      <h1 className="mb-8 font-judul text-4xl font-semibold text-papan">Bikin ujian</h1>
      {kelas.length === 0 ? (
        <p>
          Isi kelasnya dulu di{" "}
          <Link href="/guru/kelas" className="font-semibold text-teal-tua underline">
            Kelas dan siswa
          </Link>
          .
        </p>
      ) : (
        <Kartu>
          <FormKuis aksi={tambahUjian} tombol="Lanjut isi soal" kelas={kelas} />
        </Kartu>
      )}
    </main>
  );
}
