import { z } from "zod";

const rapikan = (teks: string) => teks.trim().replace(/\s+/g, " ");

export const nisSchema = z
  .string()
  .trim()
  .regex(/^\d{4,20}$/, "NIS harus angka, 4 sampai 20 digit.");

export const namaSiswaSchema = z
  .string()
  .transform(rapikan)
  .pipe(
    z
      .string()
      .min(1, "Nama siswa belum diisi.")
      .max(100, "Nama siswa maksimal 100 karakter."),
  );

export const rayonSchema = z
  .string()
  .transform(rapikan)
  .pipe(z.string().max(50, "Rayon maksimal 50 karakter."));

export const siswaSchema = z.object({
  nis: nisSchema,
  nama: namaSiswaSchema,
  rombelId: z.string().min(1, "Kelas belum dipilih."),
  rayon: rayonSchema,
});

export type DataSiswa = z.infer<typeof siswaSchema>;

export type Siswa = DataSiswa & {
  /** false berarti kodenya masih NIS. */
  sudahGantiKode: boolean;
};
