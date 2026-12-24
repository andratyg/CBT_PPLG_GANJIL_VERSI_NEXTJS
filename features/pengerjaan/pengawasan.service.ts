import "server-only";

import {
  FieldValue,
  Timestamp,
  type DocumentSnapshot,
  type Transaction,
} from "firebase-admin/firestore";

import { catat, type Pelaku } from "@/features/catatan/catatan.service";
import type { Kuis } from "@/features/kuis/kuis.schema";
import { dokumenSoal } from "@/features/kuis/kuis.service";
import { esaiTerisi, hitungNilai, type NilaiEsai } from "@/features/kuis/nilai";
import type { Soal } from "@/features/kuis/soal.schema";
import { PesanPengguna } from "@/lib/aksi";
import { db } from "@/lib/firebase-admin";

import { koleksiSesi } from "./sesi.service";

/** Waktu paling sedikit setelah dibuka lagi, supaya sempat masuk. */
const SISA_MIN_MS = 60 * 1000;

const sebutan = (dokumen: DocumentSnapshot, kuis: Kuis) =>
  `${dokumen.get("nama")} (${dokumen.get("nis")}) di ${kuis.judul}`;

/** Mengubah satu sesi dalam transaksi. Mengembalikan nama siswanya. */
async function ubahSesi(
  kuis: Kuis,
  sesiId: string,
  kerja: (tx: Transaction, dokumen: DocumentSnapshot) => void | Promise<void>,
): Promise<string> {
  return db().runTransaction(async (tx) => {
    const dokumen = await tx.get(koleksiSesi(kuis.id).doc(sesiId));
    if (!dokumen.exists) throw new PesanPengguna("Pengerjaan ini tidak ditemukan.");
    await kerja(tx, dokumen);
    return dokumen.get("nama") as string;
  });
}

const masihMengerjakan = (dokumen: DocumentSnapshot) => {
  if (dokumen.get("status") !== "mengerjakan") {
    throw new PesanPengguna(`${dokumen.get("nama")} sudah mengumpulkan.`);
  }
};

/**
 * Waktunya dihabiskan sekarang. Browser siswa mengirim jawaban terakhirnya
 * begitu tahu, paling lama semenit lagi.
 */
export const paksaKumpul = (kuis: Kuis, sesiId: string, guru: Pelaku) =>
  ubahSesi(kuis, sesiId, (tx, dokumen) => {
    masihMengerjakan(dokumen);
    if (dokumen.get("dihentikan")) {
      throw new PesanPengguna("Sudah dihentikan, tinggal menunggu jawaban terakhirnya.");
    }
    const pada = Timestamp.now();
    const sisaMs = dokumen.get("batasPada").toMillis() - pada.toMillis();
    if (sisaMs <= 0) throw new PesanPengguna("Waktunya memang sudah habis.");
    tx.update(dokumen.ref, {
      batasPada: pada,
      dihentikan: { oleh: "guru", pada, sisaMs },
    });
    catat(tx, guru, "paksa-kumpul", sebutan(dokumen, kuis));
  });

/**
 * Dipanggil setelah pengaturan disimpan. Batas cuma dicek waktu ada laporan
 * pelanggaran, jadi tanpa ini siswa yang sudah mencapai batas baru tetap jalan
 * sampai melanggar lagi. Mengembalikan jumlah siswa yang dihentikan.
 */
export async function hentikanYangMencapaiBatas(kuis: Kuis): Promise<number> {
  const batas = kuis.antiContek ? kuis.maksPelanggaran : 0;
  if (batas === 0) return 0;
  const { docs } = await koleksiSesi(kuis.id).where("status", "==", "mengerjakan").get();
  const hentikan = ({ ref }: DocumentSnapshot) =>
    db().runTransaction(async (tx) => {
      const dokumen = await tx.get(ref);
      const pada = Timestamp.now();
      const sisaMs = dokumen.get("batasPada").toMillis() - pada.toMillis();
      const tercapai = dokumen.get("pelanggaran").length >= batas;
      if (dokumen.get("status") !== "mengerjakan" || !tercapai || sisaMs <= 0) return false;
      tx.update(ref, {
        batasPada: pada,
        dihentikan: { oleh: "pelanggaran", pada, sisaMs },
      });
      return true;
    });
  const calon = docs.filter((d) => d.get("pelanggaran").length >= batas);
  return (await Promise.all(calon.map(hentikan))).filter(Boolean).length;
}

/** Perangkat lama langsung kehilangan sesinya. */
export const izinkanPindah = (kuis: Kuis, sesiId: string, guru: Pelaku) =>
  ubahSesi(kuis, sesiId, (tx, dokumen) => {
    masihMengerjakan(dokumen);
    tx.update(dokumen.ref, { kunciPerangkat: null });
    catat(tx, guru, "izinkan-pindah", sebutan(dokumen, kuis));
  });

/**
 * Buat siswa yang terhenti karena salah paham, misalnya ada jendela muncul
 * sendiri. Sisa waktunya dikembalikan dan hitungan pelanggarannya dari nol.
 */
export const bukaLagi = (kuis: Kuis, sesiId: string, guru: Pelaku) =>
  ubahSesi(kuis, sesiId, async (tx, dokumen) => {
    const dihentikan = dokumen.get("dihentikan");
    if (!dihentikan) {
      throw new PesanPengguna("Cuma ujian yang dihentikan yang bisa dibuka lagi.");
    }
    const berikutnya = `${dokumen.get("nis")}-${dokumen.get("percobaan") + 1}`;
    if ((await tx.get(koleksiSesi(kuis.id).doc(berikutnya))).exists) {
      throw new PesanPengguna(`${dokumen.get("nama")} sudah mulai percobaan baru.`);
    }
    const kini = Date.now();
    const jadwal = kuis.selesaiPada?.getTime() ?? Infinity;
    if (jadwal <= kini) {
      throw new PesanPengguna("Jadwal ujiannya sudah lewat. Ubah dulu jam selesainya.");
    }
    tx.update(dokumen.ref, {
      status: "mengerjakan",
      batasPada: Timestamp.fromMillis(
        Math.min(kini + Math.max(dihentikan.sisaMs, SISA_MIN_MS), jadwal),
      ),
      dikumpulkanPada: null,
      kunciPerangkat: null,
      hasil: null,
      nilaiEsai: {},
      pelanggaran: [],
      babak: FieldValue.increment(1),
      dihentikan: null,
    });
    catat(
      tx,
      guru,
      "buka-lagi",
      `${sebutan(dokumen, kuis)}, ${dokumen.get("pelanggaran")?.length ?? 0} pelanggaran dihapus`,
    );
  });

/** `nilai` menggantikan semuanya. Yang tidak disebut kembali belum dinilai. */
export const simpanNilaiEsai = (
  kuis: Kuis,
  sesiId: string,
  nilai: NilaiEsai,
  guru: Pelaku,
) =>
  ubahSesi(kuis, sesiId, async (tx, dokumen) => {
    if (dokumen.get("status") !== "selesai") {
      throw new PesanPengguna(`${dokumen.get("nama")} belum mengumpulkan.`);
    }
    const daftar: Soal[] = (await tx.get(dokumenSoal(kuis.id))).get("daftar");
    const jawaban = dokumen.get("jawaban");
    const nilaiEsai = Object.fromEntries(
      daftar
        .filter((s) => esaiTerisi(s, jawaban) && nilai[s.id] !== undefined)
        .map((s) => [s.id, nilai[s.id]]),
    );
    tx.update(dokumen.ref, {
      nilaiEsai,
      hasil: hitungNilai(daftar, jawaban, nilaiEsai),
    });
    catat(tx, guru, "nilai-esai", sebutan(dokumen, kuis));
  });
