import "server-only";

import type { Pengguna } from "@/features/auth/auth.schema";
import { catat } from "@/features/catatan/catatan.service";
import { PesanPengguna } from "@/lib/aksi";
import { db } from "@/lib/firebase-admin";

import { dokumenSoal, koleksiKuis } from "./kuis.service";
import { hitungNilai } from "./nilai";
import type { Soal } from "./soal.schema";

// Batas satu dokumen Firestore 1 MiB. Sisanya buat nama kolom.
const MAKS_BYTE = 900 * 1024;

/**
 * Sebelum ada yang mengerjakan, soalnya bebas diubah. Sesudahnya cuma isi,
 * kunci, dan bobot yang boleh diperbaiki, lalu semua yang sudah mengumpulkan
 * dinilai ulang. Mengembalikan jumlah siswa yang dinilai ulang.
 */
export async function simpanSoal(
  kuisId: string,
  daftar: Soal[],
  guru: Pengguna,
): Promise<number> {
  if (Buffer.byteLength(JSON.stringify(daftar)) > MAKS_BYTE) {
    throw new PesanPengguna("Isi soalnya terlalu besar. Bagi jadi dua ujian.");
  }

  return db().runTransaction(async (tx) => {
    const [kuis, lama, sesi] = await Promise.all([
      tx.get(koleksiKuis().doc(kuisId)),
      tx.get(dokumenSoal(kuisId)),
      tx.get(koleksiKuis().doc(kuisId).collection("sesi")),
    ]);
    if (!kuis.exists) throw new PesanPengguna("Ujian ini sudah dihapus.");

    if (!sesi.empty) {
      const susunan = (isi: Soal[]) =>
        isi.map((s) => `${s.id}:${s.jenis}`).sort().join();
      if (susunan(daftar) !== susunan(lama.get("daftar"))) {
        throw new PesanPengguna(
          "Sudah ada yang mengerjakan, jadi soal tidak bisa ditambah, dihapus, atau diganti jenisnya. Isi, kunci, dan bobotnya masih bisa diperbaiki.",
        );
      }
    } else if (daftar.length === 0 && kuis.get("dibuka")) {
      throw new PesanPengguna("Ujiannya sedang dibuka. Tutup dulu sebelum mengosongkan soal.");
    }

    tx.set(lama.ref, { daftar });
    tx.update(kuis.ref, { jumlahSoal: daftar.length });

    const selesai = sesi.docs.filter((s) => s.get("status") === "selesai");
    for (const s of selesai) {
      tx.update(s.ref, { hasil: hitungNilai(daftar, s.get("jawaban"), s.get("nilaiEsai")) });
    }
    if (selesai.length > 0) catat(tx, guru, "nilai-ulang", kuis.get("judul"));
    return selesai.length;
  });
}
