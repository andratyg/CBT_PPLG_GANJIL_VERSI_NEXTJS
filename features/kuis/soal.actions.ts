"use server";

import { randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";

import { jawab, PesanPengguna, type HasilAksi } from "@/lib/aksi";
import { bacaExcel } from "@/lib/excel";
import { wajibGuru } from "@/lib/sesi";

import { bacaBarisSoal } from "./impor-soal";
import { wajibKuis } from "./kuis.service";
import { daftarSoalSchema, type Soal } from "./soal.schema";
import { simpanSoal } from "./soal.service";

export async function simpanDaftarSoal(
  kuisId: string,
  mentah: unknown,
): Promise<NonNullable<HasilAksi>> {
  const guru = await wajibGuru();
  const daftar = daftarSoalSchema.safeParse(mentah);
  if (!daftar.success) {
    const [{ path, message }] = daftar.error.issues;
    const nomor = typeof path[0] === "number" ? `Soal ${path[0] + 1}: ` : "";
    return { ok: false, pesan: nomor + message };
  }

  return jawab(async () => {
    await wajibKuis(kuisId, guru);
    const dinilaiUlang = await simpanSoal(kuisId, daftar.data, guru);
    revalidatePath("/guru", "layout");
    return dinilaiUlang > 0
      ? `${daftar.data.length} soal disimpan, ${dinilaiUlang} hasil dinilai ulang.`
      : `${daftar.data.length} soal disimpan.`;
  });
}

export type HasilBacaSoal = { soal: Soal[]; galat: string[] };

/** Cuma membaca. Soalnya masuk ke editor dulu, baru disimpan guru. */
export async function bacaBerkasSoal(form: FormData): Promise<HasilBacaSoal> {
  await wajibGuru();
  try {
    const lembar = await bacaExcel(form.get("berkas"), "Soal");
    return bacaBarisSoal(lembar, () => randomBytes(4).toString("hex"));
  } catch (error) {
    if (error instanceof PesanPengguna) return { soal: [], galat: [error.message] };
    throw error;
  }
}
