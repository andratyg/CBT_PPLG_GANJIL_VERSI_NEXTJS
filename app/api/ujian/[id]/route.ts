import { bacaKiriman, sesiHilang } from "@/features/pengerjaan/kiriman";
import { kirimanSchema } from "@/features/pengerjaan/pengerjaan.schema";
import { simpanJawaban } from "@/features/pengerjaan/sesi.service";

/** Simpan jawaban dan tanda masih online, tiap menit per siswa. */
export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/ujian/[id]">,
) {
  const { id } = await params;
  const isi = await bacaKiriman(request, id, {
    rem: "simpan",
    skema: kirimanSchema,
  });
  if (isi instanceof Response) return isi;
  const { sesiId, kunci } = isi.sesi;
  const hasil = await simpanJawaban(id, sesiId, kunci, isi.kiriman);
  return hasil ? Response.json(hasil) : sesiHilang();
}
