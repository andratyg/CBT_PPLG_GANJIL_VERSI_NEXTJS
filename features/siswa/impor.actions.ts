"use server";

import { revalidatePath } from "next/cache";

import { jawab, PesanPengguna, type HasilAksi } from "@/lib/aksi";
import { bacaExcel } from "@/lib/excel";
import { wajibGuru } from "@/lib/sesi";

import {
  bacaBarisSiswa,
  daftarImporSchema,
  type BarisPratinjau,
  type Masalah,
} from "./impor";
import { imporSiswa, pratinjau } from "./impor.service";

export type HasilPratinjau =
  | null
  | { ok: false; pesan: string }
  | {
      ok: true;
      baris: BarisPratinjau[];
      kelasBaru: string[];
      masalah: Masalah[];
    };

export async function periksaBerkas(
  _: HasilPratinjau,
  form: FormData,
): Promise<HasilPratinjau> {
  await wajibGuru();
  try {
    const lembar = await bacaExcel(form.get("berkas"));
    const { siswa, masalah } = bacaBarisSiswa(lembar, String(form.get("kelas") ?? ""));
    return { ok: true, masalah, ...(await pratinjau(siswa)) };
  } catch (error) {
    if (error instanceof PesanPengguna) return { ok: false, pesan: error.message };
    throw error;
  }
}

/** Isi pratinjau datang dari browser, jadi diperiksa lagi dari awal. */
export async function simpanImpor(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const guru = await wajibGuru();
  let mentah: unknown;
  try {
    mentah = JSON.parse(String(form.get("daftar")));
  } catch {
    mentah = null;
  }
  const daftar = daftarImporSchema.safeParse(mentah);
  if (!daftar.success) {
    return { ok: false, pesan: "Daftarnya tidak terbaca. Unggah ulang berkasnya." };
  }

  return jawab(async () => {
    const { baru, berubah, sama } = await imporSiswa(daftar.data, guru);
    revalidatePath("/guru", "layout");
    return `Selesai. ${baru} siswa baru, ${berubah} diperbarui, ${sama} tidak berubah.`;
  });
}
