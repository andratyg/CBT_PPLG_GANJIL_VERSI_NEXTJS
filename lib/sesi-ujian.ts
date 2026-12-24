import "server-only";

import { randomBytes } from "node:crypto";

import { cookies } from "next/headers";
import { z } from "zod";

import { COOKIE_PERANGKAT, COOKIE_UJIAN } from "./cookie";
import { bacaToken, buatToken } from "./token";

const isiSchema = z.object({
  kuisId: z.string(),
  sesiId: z.string(),
  /** Menandai browser mana yang memegang sesi ini. */
  kunci: z.string(),
});

export type PegangSesi = z.infer<typeof isiSchema>;

/**
 * Penanda browser ini. Sudah dipasang sejak siswa masuk, supaya kalau jawaban
 * server hilang di jalan, menekan Mulai lagi tidak dianggap perangkat lain.
 */
export async function kunciBrowserIni(): Promise<string> {
  const kotak = await cookies();
  const ada = kotak.get(COOKIE_PERANGKAT)?.value;
  if (ada && /^[\w-]{32}$/.test(ada)) return ada;
  const kunci = randomBytes(24).toString("base64url");
  kotak.set(COOKIE_PERANGKAT, kunci, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 12 * 60 * 60,
  });
  return kunci;
}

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
