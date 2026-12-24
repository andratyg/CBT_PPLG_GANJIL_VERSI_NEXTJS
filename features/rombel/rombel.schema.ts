import { z } from "zod";

export const namaRombelSchema = z
  .string()
  .transform((nama) => nama.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(1, "Nama kelas belum diisi.")
      .max(50, "Nama kelas maksimal 50 karakter."),
  );

/** "xi pplg 1" dan "XI  PPLG 1" dianggap kelas yang sama. */
export const kunciRombel = (nama: string) => nama.toLowerCase();

export const LAMA_AKTIVASI = {
  "1-jam": { label: "1 jam", ms: 60 * 60 * 1000 },
  "7-hari": { label: "7 hari", ms: 7 * 24 * 60 * 60 * 1000 },
} as const;

export const lamaAktivasiSchema = z.enum(["1-jam", "7-hari", "tutup"]);

export type Rombel = {
  id: string;
  nama: string;
  /** null kalau aktivasinya sedang tutup. */
  aktivasiSampai: Date | null;
};
