import "server-only";

import readExcelFile, { readSheet } from "read-excel-file/node";

import { PesanPengguna } from "./aksi";

// Di bawah bodySizeLimit di next.config.ts, supaya pesannya sempat muncul.
const MAKS_BYTE = 3 * 1024 * 1024;

/** Membaca satu lembar. Kalau `lembar` tidak ada, dibaca lembar pertama. */
export async function bacaExcel(
  berkas: unknown,
  lembar?: string,
): Promise<unknown[][]> {
  if (!(berkas instanceof File) || berkas.size === 0) {
    throw new PesanPengguna("Berkas Excel belum dipilih.");
  }
  if (berkas.size > MAKS_BYTE) {
    throw new PesanPengguna(
      "Berkasnya lebih dari 3 MB. Hapus gambarnya atau bagi jadi beberapa berkas.",
    );
  }
  const isi = Buffer.from(await berkas.arrayBuffer());
  try {
    if (!lembar) return await readSheet(isi);
    const semua = await readExcelFile(isi);
    return (semua.find((s) => s.sheet === lembar) ?? semua[0]).data;
  } catch {
    throw new PesanPengguna(
      "Berkasnya tidak bisa dibaca. Simpan dulu sebagai .xlsx tanpa password.",
    );
  }
}
