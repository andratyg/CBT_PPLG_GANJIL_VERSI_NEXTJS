import { describe, expect, it } from "vitest";

import { bacaBarisSiswa, bandingkan, MAKS_BARIS } from "@/features/siswa/impor";

const KEPALA = ["NIS", "NAMA", "ROMBEL", "RAYON"];

describe("bacaBarisSiswa", () => {
  it("menerima NIS berupa angka maupun teks dan merapikan spasi", () => {
    expect(
      bacaBarisSiswa([
        KEPALA,
        [10000001, " Ani   Contoh ", "XI  PPLG 1", "Ciawi 1"],
        ["0012345", "Budi", "XI PPLG 1", null],
      ]),
    ).toEqual({
      siswa: [
        { nis: "10000001", nama: "Ani Contoh", rombel: "XI PPLG 1", rayon: "Ciawi 1" },
        { nis: "0012345", nama: "Budi", rombel: "XI PPLG 1", rayon: "" },
      ],
      masalah: [],
    });
  });

  it("menemukan judul di bawah kop, dengan urutan dan nama kolom lain", () => {
    const { siswa } = bacaBarisSiswa([
      ["SMK CONTOH", null, null, null, null],
      [],
      ["No.", "Kelas", "NISN", "Nama Lengkap", "N I S", "NIS"],
      [1, "XI A", "0061234567", "Ani", "x", 10000001],
    ]);
    expect(siswa).toEqual([
      { nis: "10000001", nama: "Ani", rombel: "XI A", rayon: "" },
    ]);
  });

  it("melaporkan baris yang salah dengan nomor baris Excel, sisanya tetap jalan", () => {
    const { siswa, masalah } = bacaBarisSiswa([
      KEPALA,
      ["abc", "Salah", "XI A", ""],
      [null, null, null, null],
      ["10000001", "Ani", "XI A", ""],
      ["10000002", "", "XI A", ""],
      ["10000001", "Kembar", "XI A", ""],
      ["10000003", "Tanpa Kelas", "", ""],
    ]);
    expect(siswa.map((s) => s.nis)).toEqual(["10000001"]);
    expect(masalah).toEqual([
      { baris: 2, pesan: "NIS harus angka, 4 sampai 20 digit." },
      { baris: 5, pesan: "Nama siswa belum diisi." },
      { baris: 6, pesan: "NIS 10000001 sama dengan baris 4." },
      { baris: 7, pesan: "Nama kelas belum diisi." },
    ]);
  });

  it("menolak NIS panjang yang digitnya sudah dibulatkan Excel", () => {
    const { siswa, masalah } = bacaBarisSiswa([
      ["NIS", "NAMA", "ROMBEL"],
      [999_999_999_999_999, "Ani", "XI A"],
      [1234567890123456, "Budi", "XI A"],
      ["1234567890123456", "Cici", "XI A"],
    ]);
    expect(siswa.map((s) => s.nis)).toEqual(["999999999999999", "1234567890123456"]);
    expect(masalah).toEqual([{ baris: 3, pesan: expect.stringContaining("Teks") }]);
  });

  it("memakai kelas bawaan kalau kolom rombel kosong atau tidak ada", () => {
    expect(
      bacaBarisSiswa([["NIS", "NAMA"], ["10000001", "Ani"]], "XI B").siswa[0].rombel,
    ).toBe("XI B");
  });

  it("melewati baris contoh dari template", () => {
    expect(
      bacaBarisSiswa([KEPALA, ["10000001", "Contoh Nama Siswa 1", "XI A", ""]]),
    ).toEqual({ siswa: [], masalah: [] });
  });

  it("menolak lembar tanpa kolom NIS dan berkas yang terlalu besar", () => {
    expect(bacaBarisSiswa([["Nama"], ["Ani"]]).masalah[0].pesan).toMatch(/tidak ditemukan/);
    const banyak = Array.from({ length: MAKS_BARIS + 1 }, (_, i) => [
      String(10000 + i),
      "Ani",
      "XI A",
      "",
    ]);
    const hasil = bacaBarisSiswa([KEPALA, ...banyak]);
    expect(hasil.siswa).toEqual([]);
    expect(hasil.masalah[0].pesan).toMatch(/paling banyak 1000/);
  });
});

describe("bandingkan", () => {
  const baru = { nis: "10000001", nama: "Ani", rombel: "XI B", rayon: "" };

  it("membedakan baru, berubah, dan sama", () => {
    expect(bandingkan(baru, undefined).status).toBe("baru");
    expect(
      bandingkan(baru, { nama: "Ani", rombel: "xi b", rayon: "" }).status,
    ).toBe("sama");
    expect(bandingkan(baru, { nama: "Any", rombel: "XI A", rayon: "" })).toMatchObject({
      status: "berubah",
      perubahan: "pindah dari XI A, nama dari Any",
    });
  });

  it("rayon kosong di Excel tidak menghapus rayon lama", () => {
    expect(
      bandingkan(baru, { nama: "Ani", rombel: "XI B", rayon: "Ciawi 1" }),
    ).toMatchObject({ status: "sama", rayon: "Ciawi 1" });
  });
});
