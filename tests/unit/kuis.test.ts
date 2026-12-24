import { describe, expect, it } from "vitest";

import {
  HURUF_TOKEN,
  bacaFormKuis,
  statusAkses,
  tokenSchema,
} from "@/features/kuis/kuis.schema";
import { hitungNilai, soalUntukSiswa } from "@/features/kuis/nilai";
import { daftarSoalSchema, type Soal } from "@/features/kuis/soal.schema";
import { ringkasPerSiswa } from "@/features/pengerjaan/ringkasan";
import { isianWib } from "@/lib/waktu";

const pg = (id: string, kunci: "A" | "B" | "C" | "D", bobot: number | null = null): Soal => ({
  id,
  jenis: "pg",
  pertanyaan: `Tanya ${id}`,
  pilihan: { A: `a${id}`, B: `b${id}`, C: `c${id}`, D: `d${id}` },
  kunci,
  bobot,
});
const esai = (id: string, bobot: number | null = null): Soal => ({
  id,
  jenis: "esai",
  pertanyaan: "Jelaskan",
  bobot,
});

describe("hitungNilai", () => {
  it("membagi rata kalau bobot tidak diisi", () => {
    const soal = [pg("s1", "A"), pg("s2", "B"), pg("s3", "C")];
    expect(hitungNilai(soal, { s1: "A", s2: "B", s3: "D" })).toEqual({
      benar: 2,
      jumlahPg: 3,
      poin: 2,
      poinMaks: 3,
      nilai: 67,
      menungguEsai: false,
    });
    expect(hitungNilai(soal, {}).nilai).toBe(0);
    expect(hitungNilai(soal, { s1: "A", s2: "B", s3: "C" }).nilai).toBe(100);
  });

  it("memakai bobot kalau semua soal mengisinya, walau totalnya bukan 100", () => {
    const soal = [pg("s1", "A", 30), pg("s2", "B", 10)];
    expect(hitungNilai(soal, { s1: "A" }).nilai).toBe(75);
  });

  it("mengabaikan bobot yang cuma sebagian", () => {
    expect(hitungNilai([pg("s1", "A", 90), pg("s2", "B")], { s1: "A" }).nilai).toBe(50);
  });

  it("esai dinilai 0 sampai 100, lalu dikali bobotnya", () => {
    const soal = [pg("s1", "A", 40), esai("s2", 40), esai("s3", 20)];
    const jawaban = { s1: "A", s2: "isi", s3: "isi" };
    expect(hitungNilai(soal, jawaban, { s2: 50 })).toMatchObject({
      nilai: 60,
      menungguEsai: true,
    });
    expect(hitungNilai(soal, jawaban, { s2: 50, s3: 0 })).toMatchObject({
      nilai: 60,
      menungguEsai: false,
    });
  });
  it("pecahan nilai esai tidak menggeser pembulatan", () => {
    // 6 benar, ditambah 0,60 dan 0,85, dari 10 soal = 74,5. Dibulatkan jadi 75.
    const soal = [
      ...Array.from({ length: 8 }, (_, i) => pg(`s${i}`, "A")),
      esai("e1"),
      esai("e2"),
    ];
    const jawaban = Object.fromEntries(
      soal.map(({ id }, i) => [id, i === 6 || i === 7 ? "B" : "A"]),
    );
    expect(hitungNilai(soal, jawaban, { e1: 60, e2: 85 }).nilai).toBe(75);
    expect(hitungNilai(soal, jawaban, { e1: 59, e2: 85 }).nilai).toBe(74);
  });

  it("esai yang tidak dijawab bernilai 0 dan tidak menunggu guru", () => {
    const soal = [pg("s1", "A"), esai("s2")];
    expect(hitungNilai(soal, { s1: "A", s2: "  " }, { s2: 100 })).toMatchObject({
      nilai: 50,
      menungguEsai: false,
    });
  });
  it("esai belum dihitung, tapi bobotnya ikut jadi pembagi", () => {
    expect(hitungNilai([pg("s1", "A"), esai("s2")], { s1: "A", s2: "isi" })).toMatchObject({
      nilai: 50,
      jumlahPg: 1,
      menungguEsai: true,
    });
  });

  it("jawaban aneh atau buat soal lain tidak dihitung", () => {
    expect(hitungNilai([pg("s1", "A")], { s1: "a", lain: "A" }).benar).toBe(0);
  });
});

describe("soalUntukSiswa", () => {
  const soal = Array.from({ length: 12 }, (_, i) => pg(`s${i}`, "B", 5));

  it("tidak membocorkan kunci dan bobot", () => {
    for (const diacak of [true, false]) {
      const kiriman = JSON.stringify(soalUntukSiswa([...soal, esai("e1", 5)], "1-1", diacak));
      expect(kiriman).not.toMatch(/kunci|bobot/);
    }
  });

  it("urutannya tetap buat satu sesi dan beda antar siswa", () => {
    const urutan = (sesi: string) => soalUntukSiswa(soal, sesi, true);
    expect(urutan("111-1")).toEqual(urutan("111-1"));
    expect(urutan("111-1")).not.toEqual(urutan("222-1"));
    expect(urutan("111-1").map((s) => s.id).sort()).toEqual(soal.map((s) => s.id).sort());
  });

  it("huruf yang dikirim tetap huruf asli walau pilihannya diacak", () => {
    for (const s of soalUntukSiswa(soal, "111-1", true)) {
      for (const { huruf, teks } of s.pilihan!) {
        expect(teks).toBe(`${huruf.toLowerCase()}${s.id}`);
      }
    }
  });

  it("tidak mengubah urutan kalau acaknya mati", () => {
    expect(soalUntukSiswa(soal, "1-1", false).map((s) => s.id)).toEqual(soal.map((s) => s.id));
  });
});

describe("daftarSoalSchema", () => {
  const lengkap = { ...pg("aaaaaaa1", "A") };
  const pesan = (isi: unknown) => daftarSoalSchema.safeParse(isi).error?.issues[0];

  it("menunjuk soal dan bagian yang belum benar", () => {
    expect(pesan([lengkap, { ...lengkap, id: "aaaaaaa2", kunci: "" }])).toMatchObject({
      path: [1, "kunci"],
      message: "Kunci jawaban belum dipilih.",
    });
    expect(pesan([{ ...lengkap, bobot: Number("abc") }])?.message).toBe(
      "Bobot harus angka 1 sampai 100.",
    );
    expect(pesan([{ ...lengkap, bobot: 0 }])?.message).toBe("Bobot harus 1 sampai 100.");
    expect(pesan([lengkap, lengkap])?.message).toBe("Ada soal yang kembar.");
  });
});

describe("pengaturan ujian", () => {
  const form = (isi: Record<string, string | string[]> = {}) => {
    const data = new FormData();
    const semua = {
      judul: "UTS",
      tipe: "ujian",
      rombelIds: ["k1", "k2"],
      durasiMenit: "60",
      kkm: "75",
      mulaiPada: "",
      selesaiPada: "",
      maksPelanggaran: "3",
      ...isi,
    };
    for (const [nama, nilai] of Object.entries(semua)) {
      for (const n of [nilai].flat()) data.append(nama, n);
    }
    return data;
  };
  const pesan = (isi: Record<string, string | string[]>) =>
    bacaFormKuis(form(isi)).error?.issues[0].message;

  it("membaca jam sebagai WIB dan bisa menampilkannya lagi", () => {
    const hasil = bacaFormKuis(form({ mulaiPada: "2027-01-11T07:30" }));
    expect(hasil.data).toMatchObject({
      rombelIds: ["k1", "k2"],
      acakSoal: false,
      selesaiPada: null,
    });
    expect(hasil.data!.mulaiPada!.toISOString()).toBe("2027-01-11T00:30:00.000Z");
    expect(isianWib(hasil.data!.mulaiPada)).toBe("2027-01-11T07:30");
  });

  it("menolak isian yang tidak masuk akal", () => {
    expect(pesan({ rombelIds: [] })).toBe("Pilih minimal satu kelas.");
    expect(pesan({ durasiMenit: "0" })).toMatch(/1 sampai 300/);
    expect(pesan({ durasiMenit: "" })).toMatch(/1 sampai 300/);
    expect(pesan({ kkm: "101" })).toMatch(/0 sampai 100/);
    expect(pesan({ mulaiPada: "2027-13-40T99:99" })).toMatch(/belum benar/);
    expect(
      pesan({ mulaiPada: "2027-01-11T08:00", selesaiPada: "2027-01-11T08:00" }),
    ).toMatch(/sesudah waktu mulai/);
  });
});

describe("statusAkses", () => {
  const [mulaiPada, selesaiPada] = [new Date(1000), new Date(2000)];
  it.each([
    [{ dibuka: false, mulaiPada, selesaiPada }, 1500, "tutup"],
    [{ dibuka: true, mulaiPada, selesaiPada }, 999, "belum-mulai"],
    [{ dibuka: true, mulaiPada, selesaiPada }, 1000, "berjalan"],
    [{ dibuka: true, mulaiPada, selesaiPada }, 2000, "selesai"],
    [{ dibuka: true, mulaiPada: null, selesaiPada: null }, 0, "berjalan"],
  ])("%o pada %i: %s", (kuis, kini, status) => {
    expect(statusAkses(kuis, kini)).toBe(status);
  });
});

describe("token", () => {
  it("menerima huruf kecil, spasi, dan tanda hubung", () => {
    expect(tokenSchema.parse(" abc-2 d3")).toBe("ABC2D3");
    expect(tokenSchema.safeParse("ABC").success).toBe(false);
  });
  it("tidak memakai huruf yang mirip angka", () => {
    expect(HURUF_TOKEN).not.toMatch(/[O0I1L]/);
  });
});

describe("ringkasPerSiswa", () => {
  it("mengambil nilai terbaik dan mengurutkan nama", () => {
    const hasil = (nilai: number) => ({ ...hitungNilai([], {}), nilai });
    const budi = { nis: "2", nama: "Budi" };
    const ani = { nis: "1", nama: "Ani" };
    expect(
      ringkasPerSiswa([
        { ...budi, percobaan: 1, hasil: hasil(80) },
        { ...budi, percobaan: 2, hasil: hasil(60) },
        { ...budi, percobaan: 3, hasil: null },
        { ...ani, percobaan: 1, hasil: null },
        { ...ani, percobaan: 2, hasil: null },
      ]),
    ).toMatchObject([
      { jumlahPercobaan: 2, sesi: { nama: "Ani", percobaan: 2, hasil: null } },
      { jumlahPercobaan: 3, sesi: { nama: "Budi", percobaan: 1, hasil: { nilai: 80 } } },
    ]);
  });
});
