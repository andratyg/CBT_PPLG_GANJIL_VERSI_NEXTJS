import "server-only";

import { sesiUjianBrowser, type PegangSesi } from "@/lib/sesi-ujian";

import { kirimanSchema, type Kiriman } from "./pengerjaan.schema";

// Dokumen Firestore maksimal 1 MiB, termasuk isi sesi yang lain.
const MAKS_BYTE = 800 * 1024;
const JEDA_MIN_MS = 3000;
const terakhir = new Map<string, number>();

/** Rem di memori server, supaya kiriman beruntun tidak memakan jatah harian. */
function terlaluSering(sesiId: string): boolean {
  const kini = Date.now();
  if (kini - (terakhir.get(sesiId) ?? 0) < JEDA_MIN_MS) return true;
  if (terakhir.size > 5000) terakhir.clear();
  terakhir.set(sesiId, kini);
  return false;
}

export const sesiHilang = () =>
  Response.json({ pesan: "Sesi ujian ini tidak berlaku lagi." }, { status: 409 });

export async function bacaKiriman(
  request: Request,
  kuisId: string,
  { rem }: { rem: boolean },
): Promise<Response | { sesi: PegangSesi; kiriman: Kiriman }> {
  const sesi = await sesiUjianBrowser(kuisId);
  if (!sesi) return sesiHilang();
  if (rem && terlaluSering(sesi.sesiId)) return new Response(null, { status: 429 });

  const teks = await request.text();
  if (Buffer.byteLength(teks) > MAKS_BYTE) return new Response(null, { status: 413 });
  let isi: unknown = null;
  try {
    isi = JSON.parse(teks);
  } catch {
    // Ditolak bersama isian lain yang salah di bawah.
  }
  const kiriman = kirimanSchema.safeParse(isi);
  return kiriman.success
    ? { sesi, kiriman: kiriman.data }
    : new Response(null, { status: 400 });
}
