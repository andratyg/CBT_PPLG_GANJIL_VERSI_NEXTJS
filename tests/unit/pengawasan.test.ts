import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import { bongkar, kemas } from "@/features/cadangan/kemasan";
import { hariJatah, perkiraanTulisan } from "@/features/pemakaian/jatah";
import {
  statusPantau,
  terbaruPerSiswa,
  type SesiPantau,
} from "@/features/pengerjaan/pantauan";
import type { Sesi } from "@/features/pengerjaan/pengerjaan.schema";
import { barisRekap } from "@/features/pengerjaan/rekap-nilai";
import { ringkasPerSiswa } from "@/features/pengerjaan/ringkasan";
import { headerUnduhan } from "@/lib/unduhan";

const pantau: SesiPantau = {
  id: "1-1",
  nis: "1",
  nama: "Ani",
  percobaan: 1,
  selesai: false,
  batasPada: 1_000_000,
  tandaTerakhir: 500_000,
  terjawab: 0,
  pelanggaran: [],
  dihentikan: null,
};

describe("statusPantau", () => {
  it.each([
    ["belum-mulai", undefined, 0],
    ["mengerjakan", {}, 650_000],
    ["terputus", {}, 650_001],
    ["waktu-habis", {}, 1_000_000],
    ["dihentikan", { dihentikan: "guru" as const }, 1_000_000],
    ["selesai", { selesai: true, dihentikan: "pelanggaran" as const }, 600_000],
  ])("%s", (status, ubahan, kini) => {
    expect(statusPantau(ubahan && { ...pantau, ...ubahan }, kini)).toBe(status);
  });

  it("memakai percobaan terakhir tiap siswa", () => {
    const semua = [2, 3, 1].map((percobaan) => ({ ...pantau, percobaan }));
    expect(terbaruPerSiswa(semua).get("1")?.percobaan).toBe(3);
  });
});

describe("barisRekap", () => {
  const sesi = (nis: string, nilai: number | null, ubahan = {}): Sesi => ({
    id: `${nis}-1`,
    nis,
    nama: `Nama ${nis}`,
    rombelId: "k1",
    percobaan: 1,
    status: nilai === null ? "mengerjakan" : "selesai",
    mulaiPada: new Date(0),
    batasPada: new Date(1),
    dikumpulkanPada: null,
    jawaban: {},
    urut: 0,
    hasil:
      nilai === null
        ? null
        : { benar: 1, jumlahPg: 2, poin: 1, poinMaks: 2, nilai, menungguEsai: false },
    nilaiEsai: {},
    pelanggaran: [],
    babak: 0,
    dihentikan: null,
    ...ubahan,
  });

  it("memuat semua siswa di kelas, juga yang tidak ikut atau sudah dihapus", () => {
    const baris = barisRekap(
      { kkm: 75 },
      ringkasPerSiswa([sesi("0001", 75), sesi("0002", 74), sesi("0003", null), sesi("0009", 90)]),
      ["0004", "0003", "0002", "0001"].map((nis) => ({
        nis,
        nama: `Nama ${nis}`,
        rombelId: "k1",
        rayon: "R1",
      })),
      new Map([["k1", "XI A"]]),
    );
    expect(baris.map((b) => [b.nis, b.nilai, b.status])).toEqual([
      ["0001", 75, "Tuntas"],
      ["0002", 74, "Remedial"],
      ["0003", null, "Sedang mengerjakan"],
      ["0004", null, "Belum mengerjakan"],
      ["0009", 90, "Tuntas"],
    ]);
    expect(baris[0]).toMatchObject({ rombel: "XI A", rayon: "R1", benar: "1 dari 2" });
  });
});

describe("jatah harian", () => {
  it("36 siswa selama 90 menit sekitar 3.400 tulisan", () => {
    expect(perkiraanTulisan(36, 90)).toBe(3420);
  });
  it("harinya berganti jam 3 sore WIB", () => {
    expect(hariJatah(new Date("2027-01-11T14:59:00+07:00"))).toBe("2027-01-10");
    expect(hariJatah(new Date("2027-01-11T15:00:00+07:00"))).toBe("2027-01-11");
  });
});

it("cadangan mengembalikan waktu persis seperti semula", () => {
  const isi = {
    pada: Timestamp.fromMillis(1_700_000_000_123),
    daftar: [{ pada: Timestamp.fromMillis(5) }, null, "teks", 3, false],
  };
  expect(bongkar(JSON.parse(JSON.stringify(kemas(isi))))).toEqual(isi);
});

it("nama unduhan aman dari tanda kutip dan baris baru", () => {
  const { "Content-Disposition": nama } = headerUnduhan(
    'Nilai "UTS"\r\n/ Matématika.xlsx',
    "x/y",
  ) as Record<string, string>;
  expect(nama).toBe(
    `attachment; filename="Nilai UTS Mat_matika.xlsx"; filename*=UTF-8''Nilai%20UTS%20Mat%C3%A9matika.xlsx`,
  );
});
