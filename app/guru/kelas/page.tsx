import type { Metadata } from "next";
import Link from "next/link";

import { Isian, Kartu } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import { Kembali } from "@/components/kembali";
import { tambahKelas } from "@/features/rombel/rombel.actions";
import { daftarRombel, jumlahSiswa } from "@/features/rombel/rombel.service";
import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Kelas dan siswa" };

export default async function HalamanKelas() {
  await wajibGuru();
  const kelas = await Promise.all(
    (await daftarRombel()).map(async (rombel) => ({
      ...rombel,
      jumlah: await jumlahSiswa(rombel.id),
    })),
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Kembali ke="/guru">portal guru</Kembali>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-judul text-4xl font-semibold text-papan">
          Kelas dan siswa
        </h1>
        <Link
          href="/guru/kelas/impor"
          className="rounded-full bg-papan px-5 py-2.5 font-semibold text-kertas transition-colors hover:bg-teal-tua"
        >
          Impor dari Excel
        </Link>
      </div>

      {kelas.length === 0 ? (
        <p className="mt-8">
          Belum ada kelas. Impor dari Excel, atau tambah satu kelas di bawah ini.
        </p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kelas.map(({ id, nama, jumlah, aktivasiSampai }) => (
            <li key={id}>
              <Link
                href={`/guru/kelas/${id}`}
                className="block h-full rounded-xl border border-garis bg-kartu p-5 transition-colors hover:border-teal-tua"
              >
                <h2 className="text-lg font-semibold">{nama}</h2>
                <p className="mt-1">{jumlah} siswa</p>
                {aktivasiSampai && (
                  <p className="mt-1 font-semibold text-teal-tua">
                    Aktivasi sedang dibuka
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 max-w-md">
        <Kartu judul="Tambah kelas">
          <FormAksi aksi={tambahKelas} tombol="Tambah kelas" kosongkan>
            <Isian
              label="Nama kelas"
              name="nama"
              required
              maxLength={50}
              placeholder="XI PPLG 1"
            />
          </FormAksi>
        </Kartu>
      </div>
    </main>
  );
}
