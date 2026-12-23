import { z } from "zod";

export const masukSiswaSchema = z.object({
  nis: z.string().trim().regex(/^\d{4,20}$/, "Tulis NIS-mu, angka saja."),
  kode: z.string().trim().min(1, "Kodenya belum diisi.").max(50),
});

/** Kode yang gampang ditebak teman: satu karakter diulang atau angka urut. */
const gampangDitebak = (kode: string) =>
  /^(.)\1*$/.test(kode) ||
  "01234567890".includes(kode) ||
  "09876543210".includes(kode);

export const kodeBaruSchema = (nis: string) =>
  z
    .object({
      kode: z
        .string()
        .trim()
        .min(6, "Kode baru minimal 6 karakter.")
        .max(50, "Kode baru maksimal 50 karakter.")
        .refine((kode) => kode !== nis, "Kode baru tidak boleh sama dengan NIS.")
        .refine(
          (kode) => !gampangDitebak(kode),
          "Kode itu gampang ditebak. Campur huruf dan angka.",
        ),
      ulangi: z.string().trim(),
    })
    .refine((isi) => isi.kode === isi.ulangi, "Dua kodenya belum sama.");

export type SiswaMasuk = {
  nis: string;
  nama: string;
  rombelId: string;
  versiKode: number;
  /** true selama kodenya masih NIS. */
  wajibGanti: boolean;
};
