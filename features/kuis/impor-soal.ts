import { HURUF, MAKS_SOAL, soalSchema, type Soal } from "./soal.schema";

// Urutan kolom sama dengan template aplikasi lama, jadi berkas soal lama
// bisa langsung dipakai.
const JUMLAH_KOLOM = 8;

const teks = (sel: unknown) => (sel == null ? "" : String(sel).trim());

function bacaJenis(mentah: string, pilihan: string[]): Soal["jenis"] | null {
  const jenis = mentah.toLowerCase().replace(/[\s_-]+/g, "");
  if (["pg", "pilihanganda", "pilgan", "multiplechoice"].includes(jenis)) return "pg";
  if (["esai", "essay", "esay", "uraian", "isian"].includes(jenis)) return "esai";
  if (jenis !== "") return null;
  return pilihan.some((p) => p !== "") ? "pg" : "esai";
}

/** Menerima "b", "B.", "(B)", dan "Pilihan B". */
const bacaKunci = (mentah: string) =>
  mentah.toUpperCase().replace(/^PILIHAN\s+/, "").replace(/[\s.()]/g, "");

/**
 * Semua atau tidak sama sekali: kalau ada satu baris yang salah, tidak ada
 * soal yang masuk, supaya impor ulang tidak menggandakan soal.
 */
export function bacaBarisSoal(
  lembar: unknown[][],
  buatId: () => string,
): { soal: Soal[]; galat: string[] } {
  const soal: Soal[] = [];
  const galat: string[] = [];

  lembar.forEach((mentah, i) => {
    const nomor = i + 1;
    const sel = Array.from({ length: JUMLAH_KOLOM }, (_, k) => mentah[k]);
    const [jenisMentah, pertanyaan, a, b, c, d, kunci, bobot] = sel.map(teks);
    if (sel.every((s) => teks(s) === "")) return;
    if (
      i === 0 &&
      (jenisMentah.toLowerCase() === "jenis" || pertanyaan.toLowerCase() === "pertanyaan")
    ) {
      return;
    }
    if (sel.some((s) => s instanceof Date)) {
      galat.push(
        `Baris ${nomor}: ada isian yang diubah Excel jadi tanggal. Ubah format selnya jadi Teks, lalu ketik ulang.`,
      );
      return;
    }

    const jenis = bacaJenis(jenisMentah, [a, b, c, d]);
    if (!jenis) {
      galat.push(`Baris ${nomor}: jenis "${jenisMentah}" tidak dikenal. Isi PG atau Esai.`);
      return;
    }

    const hasil = soalSchema.safeParse({
      id: buatId(),
      jenis,
      pertanyaan,
      bobot: bobot === "" ? null : Number(bobot),
      ...(jenis === "pg" && {
        pilihan: Object.fromEntries(HURUF.map((h, k) => [h, [a, b, c, d][k]])),
        kunci: bacaKunci(kunci),
      }),
    });
    if (hasil.success) soal.push(hasil.data);
    else galat.push(...hasil.error.issues.map((m) => `Baris ${nomor}: ${m.message}`));
  });

  if (soal.length === 0 && galat.length === 0) {
    galat.push('Tidak ada soal di berkas ini. Isi mulai baris 2 di lembar "Soal".');
  }
  if (soal.length > MAKS_SOAL) {
    galat.push(`Isinya ${soal.length} soal, paling banyak ${MAKS_SOAL}.`);
  }
  return galat.length > 0 ? { soal: [], galat } : { soal, galat };
}
