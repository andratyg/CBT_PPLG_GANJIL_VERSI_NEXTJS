import { bacaKiriman, sesiHilang } from "@/features/pengerjaan/kiriman";
import { laporanSchema } from "@/features/pengerjaan/pengerjaan.schema";
import { simpanJawaban } from "@/features/pengerjaan/sesi.service";

/** Sama seperti simpan biasa, ditambah catatan pelanggaran. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/ujian/[id]/pelanggaran">,
) {
  const { id } = await params;
  const isi = await bacaKiriman(request, id, {
    rem: "pelanggaran",
    skema: laporanSchema,
  });
  if (isi instanceof Response) return isi;
  const { sesiId, kunci } = isi.sesi;
  const hasil = await simpanJawaban(id, sesiId, kunci, isi.kiriman, isi.kiriman);
  return hasil ? Response.json(hasil) : sesiHilang();
}
