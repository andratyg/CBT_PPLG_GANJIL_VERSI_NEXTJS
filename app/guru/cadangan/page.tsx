import type { Metadata } from "next";

import { Kartu } from "@/components/dasar";
import { Kembali } from "@/components/kembali";
import { wajibAdmin } from "@/lib/sesi";

export const metadata: Metadata = { title: "Cadangan data" };

export default async function HalamanCadangan() {
  await wajibAdmin();

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Kembali ke="/guru">portal guru</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">Cadangan data</h1>
      <p className="my-6">
        Isinya kelas, siswa, soal, jawaban, dan nilai. Firebase gratis tidak punya
        cadangan otomatis, jadi unduh sekali setiap selesai hari ujian.
      </p>
      <Kartu judul="Sebelum mengunduh">
        <ul className="mb-5 grid list-disc gap-1 pl-5">
          <li>Berkasnya berisi data siswa. Simpan di tempat yang cuma kamu yang bisa buka.</li>
          <li>Mengunduh membaca semua data, jadi jangan dilakukan selama ujian berjalan.</li>
          <li>Kode siswa tidak ikut. Kalau dipulihkan, siswa mulai lagi dari NIS.</li>
        </ul>
        <a
          href="/guru/cadangan/unduh"
          download
          className="inline-block rounded-full bg-papan px-5 py-2.5 font-semibold text-kertas transition-colors hover:bg-teal-tua"
        >
          Unduh cadangan
        </a>
      </Kartu>
    </main>
  );
}
