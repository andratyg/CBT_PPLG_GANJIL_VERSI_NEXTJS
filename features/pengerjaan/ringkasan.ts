import type { Sesi } from "./pengerjaan.schema";

type Ringkas = Pick<Sesi, "nis" | "nama" | "percobaan" | "hasil">;

export type RingkasanSiswa<T extends Ringkas = Sesi> = {
  jumlahPercobaan: number;
  /** Yang nilainya terbaik, atau yang terakhir kalau belum ada nilainya. */
  sesi: T;
};

const urutkan = new Intl.Collator("id").compare;

function lebihBaik(baru: Ringkas, lama: Ringkas): boolean {
  if (baru.hasil && lama.hasil) return baru.hasil.nilai > lama.hasil.nilai;
  if (baru.hasil || lama.hasil) return baru.hasil !== null;
  return baru.percobaan > lama.percobaan;
}

/** Satu baris per siswa, urut nama. Kuis latihan memakai nilai terbaiknya. */
export function ringkasPerSiswa<T extends Ringkas>(semua: T[]): RingkasanSiswa<T>[] {
  const perNis = new Map<string, RingkasanSiswa<T>>();
  for (const sesi of semua) {
    const ada = perNis.get(sesi.nis);
    perNis.set(sesi.nis, {
      jumlahPercobaan: (ada?.jumlahPercobaan ?? 0) + 1,
      sesi: ada && !lebihBaik(sesi, ada.sesi) ? ada.sesi : sesi,
    });
  }
  return [...perNis.values()].sort((a, b) => urutkan(a.sesi.nama, b.sesi.nama));
}
