import "server-only";

import { db } from "@/lib/firebase-admin";

import { pengaturanSchema, type Pengaturan } from "./pengaturan.schema";

const TAHAN_MS = 5 * 60 * 1000;
let simpanan: { sampai: number; nilai: Pengaturan } | undefined;

/** Ditahan 5 menit di memori server supaya hemat jatah baca harian Firestore. */
export async function ambilPengaturan(): Promise<Pengaturan> {
  if (simpanan && simpanan.sampai > Date.now()) return simpanan.nilai;

  const dokumen = await db().doc("pengaturan/umum").get();
  const nilai = pengaturanSchema.parse(dokumen.data() ?? {});
  simpanan = { sampai: Date.now() + TAHAN_MS, nilai };
  return nilai;
}
