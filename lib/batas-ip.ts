import "server-only";

import { headers } from "next/headers";

const JENDELA_MS = 10 * 60 * 1000;
// Satu sekolah biasanya memakai satu IP, jadi harus cukup buat beberapa kelas
// yang salah ketik. Yang berhasil tidak ikut dihitung.
const MAKS = 300;
const catatan = new Map<string, { sampai: number; jumlah: number }>();

const ipPengunjung = async () =>
  (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "lokal";

/**
 * Rem kasar di memori server supaya orang iseng tidak gampang menghabiskan
 * jatah baca harian Firestore. Pengaman kode siswa yang sebenarnya ada di
 * dokumen siswa, bukan di sini.
 *
 * Dihitung sebelum diperiksa, supaya kiriman yang berbarengan ikut tertahan.
 * Kalau ternyata benar, panggil batalkanHitungan().
 */
export async function lolosBatasIp(): Promise<boolean> {
  const ip = await ipPengunjung();
  const kini = Date.now();
  const lama = catatan.get(ip);
  if (lama && lama.sampai > kini) {
    lama.jumlah += 1;
    return lama.jumlah <= MAKS;
  }
  if (catatan.size > 5000) catatan.clear();
  catatan.set(ip, { sampai: kini + JENDELA_MS, jumlah: 1 });
  return true;
}

export async function batalkanHitungan() {
  const lama = catatan.get(await ipPengunjung());
  if (lama && lama.jumlah > 0) lama.jumlah -= 1;
}
