import "server-only";

import type { DocumentSnapshot } from "firebase-admin/firestore";
import { z } from "zod";

import { aktivasiTerbuka } from "@/features/rombel/rombel.service";
import { koleksiSiswa } from "@/features/siswa/siswa.service";
import { PesanPengguna } from "@/lib/aksi";
import { db } from "@/lib/firebase-admin";
import { cocokKode, hashKode } from "@/lib/kode";
import { bacaToken, buatToken } from "@/lib/token";

import type { SiswaMasuk } from "./akses.schema";

const UMUR_SESI_MS = 12 * 60 * 60 * 1000;
const JENDELA_MS = 60 * 1000;
const MAKS_PERCOBAAN = 5;

const jadiSiswaMasuk = (siswa: DocumentSnapshot): SiswaMasuk => ({
  nis: siswa.id,
  nama: siswa.get("nama"),
  rombelId: siswa.get("rombelId"),
  versiKode: siswa.get("versiKode"),
  wajibGanti: !siswa.get("kodeHash"),
});

/**
 * Percobaan dicatat sebelum kodenya diperiksa. Kalau dicatat sesudahnya,
 * ribuan tebakan yang dikirim bersamaan bisa lolos semua dari batas.
 */
async function catatPercobaan(nis: string): Promise<DocumentSnapshot> {
  return db().runTransaction(async (tx) => {
    const siswa = await tx.get(koleksiSiswa().doc(nis));
    if (!siswa.exists) return siswa;

    const kini = Date.now();
    const lama = siswa.get("percobaan") as { sejak: number; jumlah: number } | null;
    const masihJendela = lama && kini - lama.sejak < JENDELA_MS;
    if (masihJendela && lama.jumlah >= MAKS_PERCOBAAN) {
      const detik = Math.ceil((lama.sejak + JENDELA_MS - kini) / 1000);
      throw new PesanPengguna(
        `Terlalu banyak percobaan. Coba lagi dalam ${detik} detik.`,
      );
    }
    tx.update(siswa.ref, {
      percobaan: masihJendela
        ? { sejak: lama.sejak, jumlah: lama.jumlah + 1 }
        : { sejak: kini, jumlah: 1 },
    });
    return siswa;
  });
}

export async function masukSiswa(nis: string, kode: string): Promise<SiswaMasuk> {
  const siswa = await catatPercobaan(nis);
  const kodeHash = siswa.get("kodeHash") as string | null | undefined;

  let cocok = false;
  if (kodeHash) {
    cocok = await cocokKode(kode, kodeHash);
  } else if (siswa.exists && kode === nis) {
    const rombel = await db()
      .collection("rombel")
      .doc(siswa.get("rombelId"))
      .get();
    cocok = aktivasiTerbuka(rombel) !== null;
  }
  if (cocok) return jadiSiswaMasuk(siswa);

  // Pesannya sama buat NIS yang terdaftar dan yang tidak, supaya halaman ini
  // tidak bisa dipakai mencari tahu siapa yang belum mengganti kode.
  throw new PesanPengguna(
    kode === nis
      ? "Belum bisa masuk pakai NIS. Kalau kodemu belum pernah diganti, minta gurumu membuka aktivasi kelasmu."
      : "NIS atau kode salah.",
  );
}

/**
 * Kalau dua orang masuk dengan NIS yang sama, yang mengganti lebih dulu
 * menang. Sesi yang lain mati karena versiKode-nya sudah lewat.
 */
export async function gantiKodePertama(
  siswa: SiswaMasuk,
  kodeBaru: string,
): Promise<SiswaMasuk> {
  const kodeHash = await hashKode(kodeBaru);
  return db().runTransaction(async (tx) => {
    const dokumen = await tx.get(koleksiSiswa().doc(siswa.nis));
    if (
      !dokumen.exists ||
      dokumen.get("kodeHash") ||
      dokumen.get("versiKode") !== siswa.versiKode
    ) {
      throw new PesanPengguna(
        "Kode ini sudah diganti lewat perangkat lain. Kalau bukan kamu, lapor ke gurumu.",
      );
    }
    const versiKode = siswa.versiKode + 1;
    tx.update(dokumen.ref, { kodeHash, versiKode, percobaan: null });
    return { ...siswa, versiKode, wajibGanti: false };
  });
}

const isiTokenSchema = z.object({
  nis: z.string(),
  versi: z.number(),
  habis: z.number(),
});

export const buatSesiSiswa = ({ nis, versiKode }: SiswaMasuk) =>
  buatToken({ nis, versi: versiKode, habis: Date.now() + UMUR_SESI_MS });

/** null kalau cookie palsu, kedaluwarsa, atau kodenya sudah diganti atau direset. */
export async function bacaSesiSiswa(
  cookie: string | undefined,
): Promise<SiswaMasuk | null> {
  const isi = isiTokenSchema.safeParse(cookie && bacaToken(cookie));
  if (!isi.success || isi.data.habis < Date.now()) return null;
  const siswa = await koleksiSiswa().doc(isi.data.nis).get();
  if (!siswa.exists || siswa.get("versiKode") !== isi.data.versi) return null;
  return jadiSiswaMasuk(siswa);
}
