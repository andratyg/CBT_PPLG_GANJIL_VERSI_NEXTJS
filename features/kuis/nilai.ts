import { createHash } from "node:crypto";

import { bobotSoal, HURUF, type Huruf, type Soal } from "./soal.schema";

export type Jawaban = Record<string, string>;
/** Nilai 0 sampai 100 dari guru, per soal esai. */
export type NilaiEsai = Record<string, number>;

export type Hasil = {
  benar: number;
  jumlahPg: number;
  poin: number;
  poinMaks: number;
  /** 0 sampai 100. Masih sementara selama menungguEsai. */
  nilai: number;
  /** Ada esai yang dijawab siswa tapi belum dinilai. */
  menungguEsai: boolean;
};

/** Esai yang tidak dijawab dihitung 0, jadi tidak perlu dinilai guru. */
export const esaiTerisi = (soal: Soal, jawaban: Jawaban) =>
  soal.jenis === "esai" && Boolean(jawaban[soal.id]?.trim());

export function hitungNilai(
  daftar: Soal[],
  jawaban: Jawaban,
  nilaiEsai: NilaiEsai = {},
): Hasil {
  const bobot = bobotSoal(daftar);
  let benar = 0;
  let jumlahPg = 0;
  // Seperseratus poin, supaya nilai esai tetap bilangan bulat. Pecahan biasa
  // bisa membuat 74,5 jadi 74,4999 lalu dibulatkan ke bawah.
  let perseratus = 0;
  let poinMaks = 0;
  let menungguEsai = false;

  daftar.forEach((soal, i) => {
    poinMaks += bobot[i];
    if (esaiTerisi(soal, jawaban)) {
      const nilai = nilaiEsai[soal.id];
      if (nilai === undefined) menungguEsai = true;
      else perseratus += bobot[i] * nilai;
    }
    if (soal.jenis !== "pg") return;
    jumlahPg += 1;
    if (jawaban[soal.id] === soal.kunci) {
      benar += 1;
      perseratus += bobot[i] * 100;
    }
  });

  return {
    benar,
    jumlahPg,
    poin: perseratus / 100,
    poinMaks,
    nilai: poinMaks > 0 ? Math.round(perseratus / poinMaks) : 0,
    menungguEsai,
  };
}

/** Bentuk soal yang boleh dilihat siswa: tanpa kunci dan bobot. */
export type SoalSiswa = {
  id: string;
  pertanyaan: string;
  /** null buat esai. `huruf` itu huruf aslinya, bukan urutan tampilnya. */
  pilihan: { huruf: Huruf; teks: string }[] | null;
};

const undian = (...bagian: string[]) =>
  createHash("sha256").update(bagian.join("|")).digest("hex");

const acak = <T>(daftar: readonly T[], kunci: (isi: T) => string): T[] =>
  daftar
    .map((isi) => ({ isi, nomor: undian(kunci(isi)) }))
    .sort((a, b) => (a.nomor < b.nomor ? -1 : 1))
    .map(({ isi }) => isi);

/** Urutannya tetap buat satu sesi, jadi sama lagi setelah halaman dimuat ulang. */
export function soalUntukSiswa(
  daftar: Soal[],
  sesiId: string,
  diacak: boolean,
): SoalSiswa[] {
  const urut = diacak ? acak(daftar, (s) => `${sesiId}|${s.id}`) : daftar;
  return urut.map((soal) => {
    if (soal.jenis === "esai") {
      return { id: soal.id, pertanyaan: soal.pertanyaan, pilihan: null };
    }
    const huruf = diacak
      ? acak(HURUF, (h) => `${sesiId}|${soal.id}|${h}`)
      : [...HURUF];
    return {
      id: soal.id,
      pertanyaan: soal.pertanyaan,
      pilihan: huruf.map((h) => ({ huruf: h, teks: soal.pilihan[h] })),
    };
  });
}
