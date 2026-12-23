import { z } from "zod";

import type { Hasil, Jawaban } from "@/features/kuis/nilai";
import { MAKS_SOAL } from "@/features/kuis/soal.schema";

/** Jeda kirim jawaban. Mengecilkan ini langsung memakan jatah tulis harian. */
export const JEDA_SIMPAN_DETIK = 60;
export const MAKS_ESAI = 5000;

export const kirimanSchema = z.object({
  /** Naik setiap jawaban berubah, supaya kiriman lama tidak menimpa yang baru. */
  urut: z.number().int().min(0),
  jawaban: z
    .record(z.string().regex(/^[a-z0-9]{8}$/), z.string().max(MAKS_ESAI))
    .refine((isi) => Object.keys(isi).length <= MAKS_SOAL),
});

export type Kiriman = z.infer<typeof kirimanSchema>;

export type JawabanSimpan = {
  selesai: boolean;
  sisaDetik: number;
};

export type Sesi = {
  id: string;
  nis: string;
  nama: string;
  rombelId: string;
  percobaan: number;
  status: "mengerjakan" | "selesai";
  mulaiPada: Date;
  batasPada: Date;
  dikumpulkanPada: Date | null;
  jawaban: Jawaban;
  urut: number;
  hasil: Hasil | null;
};
