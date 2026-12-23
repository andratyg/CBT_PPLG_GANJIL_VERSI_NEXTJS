import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { Timestamp, type DocumentSnapshot } from "firebase-admin/firestore";

import type { SiswaMasuk } from "@/features/akses-siswa/akses.schema";
import { statusAkses, type Kuis } from "@/features/kuis/kuis.schema";
import { ambilSoal, dokumenSoal, koleksiKuis } from "@/features/kuis/kuis.service";
import { hitungNilai } from "@/features/kuis/nilai";
import { PesanPengguna } from "@/lib/aksi";
import { db } from "@/lib/firebase-admin";
import { waktuWib } from "@/lib/waktu";

import type { JawabanSimpan, Kiriman, Sesi } from "./pengerjaan.schema";

/** Jeda internet setelah waktu habis yang masih diterima. */
const TOLERANSI_MS = 60 * 1000;
/** Lewat dari ini tanpa kabar, perangkat lain boleh melanjutkan. */
const PERANGKAT_MATI_MS = 150 * 1000;
const MAKS_PERCOBAAN = 10;

const koleksiSesi = (kuisId: string) =>
  koleksiKuis().doc(kuisId).collection("sesi");

// Guru boleh membaca dokumen sesi dari browser, jadi yang disimpan hash-nya.
const hashKunci = (kunci: string) =>
  createHash("sha256").update(kunci).digest("base64url");

const tanggal = (nilai: Timestamp | null) => nilai?.toDate() ?? null;

function jadiSesi(dokumen: DocumentSnapshot): Sesi {
  const isi = dokumen.data()!;
  return {
    id: dokumen.id,
    nis: isi.nis,
    nama: isi.nama,
    rombelId: isi.rombelId,
    percobaan: isi.percobaan,
    status: isi.status,
    mulaiPada: isi.mulaiPada.toDate(),
    batasPada: isi.batasPada.toDate(),
    dikumpulkanPada: tanggal(isi.dikumpulkanPada),
    jawaban: isi.jawaban,
    urut: isi.urut,
    hasil: isi.hasil,
  };
}

const terakhir = (docs: DocumentSnapshot[]): DocumentSnapshot | undefined =>
  docs.reduce<DocumentSnapshot | undefined>(
    (a, b) => (a && a.get("percobaan") > b.get("percobaan") ? a : b),
    undefined,
  );

const PESAN_AKSES = {
  tutup: () => "Ujian ini belum dibuka gurumu.",
  selesai: () => "Waktu ujian ini sudah berakhir.",
  "belum-mulai": (kuis: Kuis) =>
    `Ujian ini baru mulai ${waktuWib(kuis.mulaiPada!)}.`,
};

/** Alasan siswa ini belum boleh mulai, atau null kalau boleh. */
export function alasanDitolak(kuis: Kuis, siswa: SiswaMasuk): string | null {
  if (!kuis.rombelIds.includes(siswa.rombelId)) {
    return "Token ini bukan buat kelasmu.";
  }
  const status = statusAkses(kuis);
  return status === "berjalan" ? null : PESAN_AKSES[status](kuis);
}

export type HasilMulai =
  | { selesai: true }
  | { selesai: false; sesiId: string; kunci: string };

/**
 * Memulai sesi baru, atau melanjutkan yang sedang berjalan. Yang sedang
 * berjalan boleh dilanjutkan walau ujiannya sudah ditutup guru.
 */
export async function mulaiSesi(
  kuis: Kuis,
  siswa: SiswaMasuk,
  kunciBrowser: string | null,
): Promise<HasilMulai> {
  const { docs } = await koleksiSesi(kuis.id).where("nis", "==", siswa.nis).get();
  await tutupYangLewat(kuis.id, docs);
  const jumlah: number = terakhir(docs)?.get("percobaan") ?? 0;

  return db().runTransaction(async (tx) => {
    // Dibaca lewat id, bukan query, supaya sekelas yang menekan Mulai
    // bersamaan tidak saling menunggu. Yang +1 menangkap klik dobel.
    const dokumenKe = (n: number) => koleksiSesi(kuis.id).doc(`${siswa.nis}-${n}`);
    const calon = await tx.getAll(dokumenKe(jumlah + 1), dokumenKe(Math.max(jumlah, 1)));
    const lama = terakhir(calon.filter((d) => d.exists));
    const kini = Date.now();

    if (lama?.get("status") === "mengerjakan") {
      const perangkatSama =
        kunciBrowser !== null &&
        lama.get("kunciPerangkat") === hashKunci(kunciBrowser);
      const diam = kini - lama.get("tandaTerakhir").toMillis();
      if (!perangkatSama && diam < PERANGKAT_MATI_MS) {
        throw new PesanPengguna(
          "Ujianmu sedang terbuka di perangkat lain. Kalau perangkat itu bermasalah, tunggu 3 menit lalu coba lagi.",
        );
      }
      const kunci = perangkatSama ? kunciBrowser : randomBytes(24).toString("base64url");
      tx.update(lama.ref, {
        kunciPerangkat: hashKunci(kunci),
        tandaTerakhir: Timestamp.fromMillis(kini),
      });
      return { selesai: false, sesiId: lama.id, kunci };
    }

    const percobaan: number = (lama?.get("percobaan") ?? 0) + 1;
    if (lama && (kuis.tipe === "ujian" || percobaan > MAKS_PERCOBAAN)) {
      return { selesai: true };
    }
    const alasan = alasanDitolak(kuis, siswa);
    if (alasan) throw new PesanPengguna(alasan);

    const kunci = randomBytes(24).toString("base64url");
    const dokumen = dokumenKe(percobaan);
    tx.create(dokumen, {
      nis: siswa.nis,
      nama: siswa.nama,
      rombelId: siswa.rombelId,
      percobaan,
      status: "mengerjakan",
      mulaiPada: Timestamp.fromMillis(kini),
      // Dihitung sekali di sini. Browser cuma diberi tahu sisanya.
      batasPada: Timestamp.fromMillis(
        Math.min(
          kini + kuis.durasiMenit * 60_000,
          kuis.selesaiPada?.getTime() ?? Infinity,
        ),
      ),
      dikumpulkanPada: null,
      kunciPerangkat: hashKunci(kunci),
      tandaTerakhir: Timestamp.fromMillis(kini),
      jawaban: {},
      urut: 0,
      hasil: null,
    });
    return { selesai: false, sesiId: dokumen.id, kunci };
  });
}

const cocokPerangkat = (dokumen: DocumentSnapshot, kunci: string) =>
  dokumen.exists && dokumen.get("kunciPerangkat") === hashKunci(kunci);

/** null kalau sesinya tidak ada atau sudah diambil alih perangkat lain. */
export async function ambilSesi(
  kuisId: string,
  sesiId: string,
  kunci: string,
): Promise<Sesi | null> {
  const dokumen = await koleksiSesi(kuisId).doc(sesiId).get();
  return cocokPerangkat(dokumen, kunci) ? jadiSesi(dokumen) : null;
}

const lewat = (dokumen: DocumentSnapshot, kini: number) =>
  kini - dokumen.get("batasPada").toMillis();

/** Satu bacaan dan satu tulisan, dipanggil tiap menit per siswa. */
export async function simpanJawaban(
  kuisId: string,
  sesiId: string,
  kunci: string,
  { jawaban, urut }: Kiriman,
): Promise<JawabanSimpan | null> {
  return db().runTransaction(async (tx) => {
    const dokumen = await tx.get(koleksiSesi(kuisId).doc(sesiId));
    if (!cocokPerangkat(dokumen, kunci)) return null;
    const kini = Date.now();
    const terlewat = lewat(dokumen, kini);
    const selesai = dokumen.get("status") === "selesai";

    if (!selesai && terlewat <= 0) {
      tx.update(dokumen.ref, {
        tandaTerakhir: Timestamp.fromMillis(kini),
        ...(urut > dokumen.get("urut") && { jawaban, urut }),
      });
    }
    return { selesai, sisaDetik: Math.max(0, Math.ceil(-terlewat / 1000)) };
  });
}

/**
 * Menutup sesi dan menilainya. Aman kalau terpanggil dua kali. Kiriman yang
 * terlambat lebih dari semenit diabaikan, jadi yang dinilai jawaban terakhir
 * yang tersimpan sebelum waktunya habis.
 */
export async function kumpulkan(
  kuisId: string,
  sesiId: string,
  kunci: string,
  kiriman: Kiriman,
): Promise<boolean> {
  return db().runTransaction(async (tx) => {
    const [dokumen, soal] = await Promise.all([
      tx.get(koleksiSesi(kuisId).doc(sesiId)),
      tx.get(dokumenSoal(kuisId)),
    ]);
    if (!cocokPerangkat(dokumen, kunci)) return false;
    if (dokumen.get("status") === "selesai") return true;

    const kini = Date.now();
    const pakaiKiriman =
      lewat(dokumen, kini) <= TOLERANSI_MS && kiriman.urut >= dokumen.get("urut");
    const jawaban = pakaiKiriman ? kiriman.jawaban : dokumen.get("jawaban");
    tx.update(dokumen.ref, {
      status: "selesai",
      dikumpulkanPada: Timestamp.fromMillis(kini),
      jawaban,
      hasil: hitungNilai(soal.get("daftar"), jawaban),
    });
    return true;
  });
}

/** Menilai sesi yang waktunya habis tapi siswanya tidak pernah mengumpulkan. */
async function tutupYangLewat(kuisId: string, docs: DocumentSnapshot[]) {
  const kini = Date.now();
  const perluDitutup = (d: DocumentSnapshot) =>
    d.get("status") === "mengerjakan" && lewat(d, kini) > TOLERANSI_MS;
  const terlantar = docs.filter(perluDitutup);
  if (terlantar.length === 0) return false;

  const soal = await ambilSoal(kuisId);
  await db().runTransaction(async (tx) => {
    const terbaru = await tx.getAll(...terlantar.map((d) => d.ref));
    for (const dokumen of terbaru.filter(perluDitutup)) {
      tx.update(dokumen.ref, {
        status: "selesai",
        dikumpulkanPada: dokumen.get("batasPada"),
        hasil: hitungNilai(soal, dokumen.get("jawaban")),
      });
    }
  });
  return true;
}

export async function sudahAdaSesi(kuisId: string): Promise<boolean> {
  return !(await koleksiSesi(kuisId).limit(1).get()).empty;
}

export async function semuaSesi(kuisId: string): Promise<Sesi[]> {
  let { docs } = await koleksiSesi(kuisId).get();
  if (await tutupYangLewat(kuisId, docs)) {
    ({ docs } = await koleksiSesi(kuisId).get());
  }
  return docs.map(jadiSesi);
}

export async function sesiTerakhir(
  kuisId: string,
  nis: string,
): Promise<Sesi | null> {
  const milikSiswa = koleksiSesi(kuisId).where("nis", "==", nis);
  let { docs } = await milikSiswa.get();
  if (await tutupYangLewat(kuisId, docs)) ({ docs } = await milikSiswa.get());
  const dokumen = terakhir(docs);
  return dokumen ? jadiSesi(dokumen) : null;
}
