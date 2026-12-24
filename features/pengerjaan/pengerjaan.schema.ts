import { z } from "zod";

import type { Hasil, Jawaban, NilaiEsai } from "@/features/kuis/nilai";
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

export const PELANGGARAN = {
  "pindah-tab": "Pindah tab atau aplikasi",
  "keluar-jendela": "Keluar dari jendela ujian",
  "keluar-halaman": "Keluar atau memuat ulang halaman ujian",
  "keluar-layar-penuh": "Keluar dari layar penuh",
  "salin-tempel": "Mencoba menyalin atau menempel",
  cetak: "Mencoba mencetak soal",
  "tangkap-layar": "Menekan tombol tangkap layar",
} as const;

export type JenisPelanggaran = keyof typeof PELANGGARAN;

/** Laporan pelanggaran sekaligus membawa jawaban terakhir. */
export const laporanSchema = kirimanSchema.extend({
  /**
   * Jumlah pelanggaran yang diketahui browser sudah tercatat, supaya laporan
   * yang terkirim dua kali tidak dihitung dua kali.
   */
  dasar: z.number().int().min(0),
  jenis: z
    .array(z.enum(Object.keys(PELANGGARAN) as [JenisPelanggaran]))
    .min(1)
    .max(20),
});

export type Laporan = Pick<z.infer<typeof laporanSchema>, "jenis" | "dasar">;

export type JawabanSimpan = {
  selesai: boolean;
  sisaDetik: number;
  /** Jumlah pelanggaran yang sudah tercatat di server. */
  pelanggaran: number;
};

export type Dihentikan = {
  oleh: "guru" | "pelanggaran";
  pada: Date;
  /** Waktu yang masih tersisa, buat dikembalikan kalau guru membuka lagi. */
  sisaMs: number;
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
  nilaiEsai: NilaiEsai;
  pelanggaran: { jenis: JenisPelanggaran; pada: Date }[];
  /** Bertambah tiap guru menekan Buka lagi, supaya hitungan lama tidak ikut. */
  babak: number;
  dihentikan: Dihentikan | null;
};
