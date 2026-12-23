import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Kembali } from "@/components/kembali";
import { ambilKuis } from "@/features/kuis/kuis.service";
import { ringkasPerSiswa } from "@/features/pengerjaan/ringkasan";
import { semuaSesi } from "@/features/pengerjaan/sesi.service";
import { daftarRombel } from "@/features/rombel/rombel.service";
import { wajibGuru } from "@/lib/sesi";

export const metadata: Metadata = { title: "Hasil ujian" };

export default async function HalamanHasilUjian({
  params,
}: PageProps<"/guru/ujian/[id]/hasil">) {
  const guru = await wajibGuru();
  const { id } = await params;
  const kuis = await ambilKuis(id, guru);
  if (!kuis) notFound();
  const [sesi, kelas] = await Promise.all([semuaSesi(id), daftarRombel()]);
  const namaKelas = new Map(kelas.map((k) => [k.id, k.nama]));
  const siswa = ringkasPerSiswa(sesi);
  const adaEsai = siswa.some((s) => s.terbaik?.menungguEsai);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Kembali ke={`/guru/ujian/${id}`}>ujian ini</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">
        Hasil {kuis.judul}
      </h1>
      <p className="mt-2">
        {siswa.length} siswa sudah mulai, {siswa.filter((s) => s.terbaik).length} sudah
        mengumpulkan. KKM {kuis.kkm}.
      </p>
      {adaEsai && (
        <p className="mt-1">Nilainya masih sementara, karena esai belum dinilai.</p>
      )}

      {siswa.length > 0 && (
        <div className="mt-8 overflow-x-auto rounded-xl border border-garis bg-kartu">
          <table className="w-full text-left">
            <thead className="border-b border-garis">
              <tr>
                {["Nama", "NIS", "Kelas", "Benar", "Nilai"].map((kolom) => (
                  <th key={kolom} className="px-4 py-3">
                    {kolom}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {siswa.map(({ nis, nama, rombelId, percobaan, terbaik }) => (
                <tr key={nis} className="border-b border-garis last:border-0">
                  <td className="px-4 py-3 font-semibold">
                    {nama}
                    {percobaan > 1 && (
                      <span className="block text-sm font-normal">
                        {percobaan} kali mencoba, ini nilai terbaiknya
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{nis}</td>
                  <td className="px-4 py-3">{namaKelas.get(rombelId)}</td>
                  {terbaik ? (
                    <>
                      <td className="px-4 py-3 tabular-nums">
                        {terbaik.benar} dari {terbaik.jumlahPg}
                      </td>
                      <td
                        className={`px-4 py-3 text-lg font-semibold tabular-nums ${terbaik.nilai < kuis.kkm && !terbaik.menungguEsai ? "text-bata-tua" : ""}`}
                      >
                        {terbaik.nilai}
                      </td>
                    </>
                  ) : (
                    <td colSpan={2} className="px-4 py-3">
                      Sedang mengerjakan
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
