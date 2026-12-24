import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { Kartu } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import { Kembali } from "@/components/kembali";
import { tokenSchema, TIPE } from "@/features/kuis/kuis.schema";
import { cariToken } from "@/features/kuis/kuis.service";
import { mulaiUjian } from "@/features/pengerjaan/pengerjaan.actions";
import { alasanDitolak, sesiTerakhir } from "@/features/pengerjaan/sesi.service";
import { wajibSiswa } from "@/lib/sesi-siswa";
import { waktuWib } from "@/lib/waktu";

export const metadata: Metadata = { title: "Mulai ujian" };

export default async function HalamanMulai({
  params,
}: PageProps<"/siswa/token/[token]">) {
  const siswa = await wajibSiswa();
  const token = tokenSchema.safeParse((await params).token);
  const kuis = token.success ? await cariToken(token.data) : null;
  if (!kuis) notFound();

  const sesi = await sesiTerakhir(kuis.id, siswa.nis);
  if (sesi?.status === "selesai" && kuis.tipe === "ujian") {
    redirect(`/siswa/ujian/${kuis.id}/hasil`);
  }
  const berjalan = sesi?.status === "mengerjakan";
  const alasan = berjalan ? null : alasanDitolak(kuis, siswa);

  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <Kembali ke="/siswa">beranda</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">{kuis.judul}</h1>
      <p className="mt-2">
        {TIPE[kuis.tipe]}, {kuis.jumlahSoal} soal, {kuis.durasiMenit} menit.
      </p>
      {kuis.selesaiPada && <p>Ditutup {waktuWib(kuis.selesaiPada)}.</p>}

      <div className="mt-8">
        <Kartu>
          {alasan ? (
            <p className="font-semibold text-bata-tua">{alasan}</p>
          ) : (
            <>
              <ul className="mb-5 grid list-disc gap-1 pl-5">
                {berjalan ? (
                  <li>
                    Kamu sudah mulai. Waktunya jalan terus sampai{" "}
                    {waktuWib(sesi.batasPada)}.
                  </li>
                ) : (
                  <li>Waktunya langsung jalan begitu kamu mulai.</li>
                )}
                <li>Jawaban tersimpan otomatis, jadi tidak hilang kalau internet putus.</li>
                {kuis.antiContek && (
                  <li>
                    Wajib layar penuh. Pindah tab, menutup, atau memuat ulang halaman ujian
                    langsung dihitung pelanggaran
                    {kuis.maksPelanggaran > 0 &&
                      `, dan di pelanggaran ke-${kuis.maksPelanggaran} jawabanmu dikumpulkan`}
                    .
                  </li>
                )}
                {kuis.tipe === "ujian" && <li>Ujian ini cuma bisa dikerjakan sekali.</li>}
              </ul>
              <FormAksi
                aksi={mulaiUjian.bind(null, kuis.token)}
                tombol={berjalan ? "Lanjutkan" : "Mulai sekarang"}
              />
            </>
          )}
          {sesi?.status === "selesai" && (
            <Link
              href={`/siswa/ujian/${kuis.id}/hasil`}
              className="mt-4 inline-block text-teal-tua underline"
            >
              Lihat hasil terakhir
            </Link>
          )}
        </Kartu>
      </div>
    </main>
  );
}
