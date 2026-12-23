import type { Metadata } from "next";
import Link from "next/link";

import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Portal guru" };

const BAGIAN = [
  {
    ke: "/guru/kelas",
    nama: "Kelas dan siswa",
    isi: "Isi daftar siswa, buka aktivasi kode, dan reset kode yang lupa.",
  },
  {
    ke: "/guru/ujian",
    nama: "Ujian",
    isi: "Bikin soal, bagikan token, dan lihat nilainya.",
  },
];

export default async function BerandaGuru() {
  // Layout tidak selalu dijalankan ulang saat pindah halaman,
  // jadi setiap halaman tetap memeriksa sendiri.
  const pengguna = await wajibGuru();

  return (
    <main className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="font-judul text-4xl font-semibold text-papan">
        Halo, {pengguna.nama}
      </h1>
      <p className="mt-2">Kamu masuk sebagai {pengguna.peran}.</p>

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        {BAGIAN.map(({ ke, nama, isi }) => (
          <Link
            key={ke}
            href={ke}
            className="rounded-xl bg-papan p-6 text-kertas transition-colors hover:bg-teal-tua"
          >
            <h2 className="font-judul text-2xl font-semibold">{nama}</h2>
            <p className="mt-1">{isi}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
