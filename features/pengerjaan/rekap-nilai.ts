import type { Kuis } from "@/features/kuis/kuis.schema";
import type { Siswa } from "@/features/siswa/siswa.schema";

import type { RingkasanSiswa } from "./ringkasan";

export const KOLOM_REKAP = [
  "NO",
  "NIS",
  "NAMA",
  "ROMBEL",
  "RAYON",
  "PG BENAR",
  "NILAI",
  "STATUS",
  "PELANGGARAN",
  "MULAI",
  "DIKUMPULKAN",
] as const;

export type BarisRekap = {
  nis: string;
  nama: string;
  rombel: string;
  rayon: string;
  benar: string;
  nilai: number | null;
  status: string;
  pelanggaran: number | null;
  mulai: Date | null;
  dikumpulkan: Date | null;
};

const urutkan = new Intl.Collator("id", { numeric: true }).compare;

export function statusNilai(
  { sesi: { hasil } }: RingkasanSiswa,
  kkm: number,
): string {
  if (!hasil) return "Sedang mengerjakan";
  if (hasil.menungguEsai) return "Esai belum dinilai";
  return hasil.nilai >= kkm ? "Tuntas" : "Remedial";
}

/** Semua siswa di kelasnya, termasuk yang tidak ikut, urut kelas lalu nama. */
export function barisRekap(
  kuis: Pick<Kuis, "kkm">,
  ringkasan: RingkasanSiswa[],
  siswa: Pick<Siswa, "nis" | "nama" | "rombelId" | "rayon">[],
  namaKelas: Map<string, string>,
): BarisRekap[] {
  const perNis = new Map(ringkasan.map((r) => [r.sesi.nis, r]));
  const terdaftar = new Map(siswa.map((s) => [s.nis, s]));
  // Siswa yang pindah kelas atau dihapus setelah ujian tetap masuk rekap.
  const semuaNis = new Set([...terdaftar.keys(), ...perNis.keys()]);

  return [...semuaNis]
    .map((nis): BarisRekap => {
      const ikut = perNis.get(nis);
      const data = terdaftar.get(nis);
      const hasil = ikut?.sesi.hasil;
      return {
        nis,
        nama: data?.nama ?? ikut!.sesi.nama,
        rombel: namaKelas.get(data?.rombelId ?? ikut!.sesi.rombelId) ?? "",
        rayon: data?.rayon ?? "",
        benar: hasil ? `${hasil.benar} dari ${hasil.jumlahPg}` : "",
        nilai: hasil?.nilai ?? null,
        status: ikut ? statusNilai(ikut, kuis.kkm) : "Belum mengerjakan",
        pelanggaran: ikut?.sesi.pelanggaran.length ?? null,
        mulai: ikut?.sesi.mulaiPada ?? null,
        dikumpulkan: ikut?.sesi.dikumpulkanPada ?? null,
      };
    })
    .sort((a, b) => urutkan(a.rombel, b.rombel) || urutkan(a.nama, b.nama));
}
