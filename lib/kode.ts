import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const turunkan = promisify<string, Buffer, number, Buffer>(scrypt);
const PANJANG = 32;

/** Hasilnya "garam.hash", keduanya base64url. Parameter scrypt bawaan Node. */
export async function hashKode(kode: string): Promise<string> {
  const garam = randomBytes(16);
  const hash = await turunkan(kode, garam, PANJANG);
  return `${garam.toString("base64url")}.${hash.toString("base64url")}`;
}

export async function cocokKode(kode: string, tersimpan: string) {
  const [garam, hash] = tersimpan
    .split(".")
    .map((bagian) => Buffer.from(bagian, "base64url"));
  if (hash?.length !== PANJANG) return false;
  return timingSafeEqual(await turunkan(kode, garam, PANJANG), hash);
}
