import type { Hasil } from "@/features/kuis/nilai";

import type { Sesi } from "./pengerjaan.schema";

export type RingkasanSiswa = Pick<Sesi, "nis" | "nama" | "rombelId"> & {
  percobaan: number;
  /** null kalau belum pernah mengumpulkan. */
  terbaik: Hasil | null;
};

const urutkan = new Intl.Collator("id").compare;

/** Satu baris per siswa. Kuis latihan memakai nilai terbaiknya. */
export function ringkasPerSiswa(
  sesi: Pick<Sesi, "nis" | "nama" | "rombelId" | "hasil">[],
): RingkasanSiswa[] {
  const perNis = new Map<string, RingkasanSiswa>();
  for (const { nis, nama, rombelId, hasil } of sesi) {
    const ada = perNis.get(nis) ?? { nis, nama, rombelId, percobaan: 0, terbaik: null };
    ada.percobaan += 1;
    if (hasil && (!ada.terbaik || hasil.nilai > ada.terbaik.nilai)) ada.terbaik = hasil;
    perNis.set(nis, ada);
  }
  return [...perNis.values()].sort((a, b) => urutkan(a.nama, b.nama));
}
