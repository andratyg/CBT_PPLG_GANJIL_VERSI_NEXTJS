import "server-only";

import { cookies } from "next/headers";
import { z } from "zod";

import { COOKIE_UJIAN } from "./cookie";
import { bacaToken, buatToken } from "./token";

const isiSchema = z.object({
  kuisId: z.string(),
  sesiId: z.string(),
  /** Menandai browser mana yang memegang sesi ini. */
  kunci: z.string(),
});

export type PegangSesi = z.infer<typeof isiSchema>;

/**
 * Cukup dari cookie, tanpa membaca data siswa, karena ini dipanggil tiap
 * menit per siswa. Kuncinya tetap dicocokkan dengan dokumen sesi.
 */
export async function sesiUjianBrowser(kuisId: string): Promise<PegangSesi | null> {
  const cookie = (await cookies()).get(COOKIE_UJIAN)?.value;
  const isi = isiSchema.safeParse(cookie && bacaToken(cookie));
  return isi.success && isi.data.kuisId === kuisId ? isi.data : null;
}

export async function pasangSesiUjian(isi: PegangSesi) {
  (await cookies()).set(COOKIE_UJIAN, buatToken(isi), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}

export async function hapusSesiUjian() {
  (await cookies()).delete(COOKIE_UJIAN);
}
