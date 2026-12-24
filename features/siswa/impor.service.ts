import "server-only";

import { readSheet } from "read-excel-file/node";

import { catat, type Pelaku } from "@/features/catatan/catatan.service";
import { kunciRombel } from "@/features/rombel/rombel.schema";
import { buatRombel, daftarRombel } from "@/features/rombel/rombel.service";
import { PesanPengguna } from "@/lib/aksi";
import { db } from "@/lib/firebase-admin";

import { bandingkan, type BarisImpor, type BarisPratinjau } from "./impor";
import { koleksiSiswa, siswaBaru } from "./siswa.service";

// Di bawah bodySizeLimit di next.config.ts, supaya pesannya sempat muncul.
const MAKS_BYTE = 3 * 1024 * 1024;
const PER_KIRIM = 400;

export async function bacaExcel(berkas: File): Promise<unknown[][]> {
  if (berkas.size === 0) throw new PesanPengguna("Berkas Excel belum dipilih.");
  if (berkas.size > MAKS_BYTE) {
    throw new PesanPengguna("Berkasnya lebih dari 3 MB. Hapus gambarnya atau bagi jadi beberapa berkas.");
  }
  try {
    return await readSheet(Buffer.from(await berkas.arrayBuffer()));
  } catch {
    throw new PesanPengguna(
      "Berkasnya tidak bisa dibaca. Simpan dulu sebagai .xlsx tanpa password.",
    );
  }
}

/** Membandingkan isi berkas dengan data yang sudah ada, tanpa menulis apa pun. */
export async function pratinjau(baris: BarisImpor[]): Promise<{
  baris: BarisPratinjau[];
  kelasBaru: string[];
}> {
  if (baris.length === 0) return { baris: [], kelasBaru: [] };
  const [rombel, siswa] = await Promise.all([
    daftarRombel(),
    db().getAll(...baris.map(({ nis }) => koleksiSiswa().doc(nis))),
  ]);
  const namaRombel = new Map(rombel.map((r) => [r.id, r.nama]));
  const adaRombel = new Set(rombel.map((r) => kunciRombel(r.nama)));

  const kelasBaru = new Map<string, string>();
  for (const { rombel: nama } of baris) {
    const kunci = kunciRombel(nama);
    if (!adaRombel.has(kunci) && !kelasBaru.has(kunci)) kelasBaru.set(kunci, nama);
  }

  return {
    baris: baris.map((b, i) => {
      const lama = siswa[i];
      return bandingkan(
        b,
        lama.exists
          ? {
              nama: lama.get("nama"),
              rayon: lama.get("rayon"),
              rombel: namaRombel.get(lama.get("rombelId")) ?? "",
            }
          : undefined,
      );
    }),
    kelasBaru: [...kelasBaru.values()],
  };
}

/** Kode siswa yang sudah ada tidak disentuh. Aman kalau dijalankan dua kali. */
export async function imporSiswa(daftar: BarisImpor[], pelaku: Pelaku) {
  const { baris, kelasBaru } = await pratinjau(daftar);
  for (const nama of kelasBaru) await buatRombel(nama);

  const idRombel = new Map(
    (await daftarRombel()).map((r) => [kunciRombel(r.nama), r.id]),
  );
  const ditulis = baris.filter((b) => b.status !== "sama");
  const baru = ditulis.filter((b) => b.status === "baru").length;
  const berubah = ditulis.length - baru;

  for (let i = 0; i < ditulis.length; i += PER_KIRIM) {
    const kiriman = db().batch();
    for (const { nis, nama, rombel, rayon, status } of ditulis.slice(i, i + PER_KIRIM)) {
      const rombelId = idRombel.get(kunciRombel(rombel));
      if (!rombelId) throw new PesanPengguna(`Kelas ${rombel} baru saja dihapus. Ulangi impornya.`);
      const dokumen = koleksiSiswa().doc(nis);
      // create() gagal kalau NIS-nya keburu ditambahkan orang lain,
      // jadi kode siswa itu tidak mungkin tertimpa.
      if (status === "baru") {
        kiriman.create(dokumen, siswaBaru({ nis, nama, rombelId, rayon }));
      } else {
        kiriman.update(dokumen, { nama, rombelId, rayon });
      }
    }
    if (i + PER_KIRIM >= ditulis.length) {
      catat(kiriman, pelaku, "impor-siswa", `${baru} baru, ${berubah} berubah`);
    }
    await kiriman.commit();
  }
  return { baru, berubah, sama: baris.length - ditulis.length };
}
