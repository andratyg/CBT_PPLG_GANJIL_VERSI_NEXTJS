"use client";

import { signInWithCustomToken, signOut } from "firebase/auth";
import {
  collection,
  onSnapshot,
  type DocumentData,
  type Timestamp,
} from "firebase/firestore";

import { clientAuth } from "@/lib/firebase-client";
import { clientFirestore } from "@/lib/firestore-client";

import type { SesiPantau } from "./pantauan";

const ms = (waktu: Timestamp) => waktu.toMillis();

const jadiSesiPantau = (id: string, isi: DocumentData): SesiPantau => ({
  id,
  nis: isi.nis,
  nama: isi.nama,
  percobaan: isi.percobaan,
  selesai: isi.status === "selesai",
  batasPada: ms(isi.batasPada),
  tandaTerakhir: ms(isi.tandaTerakhir),
  terjawab: Object.values<string>(isi.jawaban).filter((j) => j.trim()).length,
  pelanggaran: (isi.pelanggaran ?? []).map(
    ({ jenis, pada }: { jenis: string; pada: Timestamp }) => ({ jenis, pada: ms(pada) }),
  ),
  dihentikan: isi.dihentikan?.oleh ?? null,
});

/**
 * Mendengarkan semua sesi di satu ujian. Firestore cuma mengirim yang berubah,
 * jadi satu perubahan dihitung satu bacaan. `terputus` berarti internet guru
 * yang putus, dan isinya yang terakhir diketahui. Mengembalikan fungsi berhenti.
 */
export async function dengarSesi(
  kuisId: string,
  tiket: string,
  berubah: (semua: SesiPantau[], terputus: boolean) => void,
  gagal: () => void,
): Promise<() => void> {
  await signInWithCustomToken(clientAuth(), tiket);
  const lepas = onSnapshot(
    collection(clientFirestore(), "kuis", kuisId, "sesi"),
    { includeMetadataChanges: true },
    ({ docs, metadata }) =>
      berubah(
        docs.map((d) => jadiSesiPantau(d.id, d.data())),
        metadata.fromCache,
      ),
    gagal,
  );
  return () => {
    lepas();
    void signOut(clientAuth());
  };
}
