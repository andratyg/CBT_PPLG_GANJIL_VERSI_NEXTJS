import type { Metadata } from "next";
import Link from "next/link";

import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Portal guru" };

const MENYUSUL = [
  { nama: "Bikin ujian", isi: "Tulis soal satu-satu atau unggah dari Excel." },
  { nama: "Hari ujian", isi: "Siswa mengerjakan, kamu memantau dari sini." },
  { nama: "Nilai", isi: "Lihat hasil dan unduh rekap ke Excel." },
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

      <Link
        href="/guru/kelas"
        className="mt-8 block rounded-xl bg-papan p-6 text-kertas transition-colors hover:bg-teal-tua"
      >
        <h2 className="font-judul text-2xl font-semibold">Kelas dan siswa</h2>
        <p className="mt-1">
          Isi daftar siswa, buka aktivasi kode, dan reset kode yang lupa.
        </p>
      </Link>

      <h2 className="mt-10 text-lg font-semibold">Menyusul</h2>
      <ul className="mt-3 grid gap-4 sm:grid-cols-3">
        {MENYUSUL.map(({ nama, isi }) => (
          <li key={nama} className="rounded-xl border border-garis p-5">
            <h3 className="font-semibold">{nama}</h3>
            <p className="mt-1">{isi}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
