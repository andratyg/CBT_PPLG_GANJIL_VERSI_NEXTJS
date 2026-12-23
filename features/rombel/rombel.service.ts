import "server-only";

import {
  FieldValue,
  Timestamp,
  type DocumentSnapshot,
  type Transaction,
} from "firebase-admin/firestore";

import { catat, type Pelaku } from "@/features/catatan/catatan.service";
import { PesanPengguna } from "@/lib/aksi";
import { db } from "@/lib/firebase-admin";

import { kunciRombel, type Rombel } from "./rombel.schema";

const koleksi = () => db().collection("rombel");
const urutkan = new Intl.Collator("id", { numeric: true }).compare;

export function aktivasiTerbuka(dokumen: DocumentSnapshot): Date | null {
  const sampai = dokumen.get("aktivasiSampai") as Timestamp | null | undefined;
  return sampai && sampai.toMillis() > Date.now() ? sampai.toDate() : null;
}

const jadiRombel = (dokumen: DocumentSnapshot): Rombel => ({
  id: dokumen.id,
  nama: dokumen.get("nama"),
  aktivasiSampai: aktivasiTerbuka(dokumen),
});

export async function daftarRombel(): Promise<Rombel[]> {
  const { docs } = await koleksi().get();
  return docs.map(jadiRombel).sort((a, b) => urutkan(a.nama, b.nama));
}

/** Satu hitungan per kelas, dihitung Firestore sebagai satu bacaan. */
export async function jumlahSiswa(rombelId: string): Promise<number> {
  const hasil = await db()
    .collection("siswa")
    .where("rombelId", "==", rombelId)
    .count()
    .get();
  return hasil.data().count;
}

export async function ambilRombel(id: string): Promise<Rombel | null> {
  const dokumen = await koleksi().doc(id).get();
  return dokumen.exists ? jadiRombel(dokumen) : null;
}

const cariNama = (tx: Transaction, nama: string) =>
  tx.get(koleksi().where("namaKunci", "==", kunciRombel(nama)).limit(1));

export async function buatRombel(nama: string): Promise<string> {
  return db().runTransaction(async (tx) => {
    if (!(await cariNama(tx, nama)).empty) {
      throw new PesanPengguna(`Kelas ${nama} sudah ada.`);
    }
    const dokumen = koleksi().doc();
    tx.create(dokumen, {
      nama,
      namaKunci: kunciRombel(nama),
      aktivasiSampai: null,
      dibuatPada: FieldValue.serverTimestamp(),
    });
    return dokumen.id;
  });
}

export async function gantiNamaRombel(id: string, nama: string) {
  await db().runTransaction(async (tx) => {
    const [dokumen, kembar] = await Promise.all([
      tx.get(koleksi().doc(id)),
      cariNama(tx, nama),
    ]);
    if (!dokumen.exists) throw new PesanPengguna("Kelas ini sudah dihapus.");
    if (kembar.docs.some((d) => d.id !== id)) {
      throw new PesanPengguna(`Kelas ${nama} sudah ada.`);
    }
    tx.update(dokumen.ref, { nama, namaKunci: kunciRombel(nama) });
  });
}

export async function hapusRombel(id: string, pelaku: Pelaku) {
  await db().runTransaction(async (tx) => {
    const [dokumen, isi] = await Promise.all([
      tx.get(koleksi().doc(id)),
      tx.get(db().collection("siswa").where("rombelId", "==", id).limit(1)),
    ]);
    if (!dokumen.exists) return;
    if (!isi.empty) {
      throw new PesanPengguna(
        "Kelas ini masih ada siswanya. Pindahkan atau hapus siswanya dulu.",
      );
    }
    tx.delete(dokumen.ref);
    catat(tx, pelaku, "hapus-kelas", dokumen.get("nama"));
  });
}

/** lamaMs null berarti ditutup sekarang juga. */
export async function aturAktivasi(
  id: string,
  lamaMs: number | null,
  pelaku: Pelaku,
): Promise<Date | null> {
  const sampai = lamaMs === null ? null : new Date(Date.now() + lamaMs);
  await db().runTransaction(async (tx) => {
    const dokumen = await tx.get(koleksi().doc(id));
    if (!dokumen.exists) throw new PesanPengguna("Kelas ini sudah dihapus.");
    tx.update(dokumen.ref, { aktivasiSampai: sampai });
    catat(
      tx,
      pelaku,
      sampai ? "buka-aktivasi" : "tutup-aktivasi",
      dokumen.get("nama"),
    );
  });
  return sampai;
}
