import "server-only";

import type { Query } from "firebase-admin/firestore";
import { z } from "zod";

import { catat, type Pelaku } from "@/features/catatan/catatan.service";
import { db } from "@/lib/firebase-admin";

import { bongkar, kemas } from "./kemasan";

const KOLEKSI = ["pengaturan", "rombel", "siswa", "kuis", "token", "catatanGuru"];
const SUBKOLEKSI = ["isi", "sesi"];
const VERSI = 1;

/**
 * Dikirim sepotong-sepotong, karena jawaban biasa di Vercel maksimal 4,5 MB.
 * Kode siswa tidak ikut. Kalau dipulihkan, semua siswa mulai lagi dari NIS.
 */
export async function* tulisCadangan(): AsyncGenerator<string> {
  yield `{"versi":${VERSI},"dibuat":${JSON.stringify(new Date().toISOString())},"dokumen":{`;
  const sumber: Query[] = [
    ...KOLEKSI.map((nama) => db().collection(nama)),
    ...SUBKOLEKSI.map((nama) => db().collectionGroup(nama)),
  ];
  let pemisah = "\n";
  for (const query of sumber) {
    for await (const dokumen of query.stream() as AsyncIterable<FirebaseFirestore.QueryDocumentSnapshot>) {
      const isi = dokumen.data();
      if (dokumen.ref.parent.id === "siswa") isi.kodeHash = null;
      yield `${pemisah}${JSON.stringify(dokumen.ref.path)}:${JSON.stringify(kemas(isi))}`;
      pemisah = ",\n";
    }
  }
  yield "\n}}\n";
}

export async function catatUnduhan(pelaku: Pelaku) {
  const kiriman = db().batch();
  catat(kiriman, pelaku, "unduh-cadangan", "semua data");
  await kiriman.commit();
}

const cadanganSchema = z.object({
  versi: z.literal(VERSI),
  dibuat: z.string(),
  dokumen: z.record(
    z
      .string()
      .regex(
        new RegExp(
          `^(${KOLEKSI.join("|")})/[^/]+$|^kuis/[^/]+/(${SUBKOLEKSI.join("|")})/[^/]+$`,
        ),
      ),
    z.record(z.string(), z.unknown()),
  ),
});

export function bacaCadangan(teks: string) {
  let isi: unknown = null;
  try {
    isi = JSON.parse(teks);
  } catch {
    // Unduhannya terpotong. Ditolak skema di bawah.
  }
  return cadanganSchema.safeParse(isi);
}

export async function databaseKosong(): Promise<boolean> {
  const isi = await Promise.all(
    ["siswa", "kuis"].map((nama) => db().collection(nama).limit(1).get()),
  );
  return isi.every((hasil) => hasil.empty);
}

export async function pulihkan(
  dokumen: Record<string, Record<string, unknown>>,
): Promise<number> {
  const penulis = db().bulkWriter();
  const semua = Object.entries(dokumen);
  const tulisan = semua.map(([path, isi]) =>
    penulis.set(db().doc(path), bongkar(isi) as Record<string, unknown>),
  );
  await penulis.close();
  await Promise.all(tulisan);
  return semua.length;
}
