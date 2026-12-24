import { z } from "zod";

export const masukSiswaSchema = z.object({
  nis: z.string().trim().regex(/^\d{4,20}$/, "Tulis NIS-mu, angka saja."),
  kode: z.string().trim().min(1, "Kodenya belum diisi.").max(50),
});

const TANGGAL = "(0[1-9]|[12]\\d|3[01])";
const BULAN = "(0[1-9]|1[0-2])";
const TAHUN = "((19|20)?\\d\\d)";
/** Ditulis angka semua: 17082009, 170809, atau dibalik. */
const MIRIP_TANGGAL = new RegExp(
  `^(${TANGGAL}${BULAN}${TAHUN}|${TAHUN}${BULAN}${TANGGAL})$`,
);

/**
 * Kode yang gampang ditebak teman sekelas: satu karakter diulang, angka urut,
 * tanggal lahir, atau NIS yang ditambah sedikit.
 */
const gampangDitebak = (kode: string, nis: string) =>
  /^(.)\1*$/.test(kode) ||
  "01234567890".includes(kode) ||
  "09876543210".includes(kode) ||
  MIRIP_TANGGAL.test(kode) ||
  kode.includes(nis);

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
          (kode) => !gampangDitebak(kode, nis),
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
