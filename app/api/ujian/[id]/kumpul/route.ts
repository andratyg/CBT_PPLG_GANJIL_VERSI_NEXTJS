import { bacaKiriman, sesiHilang } from "@/features/pengerjaan/kiriman";
import { kumpulkan } from "@/features/pengerjaan/sesi.service";

export async function POST(
  request: Request,
  { params }: RouteContext<"/api/ujian/[id]/kumpul">,
) {
  const { id } = await params;
  const isi = await bacaKiriman(request, id, { rem: false });
  if (isi instanceof Response) return isi;
  const { sesiId, kunci } = isi.sesi;
  const terkumpul = await kumpulkan(id, sesiId, kunci, isi.kiriman);
  return terkumpul ? Response.json({ selesai: true }) : sesiHilang();
}
