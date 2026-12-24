"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { jawab, type HasilAksi } from "@/lib/aksi";
import { wajibGuru } from "@/lib/sesi";
import { waktuWib } from "@/lib/waktu";

import {
  LAMA_AKTIVASI,
  lamaAktivasiSchema,
  namaRombelSchema,
} from "./rombel.schema";
import {
  aturAktivasi,
  buatRombel,
  gantiNamaRombel,
  hapusRombel,
} from "./rombel.service";

const segarkan = () => revalidatePath("/guru", "layout");

export async function tambahKelas(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  await wajibGuru();
  const nama = namaRombelSchema.safeParse(form.get("nama"));
  if (!nama.success) return { ok: false, pesan: nama.error.issues[0].message };

  return jawab(async () => {
    await buatRombel(nama.data);
    segarkan();
    return `Kelas ${nama.data} ditambahkan.`;
  });
}

export async function ubahNamaKelas(
  id: string,
  _: HasilAksi,
  form: FormData,
): Promise<HasilAksi> {
  await wajibGuru();
  const nama = namaRombelSchema.safeParse(form.get("nama"));
  if (!nama.success) return { ok: false, pesan: nama.error.issues[0].message };

  return jawab(async () => {
    await gantiNamaRombel(id, nama.data);
    segarkan();
    return "Nama kelas diganti.";
  });
}

export async function hapusKelas(id: string): Promise<HasilAksi> {
  const guru = await wajibGuru();
  const hasil = await jawab(async () => {
    await hapusRombel(id, guru);
    segarkan();
    return "";
  });
  if (!hasil.ok) return hasil;
  redirect("/guru/kelas");
}

export async function aturAktivasiKelas(
  id: string,
  _: HasilAksi,
  form: FormData,
): Promise<HasilAksi> {
  const guru = await wajibGuru();
  const lama = lamaAktivasiSchema.safeParse(form.get("lama"));
  if (!lama.success) return { ok: false, pesan: "Pilih dulu berapa lama dibuka." };

  return jawab(async () => {
    const ms = lama.data === "tutup" ? null : LAMA_AKTIVASI[lama.data].ms;
    const sampai = await aturAktivasi(id, ms, guru);
    segarkan();
    return sampai
      ? `Aktivasi dibuka sampai ${waktuWib(sampai)}.`
      : "Aktivasi ditutup.";
  });
}
