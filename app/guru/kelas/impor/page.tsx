import type { Metadata } from "next";

import { Kembali } from "@/components/kembali";
import { FormImpor } from "@/features/siswa/form-impor";
import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Impor siswa" };

export default async function HalamanImpor() {
  await wajibGuru();

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Kembali ke="/guru/kelas">daftar kelas</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">
        Impor siswa dari Excel
      </h1>
      <p className="mt-2 max-w-2xl">
        Kolom yang dibaca: NIS, NAMA, ROMBEL, dan RAYON. Kelas yang belum ada
        dibuatkan otomatis. Kode siswa yang sudah ada tidak berubah.{" "}
        <a
          href="/template-siswa.xlsx"
          download
          className="font-semibold text-teal-tua underline"
        >
          Unduh contoh berkas
        </a>
      </p>
      <FormImpor />
    </main>
  );
}
