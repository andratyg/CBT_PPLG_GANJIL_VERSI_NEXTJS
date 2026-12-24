import "server-only";

import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

import { bacaKonfigAdmin } from "./firebase-config";

let kunci: Buffer | undefined;

/**
 * Kunci penanda cookie siswa diturunkan dari private key Firebase, supaya
 * tidak ada satu rahasia lagi yang harus diisi. Kalau private key diganti,
 * semua siswa cukup masuk ulang.
 */
function kunciTanda(): Buffer {
  if (kunci) return kunci;
  const konfig = bacaKonfigAdmin(process.env);
  const bahan = konfig.mode === "asli" ? konfig.privateKey : "emulator";
  kunci = Buffer.from(hkdfSync("sha256", bahan, "", "aksara:sesi-siswa", 32));
  return kunci;
}

const tanda = (isi: string) =>
  createHmac("sha256", kunciTanda()).update(isi).digest();

export function buatToken(data: object): string {
  const isi = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${isi}.${tanda(isi).toString("base64url")}`;
}

/** Mengembalikan null kalau isinya diubah atau bukan buatan server ini. */
export function bacaToken(token: string): unknown {
  const [isi, ttd, ...lebih] = token.split(".");
  if (!isi || !ttd || lebih.length > 0) return null;
  const diterima = Buffer.from(ttd, "base64url");
  const seharusnya = tanda(isi);
  if (diterima.length !== seharusnya.length) return null;
  if (!timingSafeEqual(diterima, seharusnya)) return null;
  return JSON.parse(Buffer.from(isi, "base64url").toString());
}
