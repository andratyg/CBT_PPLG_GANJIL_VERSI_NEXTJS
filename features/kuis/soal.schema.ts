import { z } from "zod";

export const HURUF = ["A", "B", "C", "D"] as const;
export type Huruf = (typeof HURUF)[number];
export const MAKS_SOAL = 200;

const teks = (nama: string, maks: number) =>
  z
    .string()
    .trim()
    .min(1, `${nama} belum diisi.`)
    .max(maks, `${nama} maksimal ${maks} karakter.`);

const dasar = {
  id: z.string().regex(/^[a-z0-9]{8}$/),
  pertanyaan: teks("Pertanyaan", 5000),
  /** null berarti ikut bobot rata. */
  bobot: z
    .number("Bobot harus angka 1 sampai 100.")
    .int("Bobot harus bilangan bulat.")
    .min(1, "Bobot harus 1 sampai 100.")
    .max(100, "Bobot harus 1 sampai 100.")
    .nullable(),
};

export const soalSchema = z.discriminatedUnion("jenis", [
  z.object({
    ...dasar,
    jenis: z.literal("pg"),
    pilihan: z.object({
      A: teks("Pilihan A", 500),
      B: teks("Pilihan B", 500),
      C: teks("Pilihan C", 500),
      D: teks("Pilihan D", 500),
    }),
    kunci: z.enum(HURUF, "Kunci jawaban belum dipilih."),
  }),
  z.object({ ...dasar, jenis: z.literal("esai") }),
]);

export type Soal = z.infer<typeof soalSchema>;

export const daftarSoalSchema = z
  .array(soalSchema)
  .max(MAKS_SOAL, `Paling banyak ${MAKS_SOAL} soal.`)
  .refine(
    (daftar) => new Set(daftar.map((s) => s.id)).size === daftar.length,
    "Ada soal yang kembar.",
  );

/** Bobot cuma dipakai kalau semua soal mengisinya. Selain itu dibagi rata. */
export function bobotSoal(daftar: Pick<Soal, "bobot">[]): number[] {
  const manual = daftar.every((s) => s.bobot !== null);
  return daftar.map((s) => (manual ? (s.bobot as number) : 1));
}
