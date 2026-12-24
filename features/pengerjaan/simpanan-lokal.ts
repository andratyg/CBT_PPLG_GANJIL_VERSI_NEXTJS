import { z } from "zod";

import {
  kirimanSchema,
  laporanSchema,
  type JenisPelanggaran,
  type Kiriman,
  type Laporan,
} from "./pengerjaan.schema";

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

const kunciLapor = (kuisId: string, sesiId: string) => `${kunci(kuisId, sesiId)}:lapor`;
const kunciDibuka = (kuisId: string, sesiId: string) => `${kunci(kuisId, sesiId)}:dibuka`;

const antreanSchema = laporanSchema
  .pick({ dasar: true, jenis: true })
  .extend({ babak: z.number() });

/** Pelanggaran yang belum sampai ke server waktu halaman dimuat ulang. */
export function bacaAntrean(
  kuisId: string,
  sesiId: string,
  server: { babak: number; tercatat: number },
): JenisPelanggaran[] {
  try {
    const teks = localStorage.getItem(kunciLapor(kuisId, sesiId));
    const { babak, dasar, jenis } = antreanSchema.parse(JSON.parse(teks ?? "null"));
    // Babaknya beda berarti guru sudah membuka lagi, jadi yang lama dimaafkan.
    if (babak !== server.babak) return [];
    // Sebagian bisa sudah sampai lewat titipan.
    return jenis.slice(Math.max(0, server.tercatat - dasar));
  } catch {
    return [];
  }
}

export function tulisAntrean(
  kuisId: string,
  sesiId: string,
  isi: Laporan & { babak: number },
) {
  try {
    if (isi.jenis.length === 0) localStorage.removeItem(kunciLapor(kuisId, sesiId));
    else localStorage.setItem(kunciLapor(kuisId, sesiId), JSON.stringify(isi));
  } catch {
    // Tetap dikirim selama halamannya terbuka.
  }
}

/** true kalau soalnya sudah pernah tampil di browser ini. */
export function pernahDibuka(kuisId: string, sesiId: string): boolean {
  try {
    return localStorage.getItem(kunciDibuka(kuisId, sesiId)) !== null;
  } catch {
    return false;
  }
}

export function tandaiDibuka(kuisId: string, sesiId: string) {
  try {
    localStorage.setItem(kunciDibuka(kuisId, sesiId), "1");
  } catch {
    // Tidak apa-apa.
  }
}

export function hapusLokal(kuisId: string, sesiId: string) {
  try {
    localStorage.removeItem(kunci(kuisId, sesiId));
    localStorage.removeItem(kunciLapor(kuisId, sesiId));
    localStorage.removeItem(kunciDibuka(kuisId, sesiId));
  } catch {
    // Tidak apa-apa.
  }
}

/** Komputer lab dipakai bergantian, jadi jawaban siswa lain dibuang. */
export function buangPunyaLain(nis: string) {
  try {
    for (const nama of Object.keys(localStorage)) {
      const [awalan, , sesiId] = nama.split(":");
      if (awalan === "aksara" && !sesiId?.startsWith(`${nis}-`)) {
        localStorage.removeItem(nama);
      }
    }
  } catch {
    // Tidak apa-apa.
  }
}
