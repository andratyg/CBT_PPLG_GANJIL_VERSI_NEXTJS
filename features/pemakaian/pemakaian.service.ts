import "server-only";

import type { Kuis } from "@/features/kuis/kuis.schema";
import { jumlahSiswa } from "@/features/rombel/rombel.service";
import { db } from "@/lib/firebase-admin";

import { hariJatah, perkiraanTulisan } from "./jatah";

const dokumenHari = (kuis: Kuis) => {
  const kini = new Date();
  const hari = kuis.mulaiPada && kuis.mulaiPada > kini ? kuis.mulaiPada : kini;
  return db().collection("pemakaian").doc(hariJatah(hari));
};

async function kebutuhan(kuis: Kuis): Promise<number> {
  const siswa = await Promise.all(kuis.rombelIds.map(jumlahSiswa));
  return perkiraanTulisan(
    siswa.reduce((a, b) => a + b, 0),
    kuis.durasiMenit,
  );
}

/** Dipanggil waktu ujian dibuka, bukan tiap siswa mulai, supaya tidak boros. */
export async function catatPemakaian(kuis: Kuis) {
  await dokumenHari(kuis).set(
    { ujian: { [kuis.id]: await kebutuhan(kuis) } },
    { merge: true },
  );
}

/** Perkiraan tulisan di hari ujian ini, termasuk ujian lain yang dibuka. */
export async function perkiraanHariItu(kuis: Kuis): Promise<number> {
  const [dokumen, ini] = await Promise.all([dokumenHari(kuis).get(), kebutuhan(kuis)]);
  const ujian: Record<string, number> = dokumen.get("ujian") ?? {};
  return Object.values({ ...ujian, [kuis.id]: ini }).reduce((a, b) => a + b, 0);
}
