import type { JenisPelanggaran } from "./pengerjaan.schema";

/** Bagian dokumen sesi yang dipakai halaman pantau. Waktunya dalam milidetik. */
export type SesiPantau = {
  id: string;
  nis: string;
  nama: string;
  percobaan: number;
  selesai: boolean;
  batasPada: number;
  tandaTerakhir: number;
  terjawab: number;
  pelanggaran: { jenis: JenisPelanggaran; pada: number }[];
  dihentikan: "guru" | "pelanggaran" | null;
};

export type StatusPantau =
  | "belum-mulai"
  | "mengerjakan"
  | "terputus"
  | "waktu-habis"
  | "dihentikan"
  | "selesai";

export const STATUS_PANTAU: Record<StatusPantau, string> = {
  "belum-mulai": "Belum mulai",
  mengerjakan: "Mengerjakan",
  terputus: "Terputus",
  "waktu-habis": "Waktu habis",
  dihentikan: "Menunggu jawaban terakhir",
  selesai: "Sudah mengumpulkan",
};

/** Browser siswa berkabar tiap 60 detik, jadi ini dua kali terlewat. */
const PUTUS_MS = 150 * 1000;

export function statusPantau(
  sesi: SesiPantau | undefined,
  kini: number,
): StatusPantau {
  if (!sesi) return "belum-mulai";
  if (sesi.selesai) return "selesai";
  if (sesi.dihentikan) return "dihentikan";
  if (sesi.batasPada <= kini) return "waktu-habis";
  return kini - sesi.tandaTerakhir > PUTUS_MS ? "terputus" : "mengerjakan";
}

/** Percobaan terakhir tiap siswa. */
export function terbaruPerSiswa(semua: SesiPantau[]): Map<string, SesiPantau> {
  const hasil = new Map<string, SesiPantau>();
  for (const sesi of semua) {
    const ada = hasil.get(sesi.nis);
    if (!ada || sesi.percobaan > ada.percobaan) hasil.set(sesi.nis, sesi);
  }
  return hasil;
}
