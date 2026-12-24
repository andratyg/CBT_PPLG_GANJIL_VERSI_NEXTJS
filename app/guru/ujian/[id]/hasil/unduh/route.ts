import { notFound } from "next/navigation";

import { ambilKuis } from "@/features/kuis/kuis.service";
import { tulisExcelNilai } from "@/features/pengerjaan/excel-nilai";
import { barisRekap } from "@/features/pengerjaan/rekap-nilai";
import { ringkasPerSiswa } from "@/features/pengerjaan/ringkasan";
import { semuaSesi } from "@/features/pengerjaan/sesi.service";
import { daftarRombel } from "@/features/rombel/rombel.service";
import { daftarSiswa } from "@/features/siswa/siswa.service";
import { wajibGuru } from "@/lib/sesi";
import { headerUnduhan } from "@/lib/unduhan";

export async function GET(
  _: Request,
  { params }: RouteContext<"/guru/ujian/[id]/hasil/unduh">,
) {
  const guru = await wajibGuru();
  const { id } = await params;
  const kuis = await ambilKuis(id, guru);
  if (!kuis) notFound();

  const [sesi, kelas, siswa] = await Promise.all([
    semuaSesi(id),
    daftarRombel(),
    Promise.all(kuis.rombelIds.map(daftarSiswa)),
  ]);
  const baris = barisRekap(
    kuis,
    ringkasPerSiswa(sesi),
    siswa.flat(),
    new Map(kelas.map((k) => [k.id, k.nama])),
  );
  return new Response(new Uint8Array(await tulisExcelNilai(baris)), {
    headers: headerUnduhan(
      `Nilai ${kuis.judul}.xlsx`,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ),
  });
}
