"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { Kuis } from "@/features/kuis/kuis.schema";
import { wajibKuis } from "@/features/kuis/kuis.service";
import type { Pelaku } from "@/features/catatan/catatan.service";
import { jawab, type HasilAksi } from "@/lib/aksi";
import { adminAuth } from "@/lib/firebase-admin";
import { wajibGuru } from "@/lib/sesi";

import {
  bukaLagi,
  izinkanPindah,
  paksaKumpul,
  simpanNilaiEsai,
} from "./pengawasan.service";

async function kerjakan(
  kuisId: string,
  kerja: (kuis: Kuis, guru: Pelaku) => Promise<string>,
): Promise<HasilAksi> {
  const guru = await wajibGuru();
  return jawab(async () => {
    const pesan = await kerja(await wajibKuis(kuisId, guru), guru);
    revalidatePath(`/guru/ujian/${kuisId}/hasil`, "layout");
    return pesan;
  });
}

/**
 * Tiket sekali pakai supaya browser guru bisa membaca pantauan langsung dari
 * Firestore. Yang boleh dibaca tetap dibatasi firestore.rules.
 */
export async function siapkanPantauan(
  kuisId: string,
): Promise<{ tiket: string; kini: number }> {
  const guru = await wajibGuru();
  await wajibKuis(kuisId, guru);
  return { tiket: await adminAuth().createCustomToken(guru.uid), kini: Date.now() };
}

export async function paksaKumpulSiswa(kuisId: string, sesiId: string) {
  return kerjakan(kuisId, async (kuis, guru) => {
    const nama = await paksaKumpul(kuis, sesiId, guru);
    return `Ujian ${nama} dihentikan. Jawaban terakhirnya masuk paling lama semenit lagi.`;
  });
}

export async function izinkanPindahPerangkat(kuisId: string, sesiId: string) {
  return kerjakan(kuisId, async (kuis, guru) => {
    const nama = await izinkanPindah(kuis, sesiId, guru);
    return `${nama} bisa lanjut dari perangkat lain, pakai token yang sama.`;
  });
}

export async function bukaLagiUjian(kuisId: string, sesiId: string) {
  return kerjakan(kuisId, async (kuis, guru) => {
    const nama = await bukaLagi(kuis, sesiId, guru);
    return `Ujian ${nama} dibuka lagi. Suruh masuk pakai token yang sama.`;
  });
}

const nilaiSchema = z
  .record(
    z.string().regex(/^[a-z0-9]{8}$/),
    z.string().trim().regex(/^(\d{1,2}|100)?$/, "Nilai esai harus 0 sampai 100."),
  )
  .transform((isi) =>
    Object.fromEntries(
      Object.entries(isi)
        .filter(([, nilai]) => nilai !== "")
        .map(([id, nilai]) => [id, Number(nilai)]),
    ),
  );

export async function nilaiEsaiSiswa(
  kuisId: string,
  sesiId: string,
  _: HasilAksi,
  form: FormData,
): Promise<HasilAksi> {
  // Kolom milik Next.js diawali "$", jadi dipilih yang memang id soal.
  const isian = [...form].filter(([nama]) => nama.startsWith("esai-"));
  const nilai = nilaiSchema.safeParse(
    Object.fromEntries(isian.map(([nama, isi]) => [nama.slice(5), isi])),
  );
  if (!nilai.success) return { ok: false, pesan: nilai.error.issues[0].message };
  return kerjakan(kuisId, async (kuis, guru) => {
    const nama = await simpanNilaiEsai(kuis, sesiId, nilai.data, guru);
    return `Nilai esai ${nama} disimpan.`;
  });
}
