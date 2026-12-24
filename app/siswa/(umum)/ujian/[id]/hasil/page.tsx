import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Kartu } from "@/components/dasar";
import { Kembali } from "@/components/kembali";
import { kuisUntukSiswa } from "@/features/kuis/kuis.service";
import { BersihkanLokal } from "@/features/pengerjaan/bersihkan-lokal";
import { sesiTerakhir } from "@/features/pengerjaan/sesi.service";
import { wajibSiswa } from "@/lib/sesi-siswa";
import { waktuWib } from "@/lib/waktu";

export const metadata: Metadata = { title: "Hasil" };

export default async function HalamanHasil({
  params,
}: PageProps<"/siswa/ujian/[id]/hasil">) {
  const siswa = await wajibSiswa();
  const { id } = await params;
  const [kuis, sesi] = await Promise.all([
    kuisUntukSiswa(id),
    sesiTerakhir(id, siswa.nis),
  ]);
  if (!kuis || !sesi) notFound();
  const { hasil } = sesi;

  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <Kembali ke="/siswa">beranda</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">{kuis.judul}</h1>
      <div className="mt-8">
        <Kartu>
          {!hasil ? (
            <p>
              Kamu masih mengerjakan ini.{" "}
              <Link
                href={`/siswa/ujian/${id}`}
                className="font-semibold text-teal-tua underline"
              >
                Lanjutkan
              </Link>
            </p>
          ) : (
            <>
              <BersihkanLokal nis={siswa.nis} kuisId={id} sesiId={sesi.id} />
              <p>
                Jawabanmu sudah terkumpul
                {sesi.dikumpulkanPada && `, ${waktuWib(sesi.dikumpulkanPada)}`}.
              </p>
              {sesi.dihentikan && (
                <p className="mt-2 text-bata-tua">
                  {sesi.dihentikan.oleh === "guru"
                    ? "Ujianmu dihentikan gurumu."
                    : "Ujianmu dikumpulkan otomatis karena batas pelanggarannya tercapai. Kalau ini salah paham, bilang ke gurumu."}
                </p>
              )}
              {kuis.tampilkanNilai ? (
                <>
                  <p className="mt-4 font-judul text-7xl font-semibold text-papan">
                    {hasil.nilai}
                  </p>
                  <p className="mt-2">
                    {hasil.benar} dari {hasil.jumlahPg} pilihan ganda benar. KKM{" "}
                    {kuis.kkm}
                    {!hasil.menungguEsai &&
                      (hasil.nilai >= kuis.kkm ? ", kamu tuntas" : ", kamu belum tuntas")}
                    .
                  </p>
                  {hasil.menungguEsai && (
                    <p className="mt-2">Ini nilai sementara, esainya belum dinilai.</p>
                  )}
                </>
              ) : (
                <p className="mt-2">Nilainya diumumkan gurumu.</p>
              )}
            </>
          )}
        </Kartu>
      </div>
    </main>
  );
}
