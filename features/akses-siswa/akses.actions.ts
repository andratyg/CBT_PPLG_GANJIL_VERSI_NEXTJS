"use server";

import { redirect } from "next/navigation";

import { jawab, type HasilAksi } from "@/lib/aksi";
import { batalkanHitungan, lolosBatasIp } from "@/lib/batas-ip";
import { hapusSesiUjian, kunciBrowserIni } from "@/lib/sesi-ujian";
import { hapusSesiSiswa, pasangSesiSiswa, wajibSiswaBaru } from "@/lib/sesi-siswa";

import { kodeBaruSchema, masukSiswaSchema } from "./akses.schema";
import { gantiKodePertama, masukSiswa } from "./akses.service";

export async function masukSebagaiSiswa(
  _: HasilAksi,
  form: FormData,
): Promise<HasilAksi> {
  const isian = masukSiswaSchema.safeParse(Object.fromEntries(form));
  if (!isian.success) return { ok: false, pesan: isian.error.issues[0].message };
  if (!(await lolosBatasIp())) {
    return { ok: false, pesan: "Terlalu banyak yang mencoba masuk. Tunggu 10 menit." };
  }

  const hasil = await jawab(async () => {
    await pasangSesiSiswa(await masukSiswa(isian.data.nis, isian.data.kode));
    await kunciBrowserIni();
    return "";
  });
  if (!hasil.ok) return hasil;
  await batalkanHitungan();
  redirect("/siswa");
}

export async function gantiKodeSiswa(
  _: HasilAksi,
  form: FormData,
): Promise<HasilAksi> {
  const siswa = await wajibSiswaBaru();
  const isian = kodeBaruSchema(siswa.nis).safeParse(Object.fromEntries(form));
  if (!isian.success) return { ok: false, pesan: isian.error.issues[0].message };

  const hasil = await jawab(async () => {
    await pasangSesiSiswa(await gantiKodePertama(siswa, isian.data.kode));
    return "";
  });
  if (!hasil.ok) return hasil;
  redirect("/siswa");
}

export async function keluarSiswa() {
  await hapusSesiSiswa();
  await hapusSesiUjian();
  redirect("/");
}
