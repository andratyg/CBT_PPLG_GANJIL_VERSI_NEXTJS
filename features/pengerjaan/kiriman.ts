import "server-only";

import type { z } from "zod";

import { sesiUjianBrowser, type PegangSesi } from "@/lib/sesi-ujian";

// Dokumen Firestore maksimal 1 MiB, termasuk isi sesi yang lain.
const MAKS_BYTE = 800 * 1024;
const JEDA_MIN_MS = 1500;
const terakhir = new Map<string, number>();

/** Rem di memori server, supaya kiriman beruntun tidak memakan jatah harian. */
function terlaluSering(siapa: string): boolean {
  const kini = Date.now();
  if (kini - (terakhir.get(siapa) ?? 0) < JEDA_MIN_MS) return true;
  if (terakhir.size > 5000) terakhir.clear();
  terakhir.set(siapa, kini);
  return false;
}

export const sesiHilang = () =>
  Response.json({ pesan: "Sesi ujian ini tidak berlaku lagi." }, { status: 409 });

/** `rem` nama jenis kirimannya, supaya tiap jenis punya jedanya sendiri. */
export async function bacaKiriman<Skema extends z.ZodType>(
  request: Request,
  kuisId: string,
  { rem, skema }: { rem?: string; skema: Skema },
): Promise<Response | { sesi: PegangSesi; kiriman: z.infer<Skema> }> {
  const sesi = await sesiUjianBrowser(kuisId);
  if (!sesi) return sesiHilang();
  if (rem && terlaluSering(`${rem}:${kuisId}:${sesi.sesiId}`)) {
    return new Response(null, { status: 429 });
  }

  const teks = await request.text();
  if (Buffer.byteLength(teks) > MAKS_BYTE) return new Response(null, { status: 413 });
  let isi: unknown = null;
  try {
    isi = JSON.parse(teks);
  } catch {
    // Ditolak bersama isian lain yang salah di bawah.
  }
  const kiriman = skema.safeParse(isi);
  return kiriman.success
    ? { sesi, kiriman: kiriman.data }
    : new Response(null, { status: 400 });
}
