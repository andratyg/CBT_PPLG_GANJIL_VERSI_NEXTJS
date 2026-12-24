import "server-only";

import { randomInt } from "node:crypto";

import { FieldValue, Timestamp, type DocumentSnapshot } from "firebase-admin/firestore";

import type { Pengguna } from "@/features/auth/auth.schema";
import { catat } from "@/features/catatan/catatan.service";
import { PesanPengguna } from "@/lib/aksi";
import { db } from "@/lib/firebase-admin";

import {
  HURUF_TOKEN,
  PANJANG_TOKEN,
  type Kuis,
  type PengaturanKuis,
} from "./kuis.schema";
import type { Soal } from "./soal.schema";

export const koleksiKuis = () => db().collection("kuis");
export const dokumenSoal = (kuisId: string) =>
  koleksiKuis().doc(kuisId).collection("isi").doc("soal");
const dokumenToken = (token: string) => db().collection("token").doc(token);

const tanggal = (nilai: unknown) =>
  nilai instanceof Timestamp ? nilai.toDate() : null;

export function jadiKuis(dokumen: DocumentSnapshot): Kuis {
  const isi = dokumen.data()!;
  return {
    id: dokumen.id,
    guruId: isi.guruId,
    token: isi.token,
    judul: isi.judul,
    tipe: isi.tipe,
    rombelIds: isi.rombelIds,
    durasiMenit: isi.durasiMenit,
    kkm: isi.kkm,
    mulaiPada: tanggal(isi.mulaiPada),
    selesaiPada: tanggal(isi.selesaiPada),
    acakSoal: isi.acakSoal,
    tampilkanNilai: isi.tampilkanNilai,
    antiContek: isi.antiContek ?? false,
    maksPelanggaran: isi.maksPelanggaran ?? 3,
    dibuka: isi.dibuka,
    jumlahSoal: isi.jumlahSoal,
  };
}

const boleh = (guru: Pengguna, guruId: string) =>
  guru.peran === "admin" || guru.uid === guruId;

/** Guru melihat ujiannya sendiri, admin melihat semuanya. */
export async function daftarKuis(guru: Pengguna): Promise<Kuis[]> {
  const semua =
    guru.peran === "admin"
      ? koleksiKuis()
      : koleksiKuis().where("guruId", "==", guru.uid);
  const { docs } = await semua.get();
  return docs
    .sort((a, b) => b.createTime.toMillis() - a.createTime.toMillis())
    .map(jadiKuis);
}

/** null juga kalau ujiannya milik guru lain. */
export async function ambilKuis(id: string, guru: Pengguna): Promise<Kuis | null> {
  const dokumen = await koleksiKuis().doc(id).get();
  return dokumen.exists && boleh(guru, dokumen.get("guruId"))
    ? jadiKuis(dokumen)
    : null;
}

export async function wajibKuis(id: string, guru: Pengguna): Promise<Kuis> {
  const kuis = await ambilKuis(id, guru);
  if (!kuis) throw new PesanPengguna("Ujian ini tidak ditemukan.");
  return kuis;
}

const tokenAcak = () =>
  Array.from(
    { length: PANJANG_TOKEN },
    () => HURUF_TOKEN[randomInt(HURUF_TOKEN.length)],
  ).join("");

export async function buatKuis(
  pengaturan: PengaturanKuis,
  guru: Pengguna,
  soal: Soal[] = [],
): Promise<string> {
  const dokumen = koleksiKuis().doc();
  const token = tokenAcak();
  const kiriman = db().batch();
  // create() gagal kalau tokennya sudah dipakai ujian lain. Peluangnya satu
  // banding ratusan juta, jadi cukup minta guru menekan tombolnya lagi.
  kiriman.create(dokumenToken(token), { kuisId: dokumen.id });
  kiriman.create(dokumen, {
    ...pengaturan,
    guruId: guru.uid,
    token,
    dibuka: false,
    jumlahSoal: soal.length,
    dibuatPada: FieldValue.serverTimestamp(),
  });
  kiriman.create(dokumenSoal(dokumen.id), { daftar: soal });
  await kiriman.commit();
  return dokumen.id;
}

export async function ubahPengaturan(id: string, pengaturan: PengaturanKuis) {
  await koleksiKuis().doc(id).update({ ...pengaturan });
}

/** Menutup cuma menahan yang belum mulai. Yang sedang mengerjakan tetap lanjut. */
export async function aturBuka(id: string, dibuka: boolean) {
  await db().runTransaction(async (tx) => {
    const dokumen = await tx.get(koleksiKuis().doc(id));
    if (!dokumen.exists) throw new PesanPengguna("Ujian ini sudah dihapus.");
    if (dibuka && dokumen.get("jumlahSoal") === 0) {
      throw new PesanPengguna("Isi soalnya dulu sebelum dibuka.");
    }
    tx.update(dokumen.ref, { dibuka });
  });
}

export async function gantiToken(id: string): Promise<string> {
  const token = tokenAcak();
  await db().runTransaction(async (tx) => {
    const dokumen = await tx.get(koleksiKuis().doc(id));
    if (!dokumen.exists) throw new PesanPengguna("Ujian ini sudah dihapus.");
    tx.delete(dokumenToken(dokumen.get("token")));
    tx.create(dokumenToken(token), { kuisId: id });
    tx.update(dokumen.ref, { token });
  });
  return token;
}

export async function ambilSoal(kuisId: string): Promise<Soal[]> {
  const dokumen = await dokumenSoal(kuisId).get();
  return (dokumen.get("daftar") as Soal[] | undefined) ?? [];
}

export async function duplikatKuis(kuis: Kuis, guru: Pengguna): Promise<string> {
  return buatKuis(
    {
      judul: `${kuis.judul} (salinan)`.slice(0, 200),
      tipe: kuis.tipe,
      rombelIds: kuis.rombelIds,
      durasiMenit: kuis.durasiMenit,
      kkm: kuis.kkm,
      acakSoal: kuis.acakSoal,
      tampilkanNilai: kuis.tampilkanNilai,
      antiContek: kuis.antiContek,
      maksPelanggaran: kuis.maksPelanggaran,
      // Jadwal lama hampir pasti sudah lewat.
      mulaiPada: null,
      selesaiPada: null,
    },
    guru,
    await ambilSoal(kuis.id),
  );
}

export async function hapusKuis(kuis: Kuis, guru: Pengguna) {
  // Token dan catatannya dulu, supaya tidak ada siswa yang masuk di tengah
  // penghapusan. recursiveDelete ikut menghapus soal dan semua sesi.
  const kiriman = db().batch();
  kiriman.delete(dokumenToken(kuis.token));
  catat(kiriman, guru, "hapus-ujian", kuis.judul);
  await kiriman.commit();
  await db().recursiveDelete(koleksiKuis().doc(kuis.id));
}

/** Tanpa cek pemilik. Pemanggilnya harus memastikan siswa ini punya sesi. */
export async function kuisUntukSiswa(id: string): Promise<Kuis | null> {
  const dokumen = await koleksiKuis().doc(id).get();
  return dokumen.exists ? jadiKuis(dokumen) : null;
}

export async function cariToken(token: string): Promise<Kuis | null> {
  const penunjuk = await dokumenToken(token).get();
  if (!penunjuk.exists) return null;
  const dokumen = await koleksiKuis().doc(penunjuk.get("kuisId")).get();
  return dokumen.exists ? jadiKuis(dokumen) : null;
}
