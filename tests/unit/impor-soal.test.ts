import { describe, expect, it } from "vitest";

import { bacaBarisSoal } from "@/features/kuis/impor-soal";

const KEPALA = [
  "Jenis",
  "Pertanyaan",
  "Pilihan A",
  "Pilihan B",
  "Pilihan C",
  "Pilihan D",
  "Kunci",
  "Bobot",
];
const baca = (...baris: unknown[][]) => {
  let n = 0;
  return bacaBarisSoal([KEPALA, ...baris], () => String(n++).padStart(8, "0"));
};

describe("bacaBarisSoal", () => {
  it("membaca pilihan ganda dan esai", () => {
    expect(
      baca(["PG", "2 + 2?", 3, 4, 5, 6, "B", 10], ["Esai", "Jelaskan variabel", null]),
    ).toEqual({
      galat: [],
      soal: [
        {
          id: "00000000",
          jenis: "pg",
          pertanyaan: "2 + 2?",
          pilihan: { A: "3", B: "4", C: "5", D: "6" },
          kunci: "B",
          bobot: 10,
        },
        { id: "00000001", jenis: "esai", pertanyaan: "Jelaskan variabel", bobot: null },
      ],
    });
  });

  it.each(["b", " B ", "B.", "(B)", "Pilihan B"])("menerima kunci %j", (kunci) => {
    expect(baca(["PG", "x", 1, 2, 3, 4, kunci]).soal[0]).toMatchObject({ kunci: "B" });
  });

  it.each([
    ["Pilihan Ganda", "pg"],
    ["pilgan", "pg"],
    ["essay", "esai"],
    ["Uraian", "esai"],
    ["", "pg"],
  ])("mengenali jenis %j", (tulisan, jenis) => {
    expect(baca([tulisan, "x", 1, 2, 3, 4, "A"]).soal[0].jenis).toBe(jenis);
  });

  it("jenis kosong tanpa pilihan dianggap esai", () => {
    expect(baca(["", "Jelaskan"]).soal[0].jenis).toBe("esai");
  });

  it("satu baris salah membatalkan semuanya, dengan nomor baris Excel", () => {
    const { soal, galat } = baca(
      ["PG", "benar", 1, 2, 3, 4, "A"],
      [],
      ["PG", "", 1, "", 3, 4, "E", "2,5"],
      ["Isyarat", "x"],
      ["PG", "tanggal", new Date(0), 2, 3, 4, "A"],
    );
    expect(soal).toEqual([]);
    expect(galat).toEqual([
      "Baris 4: Pertanyaan belum diisi.",
      "Baris 4: Bobot harus angka 1 sampai 100.",
      "Baris 4: Pilihan B belum diisi.",
      "Baris 4: Kunci jawaban belum dipilih.",
      'Baris 5: jenis "Isyarat" tidak dikenal. Isi PG atau Esai.',
      expect.stringContaining("Baris 6: ada isian yang diubah Excel jadi tanggal"),
    ]);
  });

  it("berkas tanpa soal dan yang kebanyakan ditolak", () => {
    expect(baca().galat[0]).toMatch(/Tidak ada soal/);
    const banyak = Array.from({ length: 201 }, () => ["Esai", "x"]);
    expect(baca(...banyak)).toEqual({
      soal: [],
      galat: ["Isinya 201 soal, paling banyak 200."],
    });
  });
});
