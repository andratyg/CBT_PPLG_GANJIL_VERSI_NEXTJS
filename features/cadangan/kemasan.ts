import { Timestamp } from "firebase-admin/firestore";

const PENANDA = "$waktu";

/** JSON tidak punya tipe waktu, jadi Timestamp dibungkus dulu. */
export function kemas(nilai: unknown): unknown {
  if (nilai instanceof Timestamp) return { [PENANDA]: nilai.toDate().toISOString() };
  if (Array.isArray(nilai)) return nilai.map(kemas);
  if (nilai !== null && typeof nilai === "object") {
    return Object.fromEntries(Object.entries(nilai).map(([k, v]) => [k, kemas(v)]));
  }
  return nilai;
}

export function bongkar(nilai: unknown): unknown {
  if (Array.isArray(nilai)) return nilai.map(bongkar);
  if (nilai !== null && typeof nilai === "object") {
    const isi = nilai as Record<string, unknown>;
    if (typeof isi[PENANDA] === "string") {
      return Timestamp.fromDate(new Date(isi[PENANDA]));
    }
    return Object.fromEntries(Object.entries(isi).map(([k, v]) => [k, bongkar(v)]));
  }
  return nilai;
}
