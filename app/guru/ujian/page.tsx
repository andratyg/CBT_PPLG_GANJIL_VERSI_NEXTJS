import type { Metadata } from "next";
import Link from "next/link";

import { Kembali } from "@/components/kembali";
import { TautanTombol } from "@/components/tautan";
import { statusAkses, TIPE } from "@/features/kuis/kuis.schema";
import { daftarKuis } from "@/features/kuis/kuis.service";
import { STATUS_UJIAN } from "@/features/kuis/status";
import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Ujian" };

export default async function HalamanUjianGuru() {
  const guru = await wajibGuru();
  const daftar = await daftarKuis(guru);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Kembali ke="/guru">portal guru</Kembali>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-judul text-4xl font-semibold text-papan">Ujian</h1>
        <TautanTombol href="/guru/ujian/baru">Bikin ujian</TautanTombol>
      </div>

      {daftar.length === 0 ? (
        <p className="mt-8">Belum ada ujian.</p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {daftar.map((kuis) => (
            <li key={kuis.id}>
              <Link
                href={`/guru/ujian/${kuis.id}`}
                className="block h-full rounded-xl border border-garis bg-kartu p-5 transition-colors hover:border-teal-tua"
              >
                <h2 className="text-lg font-semibold">{kuis.judul}</h2>
                <p className="mt-1">
                  {TIPE[kuis.tipe]}, {kuis.jumlahSoal} soal, {kuis.durasiMenit} menit
                </p>
                <p className="mt-1 font-semibold text-teal-tua">
                  {STATUS_UJIAN[statusAkses(kuis)]}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
