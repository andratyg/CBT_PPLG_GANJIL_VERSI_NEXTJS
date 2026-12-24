import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Isian, Kartu, Pilihan } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import { Hapus } from "@/components/hapus";
import { Kembali } from "@/components/kembali";
import {
  aturAktivasiKelas,
  hapusKelas,
  ubahNamaKelas,
} from "@/features/rombel/rombel.actions";
import { LAMA_AKTIVASI } from "@/features/rombel/rombel.schema";
import { ambilRombel } from "@/features/rombel/rombel.service";
import { tambahSiswaKeKelas } from "@/features/siswa/siswa.actions";
import { daftarSiswa } from "@/features/siswa/siswa.service";
import { wajibGuru } from "@/lib/sesi";
import { waktuWib } from "@/lib/waktu";

export const metadata: Metadata = { title: "Isi kelas" };

export default async function HalamanIsiKelas({
  params,
}: PageProps<"/guru/kelas/[id]">) {
  await wajibGuru();
  const { id } = await params;
  const [kelas, siswa] = await Promise.all([ambilRombel(id), daftarSiswa(id)]);
  if (!kelas) notFound();

  const belumGanti = siswa.filter((s) => !s.sudahGantiKode).length;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Kembali ke="/guru/kelas">daftar kelas</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">{kelas.nama}</h1>
      <p className="mt-2">
        {siswa.length} siswa
        {siswa.length > 0 &&
          (belumGanti > 0
            ? `, ${belumGanti} belum mengganti kode.`
            : ", semuanya sudah mengganti kode.")}
      </p>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="overflow-x-auto rounded-xl border border-garis bg-kartu">
          {siswa.length === 0 ? (
            <p className="p-5">Belum ada siswa di kelas ini.</p>
          ) : (
            <table className="w-full text-left">
              <thead className="border-b border-garis">
                <tr>
                  <th className="px-4 py-3">Nama</th>
                  <th className="px-4 py-3">NIS</th>
                  <th className="px-4 py-3">Rayon</th>
                  <th className="px-4 py-3">Kode</th>
                </tr>
              </thead>
              <tbody>
                {siswa.map(({ nis, nama, rayon, sudahGantiKode }) => (
                  <tr key={nis} className="border-b border-garis last:border-0">
                    <td className="px-4 py-3">
                      <Link
                        href={`/guru/kelas/${id}/siswa/${nis}`}
                        className="font-semibold text-teal-tua underline"
                      >
                        {nama}
                      </Link>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{nis}</td>
                    <td className="px-4 py-3">{rayon}</td>
                    <td className="px-4 py-3">
                      {sudahGantiKode ? (
                        "Sudah diganti"
                      ) : (
                        <span className="font-semibold text-bata-tua">Masih NIS</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="grid gap-6">
          <Kartu judul="Aktivasi kode">
            <p className="mb-4">
              {kelas.aktivasiSampai
                ? `Dibuka sampai ${waktuWib(kelas.aktivasiSampai)}.`
                : "Sedang ditutup. Siswa yang kodenya masih NIS belum bisa masuk."}
            </p>
            <FormAksi aksi={aturAktivasiKelas.bind(null, id)} tombol="Simpan">
              <Pilihan label="Boleh masuk pakai NIS selama" name="lama">
                {Object.entries(LAMA_AKTIVASI).map(([nilai, { label }]) => (
                  <option key={nilai} value={nilai}>
                    {label}
                  </option>
                ))}
                <option value="tutup">Tutup sekarang</option>
              </Pilihan>
            </FormAksi>
          </Kartu>

          <Kartu judul="Tambah siswa">
            <FormAksi
              aksi={tambahSiswaKeKelas.bind(null, id)}
              tombol="Tambah siswa"
              kosongkan
            >
              <Isian label="NIS" name="nis" required inputMode="numeric" maxLength={20} />
              <Isian label="Nama" name="nama" required maxLength={100} />
              <Isian label="Rayon" name="rayon" maxLength={50} bantuan="Boleh kosong." />
            </FormAksi>
          </Kartu>

          <Kartu judul="Atur kelas">
            <FormAksi aksi={ubahNamaKelas.bind(null, id)} tombol="Ganti nama" gaya="biasa">
              <Isian
                label="Nama kelas"
                name="nama"
                required
                maxLength={50}
                defaultValue={kelas.nama}
              />
            </FormAksi>
            <div className="mt-5">
              <Hapus
                label="Hapus kelas"
                peringatan="Cuma kelas yang kosong yang bisa dihapus."
                aksi={hapusKelas.bind(null, id)}
              />
            </div>
          </Kartu>
        </div>
      </div>
    </main>
  );
}
