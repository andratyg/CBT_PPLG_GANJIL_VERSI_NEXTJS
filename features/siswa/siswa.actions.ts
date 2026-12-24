"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { jawab, type HasilAksi } from "@/lib/aksi";
import { wajibGuru } from "@/lib/sesi";

import { nisSchema, siswaSchema } from "./siswa.schema";
import { hapusSiswa, resetKode, tambahSiswa, ubahSiswa } from "./siswa.service";

const segarkan = () => revalidatePath("/guru", "layout");

const bacaForm = (form: FormData, tetap: object) =>
  siswaSchema.safeParse({ ...Object.fromEntries(form), ...tetap });

export async function tambahSiswaKeKelas(
  rombelId: string,
  _: HasilAksi,
  form: FormData,
): Promise<HasilAksi> {
  await wajibGuru();
  const data = bacaForm(form, { rombelId });
  if (!data.success) return { ok: false, pesan: data.error.issues[0].message };

  return jawab(async () => {
    await tambahSiswa(data.data);
    segarkan();
    return `${data.data.nama} ditambahkan.`;
  });
}

export async function ubahDataSiswa(
  nis: string,
  _: HasilAksi,
  form: FormData,
): Promise<HasilAksi> {
  await wajibGuru();
  const data = bacaForm(form, { nis });
  if (!data.success) return { ok: false, pesan: data.error.issues[0].message };

  return jawab(async () => {
    await ubahSiswa(data.data);
    segarkan();
    return "Data siswa disimpan.";
  });
}

export async function resetKodeSiswa(nis: string): Promise<HasilAksi> {
  const guru = await wajibGuru();
  if (!nisSchema.safeParse(nis).success) return { ok: false, pesan: "NIS tidak benar." };

  return jawab(async () => {
    const nama = await resetKode(nis, guru);
    segarkan();
    return `Kode ${nama} kembali jadi NIS. Buka aktivasi kelasnya supaya bisa masuk lagi.`;
  });
}

export async function hapusDataSiswa(
  nis: string,
  rombelId: string,
): Promise<HasilAksi> {
  const guru = await wajibGuru();
  if (!nisSchema.safeParse(nis).success) return { ok: false, pesan: "NIS tidak benar." };

  await hapusSiswa(nis, guru);
  segarkan();
  redirect(`/guru/kelas/${encodeURIComponent(rombelId)}`);
}
