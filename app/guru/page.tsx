import type { Metadata } from "next";

import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Portal guru" };

const TAHAP = [
  { nama: "Kelas dan siswa", isi: "Isi rombel dan daftar siswa, lalu siswa bisa masuk pakai NIS." },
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
      <p className="mt-2 max-w-xl">
        Kamu masuk sebagai {pengguna.peran}. Bagian di bawah ini belum bisa
        dipakai dan dibuka satu per satu sesuai urutannya.
      </p>
      <ol className="mt-8 grid gap-4 sm:grid-cols-2">
        {TAHAP.map(({ nama, isi }, urutan) => (
          <li key={nama} className="rounded-xl border border-garis bg-kartu p-5">
            <h2 className="font-semibold">
              {urutan + 1}. {nama}
            </h2>
            <p className="mt-1">{isi}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
