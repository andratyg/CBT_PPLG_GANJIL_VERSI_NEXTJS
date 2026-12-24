import "server-only";

import writeExcelFile from "write-excel-file/node";

import { KOLOM_REKAP, type BarisRekap } from "./rekap-nilai";

const LEBAR = [5, 14, 32, 14, 14, 12, 8, 20, 13, 17, 17];

/** Excel tidak mengenal zona waktu, jadi jamnya digeser dulu ke WIB. */
const waktu = (pada: Date | null) =>
  pada && {
    value: new Date(pada.getTime() + 7 * 60 * 60 * 1000),
    type: Date,
    format: "dd/mm/yyyy hh:mm",
  };

// String ditulis sebagai teks biasa, jadi nol di depan NIS tidak hilang dan
// nama yang diawali "=" tidak dijalankan Excel sebagai rumus.
const teks = (value: string) => (value ? { value, type: String } : null);
const angka = (value: number | null) =>
  value === null ? null : { value, type: Number };

export async function tulisExcelNilai(baris: BarisRekap[]): Promise<Buffer> {
  return writeExcelFile(
    [
      KOLOM_REKAP.map((value) => ({ value, fontWeight: "bold" as const })),
      ...baris.map((b, i) => [
        angka(i + 1),
        teks(b.nis),
        teks(b.nama),
        teks(b.rombel),
        teks(b.rayon),
        teks(b.benar),
        angka(b.nilai),
        teks(b.status),
        angka(b.pelanggaran),
        waktu(b.mulai),
        waktu(b.dikumpulkan),
      ]),
    ],
    {
      sheet: "Nilai",
      columns: LEBAR.map((width) => ({ width })),
      stickyRowsCount: 1,
    },
  ).toBuffer();
}
