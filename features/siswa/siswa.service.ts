import "server-only";

import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";

import { catat, type Pelaku } from "@/features/catatan/catatan.service";
import { PesanPengguna } from "@/lib/aksi";
import { db } from "@/lib/firebase-admin";

import type { DataSiswa, Siswa } from "./siswa.schema";

export const koleksiSiswa = () => db().collection("siswa");
const urutkan = new Intl.Collator("id").compare;

const jadiSiswa = (dokumen: DocumentSnapshot): Siswa => ({
  nis: dokumen.id,
  nama: dokumen.get("nama"),
  rombelId: dokumen.get("rombelId"),
  rayon: dokumen.get("rayon"),
  sudahGantiKode: Boolean(dokumen.get("kodeHash")),
});

/** Isi awal dokumen siswa. kodeHash kosong berarti kodenya masih NIS. */
export const siswaBaru = ({ nama, rombelId, rayon }: DataSiswa) => ({
  nama,
  rombelId,
  rayon,
  kodeHash: null,
  versiKode: 0,
  percobaan: null,
  dibuatPada: FieldValue.serverTimestamp(),
});

export async function daftarSiswa(rombelId: string): Promise<Siswa[]> {
  const { docs } = await koleksiSiswa().where("rombelId", "==", rombelId).get();
  return docs.map(jadiSiswa).sort((a, b) => urutkan(a.nama, b.nama));
}

export async function ambilSiswa(nis: string): Promise<Siswa | null> {
  const dokumen = await koleksiSiswa().doc(nis).get();
  return dokumen.exists ? jadiSiswa(dokumen) : null;
}

export async function tambahSiswa(data: DataSiswa) {
  await db().runTransaction(async (tx) => {
    const [lama, rombel] = await Promise.all([
      tx.get(koleksiSiswa().doc(data.nis)),
      tx.get(db().collection("rombel").doc(data.rombelId)),
    ]);
    if (lama.exists) {
      throw new PesanPengguna(`NIS ${data.nis} sudah dipakai ${lama.get("nama")}.`);
    }
    if (!rombel.exists) throw new PesanPengguna("Kelas ini sudah dihapus.");
    tx.create(lama.ref, siswaBaru(data));
  });
}

export async function ubahSiswa({ nis, nama, rombelId, rayon }: DataSiswa) {
  await db().runTransaction(async (tx) => {
    const [siswa, rombel] = await Promise.all([
      tx.get(koleksiSiswa().doc(nis)),
      tx.get(db().collection("rombel").doc(rombelId)),
    ]);
    if (!siswa.exists) throw new PesanPengguna("Siswa ini sudah dihapus.");
    if (!rombel.exists) throw new PesanPengguna("Kelas itu sudah dihapus.");
    tx.update(siswa.ref, { nama, rombelId, rayon });
  });
}

/** Kode kembali jadi NIS, dan siswa yang sedang masuk langsung keluar. */
export async function resetKode(nis: string, pelaku: Pelaku): Promise<string> {
  return db().runTransaction(async (tx) => {
    const siswa = await tx.get(koleksiSiswa().doc(nis));
    if (!siswa.exists) throw new PesanPengguna("Siswa ini sudah dihapus.");
    tx.update(siswa.ref, {
      kodeHash: null,
      versiKode: FieldValue.increment(1),
      percobaan: null,
    });
    catat(tx, pelaku, "reset-kode", nis);
    return siswa.get("nama") as string;
  });
}

export async function hapusSiswa(nis: string, pelaku: Pelaku) {
  await db().runTransaction(async (tx) => {
    const siswa = await tx.get(koleksiSiswa().doc(nis));
    if (!siswa.exists) return;
    tx.delete(siswa.ref);
    catat(tx, pelaku, "hapus-siswa", nis);
  });
}
