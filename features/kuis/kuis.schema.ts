import { z } from "zod";

export const TIPE = { ujian: "Ujian", kuis: "Kuis latihan" } as const;

/** Isian datetime-local dibaca sebagai WIB, di mana pun servernya. */
const waktuWibSchema = z
  .string()
  .regex(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})?$/, "Tanggalnya belum benar.")
  .transform((teks) => (teks ? new Date(`${teks}:00+07:00`) : null))
  .refine((waktu) => !waktu || !Number.isNaN(waktu.getTime()), "Tanggalnya belum benar.");

const angka = (pesan: string, min: number, maks: number) =>
  z.coerce.number(pesan).int(pesan).min(min, pesan).max(maks, pesan);

export const pengaturanKuisSchema = z
  .object({
    judul: z
      .string()
      .trim()
      .min(1, "Judul belum diisi.")
      .max(200, "Judul maksimal 200 karakter."),
    tipe: z.enum(["ujian", "kuis"], "Pilih ujian atau kuis latihan."),
    rombelIds: z
      .array(z.string().min(1))
      .min(1, "Pilih minimal satu kelas.")
      .max(50, "Paling banyak 50 kelas."),
    durasiMenit: angka("Durasi harus 1 sampai 300 menit.", 1, 300),
    kkm: angka("KKM harus 0 sampai 100.", 0, 100),
    mulaiPada: waktuWibSchema,
    selesaiPada: waktuWibSchema,
    acakSoal: z.boolean(),
    tampilkanNilai: z.boolean(),
    /** Wajib layar penuh, dan pelanggarannya dicatat. */
    antiContek: z.boolean(),
    /** Terkumpul otomatis setelah sekian pelanggaran. 0 berarti cuma dicatat. */
    maksPelanggaran: angka("Batas pelanggaran harus 0 sampai 20.", 0, 20),
  })
  .refine(
    ({ mulaiPada, selesaiPada }) =>
      !mulaiPada || !selesaiPada || selesaiPada > mulaiPada,
    "Waktu selesai harus sesudah waktu mulai.",
  );

export type PengaturanKuis = z.infer<typeof pengaturanKuisSchema>;

export const bacaFormKuis = (form: FormData) =>
  pengaturanKuisSchema.safeParse({
    ...Object.fromEntries(form),
    rombelIds: form.getAll("rombelIds"),
    acakSoal: form.has("acakSoal"),
    tampilkanNilai: form.has("tampilkanNilai"),
    antiContek: form.has("antiContek"),
  });

export type Kuis = PengaturanKuis & {
  id: string;
  guruId: string;
  token: string;
  dibuka: boolean;
  jumlahSoal: number;
};

export type StatusAkses = "tutup" | "belum-mulai" | "berjalan" | "selesai";

export function statusAkses(
  kuis: Pick<Kuis, "dibuka" | "mulaiPada" | "selesaiPada">,
  kini = Date.now(),
): StatusAkses {
  if (!kuis.dibuka) return "tutup";
  if (kuis.selesaiPada && kini >= kuis.selesaiPada.getTime()) return "selesai";
  if (kuis.mulaiPada && kini < kuis.mulaiPada.getTime()) return "belum-mulai";
  return "berjalan";
}

// Tanpa huruf dan angka yang mirip (0 O 1 I L), karena dibacakan di kelas.
export const HURUF_TOKEN = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const PANJANG_TOKEN = 6;

export const tokenSchema = z
  .string()
  .transform((teks) => teks.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .pipe(
    z
      .string()
      .length(PANJANG_TOKEN, `Token terdiri dari ${PANJANG_TOKEN} huruf dan angka.`),
  );
