import { z } from "zod";

import { kunciRombel, namaRombelSchema } from "@/features/rombel/rombel.schema";

import { namaSiswaSchema, nisSchema, rayonSchema } from "./siswa.schema";

export const MAKS_BARIS = 1000;

export const barisImporSchema = z.object({
  nis: nisSchema,
  nama: namaSiswaSchema,
  rombel: namaRombelSchema,
  rayon: rayonSchema,
});
export const daftarImporSchema = z.array(barisImporSchema).min(1).max(MAKS_BARIS);

export type BarisImpor = z.infer<typeof barisImporSchema>;
export type Masalah = { baris: number; pesan: string };

const KOLOM = {
  nis: ["nis", "nis siswa", "nomor induk", "no induk", "nisn"],
  nama: ["nama", "nama siswa", "nama lengkap", "nama peserta didik", "siswa"],
  rombel: ["rombel", "kelas", "rombel kelas", "nama rombel", "nama kelas"],
  rayon: ["rayon", "rayon siswa", "asal rayon"],
};
type NamaKolom = keyof typeof KOLOM;
type Letak = Record<NamaKolom, number>;

/** Excel cuma menyimpan 15 digit pertama kalau NIS-nya dianggap angka. */
const digitHilang = (sel: unknown) => typeof sel === "number" && sel >= 1e15;

const teks = (sel: unknown) => (sel == null ? "" : String(sel).trim());

const judul = (sel: unknown) =>
  teks(sel)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Mencari baris judul di 15 baris pertama, karena sering ada kop di atasnya. */
function cariJudul(baris: unknown[][]): { indeks: number; letak: Letak } | null {
  for (const [indeks, sel] of baris.slice(0, 15).entries()) {
    const isi = sel.map(judul);
    const letak = Object.fromEntries(
      Object.entries(KOLOM).map(([nama, sebutan]) => [
        nama,
        // Urutan sebutan menentukan: NIS menang dari NISN kalau dua-duanya ada.
        sebutan.map((s) => isi.indexOf(s)).find((i) => i >= 0) ?? -1,
      ]),
    ) as Letak;
    if (letak.nis >= 0 && letak.nama >= 0) return { indeks, letak };
  }
  return null;
}

/**
 * Mengubah isi lembar Excel jadi daftar siswa. Baris yang salah tidak
 * menghentikan yang lain, tapi dilaporkan dengan nomor barisnya di Excel.
 */
export function bacaBarisSiswa(
  lembar: unknown[][],
  kelasBawaan = "",
): { siswa: BarisImpor[]; masalah: Masalah[] } {
  const kepala = cariJudul(lembar);
  if (!kepala) {
    return {
      siswa: [],
      masalah: [{ baris: 1, pesan: "Kolom NIS dan NAMA tidak ditemukan." }],
    };
  }

  const siswa: BarisImpor[] = [];
  const masalah: Masalah[] = [];
  const barisNis = new Map<string, number>();

  lembar.slice(kepala.indeks + 1).forEach((sel, i) => {
    const baris = kepala.indeks + i + 2;
    const ambil = (kolom: NamaKolom) => teks(sel[kepala.letak[kolom]]);
    if (sel.every((s) => teks(s) === "")) return;
    // Baris contoh dari template yang lupa dihapus.
    if (/^contoh nama siswa/i.test(ambil("nama"))) return;

    if (digitHilang(sel[kepala.letak.nis])) {
      masalah.push({
        baris,
        pesan: "NIS sepanjang ini dibulatkan Excel. Ubah format selnya jadi Teks, lalu ketik ulang.",
      });
      return;
    }

    const hasil = barisImporSchema.safeParse({
      nis: ambil("nis").replace(/\s+/g, ""),
      nama: ambil("nama"),
      rombel: ambil("rombel") || kelasBawaan,
      // Aplikasi lama menulis "-" kalau rayonnya kosong.
      rayon: ambil("rayon") === "-" ? "" : ambil("rayon"),
    });
    if (!hasil.success) {
      masalah.push({ baris, pesan: hasil.error.issues[0].message });
      return;
    }

    const kembar = barisNis.get(hasil.data.nis);
    if (kembar) {
      masalah.push({
        baris,
        pesan: `NIS ${hasil.data.nis} sama dengan baris ${kembar}.`,
      });
      return;
    }
    barisNis.set(hasil.data.nis, baris);
    siswa.push(hasil.data);
  });

  if (siswa.length > MAKS_BARIS) {
    return {
      siswa: [],
      masalah: [
        {
          baris: 1,
          pesan: `Isinya ${siswa.length} siswa, paling banyak ${MAKS_BARIS} sekali impor. Bagi jadi beberapa berkas.`,
        },
      ],
    };
  }
  return { siswa, masalah };
}

export type StatusBaris = "baru" | "berubah" | "sama";
export type BarisPratinjau = BarisImpor & {
  status: StatusBaris;
  /** Contoh: "pindah dari XI PPLG 1". Kosong kalau tidak berubah. */
  perubahan: string;
};

type SiswaLama = { nama: string; rombel: string; rayon: string };

export function bandingkan(
  baru: BarisImpor,
  lama: SiswaLama | undefined,
): BarisPratinjau {
  if (!lama) return { ...baru, status: "baru", perubahan: "" };

  const perubahan: string[] = [];
  if (kunciRombel(baru.rombel) !== kunciRombel(lama.rombel)) {
    perubahan.push(`pindah dari ${lama.rombel || "kelas yang sudah dihapus"}`);
  }
  if (baru.nama !== lama.nama) perubahan.push(`nama dari ${lama.nama}`);
  // Rayon kosong di Excel berarti tidak diisi, bukan minta dihapus.
  const rayon = baru.rayon || lama.rayon;
  if (rayon !== lama.rayon) {
    perubahan.push(`rayon dari ${lama.rayon || "kosong"}`);
  }
  return {
    ...baru,
    rayon,
    status: perubahan.length > 0 ? "berubah" : "sama",
    perubahan: perubahan.join(", "),
  };
}
