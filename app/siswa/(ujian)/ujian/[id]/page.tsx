import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ambilSoal, kuisUntukSiswa } from "@/features/kuis/kuis.service";
import { soalUntukSiswa } from "@/features/kuis/nilai";
import { LembarUjian } from "@/features/pengerjaan/lembar-ujian";
import { ambilSesi } from "@/features/pengerjaan/sesi.service";
import { wajibSiswa } from "@/lib/sesi-siswa";
import { sesiUjianBrowser } from "@/lib/sesi-ujian";

export const metadata: Metadata = { title: "Ujian" };

export default async function HalamanUjian({
  params,
}: PageProps<"/siswa/ujian/[id]">) {
  const siswa = await wajibSiswa();
  const { id } = await params;
  const pegang = await sesiUjianBrowser(id);
  const sesi = pegang && (await ambilSesi(id, pegang.sesiId, pegang.kunci));
  if (!sesi || sesi.nis !== siswa.nis) redirect("/siswa");

  const sisaDetik = Math.ceil((sesi.batasPada.getTime() - new Date().getTime()) / 1000);
  // Yang waktunya habis tetap dibuka, karena halamannya langsung mengumpulkan.
  if (sesi.status === "selesai") redirect(`/siswa/ujian/${id}/hasil`);

  const [kuis, soal] = await Promise.all([kuisUntukSiswa(id), ambilSoal(id)]);
  if (!kuis || soal.length === 0) redirect("/siswa");

  return (
    <LembarUjian
      kuisId={id}
      sesiId={sesi.id}
      judul={kuis.judul}
      soal={soalUntukSiswa(soal, sesi.id, kuis.acakSoal)}
      server={{ jawaban: sesi.jawaban, urut: sesi.urut }}
      sisaDetik={Math.max(0, sisaDetik)}
      pelanggaran={sesi.pelanggaran.length}
      terakhir={sesi.pelanggaran.at(-1)?.jenis ?? null}
      babak={sesi.babak}
      antiContek={kuis.antiContek}
      maksPelanggaran={kuis.maksPelanggaran}
    />
  );
}
