import { kirimanSchema, type Kiriman } from "./pengerjaan.schema";

const kunci = (kuisId: string, sesiId: string) => `aksara:${kuisId}:${sesiId}`;

/** Jawaban di browser menang kalau lebih baru dari yang ada di server. */
export function bacaLokal(kuisId: string, sesiId: string, server: Kiriman): Kiriman {
  try {
    const teks = localStorage.getItem(kunci(kuisId, sesiId));
    const lokal = kirimanSchema.safeParse(JSON.parse(teks ?? "null"));
    if (lokal.success && lokal.data.urut > server.urut) return lokal.data;
  } catch {
    // Isinya rusak atau localStorage dimatikan. Pakai yang dari server.
  }
  return server;
}

export function tulisLokal(kuisId: string, sesiId: string, isi: Kiriman) {
  try {
    localStorage.setItem(kunci(kuisId, sesiId), JSON.stringify(isi));
  } catch {
    // Penuh atau dimatikan. Jawabannya tetap dikirim ke server tiap menit.
  }
}

export function hapusLokal(kuisId: string, sesiId: string) {
  try {
    localStorage.removeItem(kunci(kuisId, sesiId));
  } catch {
    // Tidak apa-apa.
  }
}
