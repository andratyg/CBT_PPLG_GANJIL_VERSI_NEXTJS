import "server-only";

import {
  FieldValue,
  type Transaction,
  type WriteBatch,
} from "firebase-admin/firestore";

import type { Pengguna } from "@/features/auth/auth.schema";
import { db } from "@/lib/firebase-admin";

export type Pelaku = Pick<Pengguna, "uid" | "nama">;

type Aksi =
  | "buka-aktivasi"
  | "tutup-aktivasi"
  | "hapus-kelas"
  | "hapus-siswa"
  | "reset-kode"
  | "impor-siswa"
  | "hapus-ujian"
  | "nilai-ulang"
  | "nilai-esai"
  | "paksa-kumpul"
  | "izinkan-pindah"
  | "buka-lagi"
  | "unduh-cadangan";

/** Ditulis bersama perubahannya, jadi tidak ada perubahan tanpa catatan. */
export function catat(
  tulis: Transaction | WriteBatch,
  pelaku: Pelaku,
  aksi: Aksi,
  sasaran: string,
) {
  // Transaction dan WriteBatch punya create() yang sama, tapi tipenya terpisah.
  (tulis as WriteBatch).create(db().collection("catatanGuru").doc(), {
    uid: pelaku.uid,
    nama: pelaku.nama,
    aksi,
    sasaran,
    waktu: FieldValue.serverTimestamp(),
  });
}
