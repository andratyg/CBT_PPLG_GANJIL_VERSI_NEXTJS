import type { Metadata } from "next";
import Link from "next/link";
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
  const [semua, kelas] = await Promise.all([semuaSesi(id), daftarRombel()]);
  const namaKelas = new Map(kelas.map((k) => [k.id, k.nama]));
  const siswa = ringkasPerSiswa(semua);
  const belumDinilai = siswa.filter((s) => s.sesi.hasil?.menungguEsai);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Kembali ke={`/guru/ujian/${id}`}>ujian ini</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">
        Hasil {kuis.judul}
      </h1>
      <p className="mt-2">
        {siswa.length} siswa sudah mulai, {siswa.filter((s) => s.sesi.hasil).length} sudah
        mengumpulkan. KKM {kuis.kkm}.
      </p>
      {belumDinilai.length > 0 && (
        <p className="mt-1">
          Esai {belumDinilai.length} siswa belum dinilai, jadi nilainya masih sementara.{" "}
          <Link
            href={`/guru/ujian/${id}/hasil/${belumDinilai[0].sesi.id}`}
            className="font-semibold text-teal-tua underline"
          >
            Mulai menilai
          </Link>
        </p>
      )}
      <a
        href={`/guru/ujian/${id}/hasil/unduh`}
        download
        className="mt-5 inline-block rounded-full border border-papan px-5 py-2.5 font-semibold text-papan transition-colors hover:bg-papan hover:text-kertas"
      >
        Unduh Excel
      </a>

      {siswa.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-garis bg-kartu">
          <table className="w-full text-left">
            <thead className="border-b border-garis">
              <tr>
                {["Nama", "NIS", "Kelas", "Pelanggaran", "Benar", "Nilai"].map((kolom) => (
                  <th key={kolom} className="px-4 py-3">
                    {kolom}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {siswa.map(({ jumlahPercobaan, sesi }) => (
                <tr key={sesi.nis} className="border-b border-garis last:border-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/guru/ujian/${id}/hasil/${sesi.id}`}
                      className="font-semibold text-teal-tua underline"
                    >
                      {sesi.nama}
                    </Link>
                    {jumlahPercobaan > 1 && (
                      <span className="block text-sm">
                        {jumlahPercobaan} kali mencoba, ini nilai terbaiknya
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{sesi.nis}</td>
                  <td className="px-4 py-3">{namaKelas.get(sesi.rombelId)}</td>
                  <td className="px-4 py-3 tabular-nums">{sesi.pelanggaran.length}</td>
                  {sesi.hasil ? (
                    <>
                      <td className="px-4 py-3 tabular-nums">
                        {sesi.hasil.benar} dari {sesi.hasil.jumlahPg}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-lg font-semibold tabular-nums ${sesi.hasil.nilai < kuis.kkm && !sesi.hasil.menungguEsai ? "text-bata-tua" : ""}`}
                        >
                          {sesi.hasil.nilai}
                        </span>
                        {sesi.hasil.menungguEsai && (
                          <span className="block text-sm">sementara</span>
                        )}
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
