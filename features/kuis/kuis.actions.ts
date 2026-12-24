"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { catatPemakaian } from "@/features/pemakaian/pemakaian.service";
import { hentikanYangMencapaiBatas } from "@/features/pengerjaan/pengawasan.service";
import { jawab, type HasilAksi } from "@/lib/aksi";
import { wajibGuru } from "@/lib/sesi";

import { bacaFormKuis } from "./kuis.schema";
import {
  aturBuka,
  buatKuis,
  duplikatKuis,
  gantiToken,
  hapusKuis,
  ubahPengaturan,
  wajibKuis,
} from "./kuis.service";

const segarkan = () => revalidatePath("/guru", "layout");

export async function tambahUjian(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  const guru = await wajibGuru();
  const isi = bacaFormKuis(form);
  if (!isi.success) return { ok: false, pesan: isi.error.issues[0].message };
  const id = await buatKuis(isi.data, guru);
  segarkan();
  redirect(`/guru/ujian/${id}/soal`);
}

export async function ubahUjian(
  id: string,
  _: HasilAksi,
  form: FormData,
): Promise<HasilAksi> {
  const guru = await wajibGuru();
  const isi = bacaFormKuis(form);
  if (!isi.success) return { ok: false, pesan: isi.error.issues[0].message };
  return jawab(async () => {
    const kuis = await wajibKuis(id, guru);
    await ubahPengaturan(id, isi.data);
    const dihentikan = await hentikanYangMencapaiBatas({ ...kuis, ...isi.data });
    segarkan();
    return dihentikan > 0
      ? `Pengaturan disimpan. ${dihentikan} siswa yang sudah mencapai batasnya dihentikan.`
      : "Pengaturan disimpan.";
  });
}

export async function bukaTutupUjian(id: string, dibuka: boolean): Promise<HasilAksi> {
  const guru = await wajibGuru();
  return jawab(async () => {
    const kuis = await wajibKuis(id, guru);
    await aturBuka(id, dibuka);
    if (dibuka) await catatPemakaian(kuis);
    segarkan();
    return dibuka
      ? "Ujian dibuka. Bagikan tokennya ke siswa."
      : "Ujian ditutup buat yang belum mulai.";
  });
}

export async function gantiTokenUjian(id: string): Promise<HasilAksi> {
  const guru = await wajibGuru();
  return jawab(async () => {
    await wajibKuis(id, guru);
    await gantiToken(id);
    segarkan();
    return "Tokennya sudah baru. Yang lama tidak berlaku lagi.";
  });
}

export async function duplikatUjian(id: string): Promise<HasilAksi> {
  const guru = await wajibGuru();
  let baru = "";
  const hasil = await jawab(async () => {
    baru = await duplikatKuis(await wajibKuis(id, guru), guru);
    segarkan();
    return "";
  });
  if (!hasil.ok) return hasil;
  redirect(`/guru/ujian/${baru}`);
}

export async function hapusUjian(id: string): Promise<HasilAksi> {
  const guru = await wajibGuru();
  const hasil = await jawab(async () => {
    await hapusKuis(await wajibKuis(id, guru), guru);
    segarkan();
    return "";
  });
  if (!hasil.ok) return hasil;
  redirect("/guru/ujian");
}
