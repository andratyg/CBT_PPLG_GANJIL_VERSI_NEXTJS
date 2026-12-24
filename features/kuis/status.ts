import type { StatusAkses } from "./kuis.schema";

export const STATUS_UJIAN: Record<StatusAkses, string> = {
  tutup: "Ditutup",
  "belum-mulai": "Dibuka, belum masuk jadwal",
  berjalan: "Sedang dibuka",
  selesai: "Jadwalnya sudah lewat",
};
