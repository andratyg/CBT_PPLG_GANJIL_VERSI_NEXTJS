import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Isian, Kartu, Pilihan } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import { Hapus } from "@/components/hapus";
import { Kembali } from "@/components/kembali";
import { daftarRombel } from "@/features/rombel/rombel.service";
import {
  hapusDataSiswa,
  resetKodeSiswa,
  ubahDataSiswa,
} from "@/features/siswa/siswa.actions";
import { nisSchema } from "@/features/siswa/siswa.schema";
import { ambilSiswa } from "@/features/siswa/siswa.service";
import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Data siswa" };

export default async function HalamanSiswa({
  params,
}: PageProps<"/guru/kelas/[id]/siswa/[nis]">) {
  await wajibGuru();
  const { nis } = await params;
  if (!nisSchema.safeParse(nis).success) notFound();
  const [siswa, kelas] = await Promise.all([ambilSiswa(nis), daftarRombel()]);
  if (!siswa) notFound();

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Kembali ke={`/guru/kelas/${siswa.rombelId}`}>isi kelas</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">{siswa.nama}</h1>
      <p className="mt-2 tabular-nums">NIS {siswa.nis}</p>

      <div className="mt-8 grid gap-6">
        <Kartu judul="Data siswa">
          <FormAksi aksi={ubahDataSiswa.bind(null, nis)} tombol="Simpan">
            <Isian
              label="Nama"
              name="nama"
              required
              maxLength={100}
              defaultValue={siswa.nama}
            />
            <Pilihan label="Kelas" name="rombelId" defaultValue={siswa.rombelId}>
              {kelas.map(({ id, nama }) => (
                <option key={id} value={id}>
                  {nama}
                </option>
              ))}
            </Pilihan>
            <Isian
              label="Rayon"
              name="rayon"
              maxLength={50}
              defaultValue={siswa.rayon}
            />
          </FormAksi>
        </Kartu>

        <Kartu judul="Kode masuk">
          <p className="mb-4">
            {siswa.sudahGantiKode
              ? "Siswa ini sudah punya kode sendiri. Reset kalau kodenya lupa."
              : "Kodenya masih NIS. Siswa ini harus menggantinya waktu pertama masuk."}
          </p>
          <FormAksi
            aksi={resetKodeSiswa.bind(null, nis)}
            tombol="Reset kode jadi NIS"
            gaya="biasa"
          />
        </Kartu>

        <Kartu>
          <Hapus
            label="Hapus siswa"
            peringatan="Datanya hilang dan tidak bisa dikembalikan."
            aksi={hapusDataSiswa.bind(null, nis, siswa.rombelId)}
          />
        </Kartu>
      </div>
    </main>
  );
}
