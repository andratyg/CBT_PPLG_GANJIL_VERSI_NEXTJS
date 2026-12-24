import type { DocumentReference, Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { gantiKodePertama, masukSiswa } from "@/features/akses-siswa/akses.service";
import { aturBuka, buatKuis, koleksiKuis } from "@/features/kuis/kuis.service";
import { aturAktivasi, daftarRombel, buatRombel } from "@/features/rombel/rombel.service";
import { imporSiswa } from "@/features/siswa/impor.service";
import { db } from "@/lib/firebase-admin";
import { SOAL_CONTOH } from "@/tests/akun-contoh";

import { GURU, kosongkanFirestore, masukkanGuru } from "./bantuan";
import { jedaKiriman, nyalakanServer, Pengunjung, semuaAksi } from "./server";

// Berpura-pura jadi orang iseng lewat HTTP: siswa, guru lain, dan orang luar
// memakai semua tombol guru dan semua alamat yang bukan haknya.
const guru = new Pengunjung();
const guruLain = new Pengunjung();
const ani = new Pengunjung();
const budi = new Pengunjung();
const [ANI, BUDI] = ["01000001", "01000002"];
let matikan: () => Promise<void>;
let ujian: string;
let token: string;
let kelas: string;
let kelasKosong: string;

const form = (isi: Record<string, string>) => {
  const data = new FormData();
  for (const [nama, nilai] of Object.entries(isi)) data.append(nama, nilai);
  return data;
};

/** Seluruh isi database, supaya perubahan sekecil apa pun ketahuan. */
async function isiDatabase(): Promise<Record<string, unknown>> {
  const isi: Record<string, unknown> = {};
  const telusuri = async (induk: Firestore | DocumentReference) => {
    for (const koleksi of await induk.listCollections()) {
      for (const { ref, ...dokumen } of (await koleksi.get()).docs.map((d) => ({
        ref: d.ref,
        data: d.data(),
      }))) {
        isi[ref.path] = JSON.parse(JSON.stringify(dokumen.data));
        await telusuri(ref);
      }
    }
  };
  await telusuri(db());
  return isi;
}

const KUIS_BARU = {
  judul: "Diganti",
  tipe: "ujian",
  durasiMenit: "45",
  kkm: "10",
  mulaiPada: "",
  selesaiPada: "",
  maksPelanggaran: "5",
};

/** Isiannya benar semua: waktu dikirim pemiliknya sendiri, databasenya berubah. */
const aksiUjian = (): [string, ...unknown[]][] => [
  ["izinkanPindahPerangkat", ujian, `${ANI}-1`],
  ["paksaKumpulSiswa", ujian, `${ANI}-1`],
  ["bukaLagiUjian", ujian, `${ANI}-1`],
  ["nilaiEsaiSiswa", ujian, `${BUDI}-1`, null, form({ "esai-contoh03": "100" })],
  ["ubahUjian", ujian, null, form({ ...KUIS_BARU, rombelIds: kelas })],
  [
    "simpanDaftarSoal",
    ujian,
    SOAL_CONTOH.map((s) => (s.jenis === "pg" ? { ...s, kunci: "A" } : s)),
  ],
  ["gantiTokenUjian", ujian],
  ["bukaTutupUjian", ujian, false],
  ["duplikatUjian", ujian],
  ["hapusUjian", ujian],
];
const aksiGuru = (): [string, ...unknown[]][] => [
  ["tambahKelas", null, form({ nama: "XI Penyusup" })],
  ["ubahNamaKelas", kelas, null, form({ nama: "XI Diganti" })],
  ["hapusKelas", kelasKosong],
  ["aturAktivasiKelas", kelas, null, form({ lama: "tutup" })],
  ["tambahSiswaKeKelas", kelas, null, form({ nis: "01000009", nama: "X", rayon: "" })],
  ["ubahDataSiswa", ANI, null, form({ nama: "Diganti", rombelId: kelas, rayon: "" })],
  ["resetKodeSiswa", ANI],
  ["hapusDataSiswa", BUDI, kelas],
  [
    "simpanImpor",
    null,
    form({
      daftar: JSON.stringify([{ nis: "01000008", nama: "Y", rombel: "XI A", rayon: "" }]),
    }),
  ],
  ["tambahUjian", null, form({ ...KUIS_BARU, rombelIds: kelas })],
];
/** Tidak menulis apa pun, jadi yang diperiksa jawabannya. */
const aksiBaca = (): [string, ...unknown[]][] => [
  ["siapkanPantauan", ujian],
  ["periksaBerkas", null, form({})],
  ["bacaBerkasSoal", form({})],
];
const AKSI_UMUM = [
  "masukGuru",
  "keluarGuru",
  "masukSebagaiSiswa",
  "gantiKodeSiswa",
  "keluarSiswa",
  "pakaiToken",
  "mulaiUjian",
];

beforeAll(async () => {
  await kosongkanFirestore();
  await imporSiswa(
    [
      { nis: ANI, nama: "Ani Contoh", rombel: "XI A", rayon: "R1" },
      { nis: BUDI, nama: "Budi Contoh", rombel: "XI A", rayon: "R2" },
    ],
    GURU,
  );
  await buatRombel("XI Kosong");
  for (const { id, nama } of await daftarRombel()) {
    if (nama === "XI A") kelas = id;
    else kelasKosong = id;
  }
  await aturAktivasi(kelas, 60 * 60_000, GURU);
  for (const nis of [ANI, BUDI]) {
    await gantiKodePertama(await masukSiswa(nis, nis), "kucing7");
  }
  const uid = await masukkanGuru(guru, "korban@contoh.test");
  await masukkanGuru(guruLain, "iseng@contoh.test");
  ujian = await buatKuis(
    {
      judul: "UTS",
      tipe: "ujian",
      rombelIds: [kelas],
      durasiMenit: 60,
      kkm: 75,
      mulaiPada: null,
      selesaiPada: null,
      acakSoal: false,
      tampilkanNilai: false,
      antiContek: true,
      maksPelanggaran: 3,
    },
    { uid, nama: "Bu Alur", email: "", peran: "guru" },
    SOAL_CONTOH,
  );
  token = (await koleksiKuis().doc(ujian).get()).get("token");
  matikan = await nyalakanServer();
  for (const [siapa, nis] of [
    [ani, ANI],
    [budi, BUDI],
  ] as const) {
    await siapa.buka("/");
    await siapa.kirim("Masuk", { nis, kode: "kucing7" });
    expect(siapa.alamat).toBe("/siswa");
  }
});
afterAll(() => matikan?.());

/** Soal, kunci, atau token yang tidak boleh kelihatan. */
const RAHASIA = /Ibu kota Jawa Barat|Hasil dari 12|"kunci"|"bobot"|Kuncinya/;

describe("sebelum ujian dibuka", () => {
  it("yang dirahasiakan memang ada di halaman gurunya", async () => {
    await guru.buka(`/guru/ujian/${ujian}/soal`);
    for (const isi of [/Ibu kota Jawa Barat/, /"kunci"/, /"bobot"/]) {
      expect(guru.data).toMatch(isi);
    }
  });

  it("soalnya tidak bisa diintip siswa lewat alamat apa pun", async () => {
    for (const alamat of [
      `/siswa/token/${token}`,
      `/siswa/ujian/${ujian}`,
      `/siswa/ujian/${ujian}/hasil`,
      `/guru/ujian/${ujian}`,
      `/guru/ujian/${ujian}/soal`,
      `/guru/ujian/${ujian}/hasil/unduh`,
      `/guru/cadangan/unduh`,
    ]) {
      await ani.buka(alamat);
      expect(ani.data, alamat).not.toMatch(RAHASIA);
    }
    expect(await ani.aksi("mulaiUjian", token)).not.toMatch(RAHASIA);
    expect((await ani.api(`/api/ujian/${ujian}`, "PUT", { urut: 1, jawaban: {} })).status).toBe(409);
  });
});

describe("selagi ujian jalan", () => {
  beforeAll(async () => {
    await aturBuka(ujian, true);
    for (const siapa of [ani, budi]) {
      await siapa.buka(`/siswa/token/${token}`);
      await siapa.kirim("Mulai sekarang");
      expect(siapa.alamat).toBe(`/siswa/ujian/${ujian}`);
    }
    const kumpul = await budi.api(`/api/ujian/${ujian}/kumpul`, "POST", {
      urut: 1,
      jawaban: { contoh01: "B", contoh02: "A", contoh03: "esai" },
    });
    expect(kumpul.status).toBe(200);
  });

  it("daftar tombol yang dicoba di sini lengkap", () => {
    const dicoba = [...aksiUjian(), ...aksiGuru(), ...aksiBaca()].map(([nama]) => nama);
    expect([...dicoba, ...AKSI_UMUM].sort()).toEqual(semuaAksi());
  });

  it("orang luar dan siswa tidak bisa memakai satu pun tombol guru", async () => {
    const pemalsu = new Pengunjung();
    pemalsu.pasangCookie("aksara_guru", "palsu");
    // Cookie siswa dipasang di tempat cookie guru.
    const penyamar = new Pengunjung();
    penyamar.pasangCookie("aksara_guru", ani.isiCookie("aksara_siswa")!);

    const sebelum = await isiDatabase();
    for (const siapa of [new Pengunjung(), pemalsu, penyamar, ani]) {
      for (const [nama, ...isian] of [...aksiUjian(), ...aksiGuru(), ...aksiBaca()]) {
        expect(await siapa.aksi(nama, ...isian), nama).not.toMatch(/tiket|"ok":true/);
      }
    }
    expect(await isiDatabase()).toEqual(sebelum);
  });

  it("guru lain tidak bisa menyentuh ujian yang bukan miliknya", async () => {
    const sebelum = await isiDatabase();
    for (const [nama, ...isian] of [...aksiUjian(), aksiBaca()[0]]) {
      expect(await guruLain.aksi(nama, ...isian), nama).not.toMatch(/tiket|"ok":true/);
    }
    expect(await isiDatabase()).toEqual(sebelum);
    for (const akhiran of [
      "",
      "/soal",
      "/atur",
      "/pantau",
      "/hasil",
      `/hasil/${ANI}-1`,
      "/hasil/unduh",
    ]) {
      await guruLain.buka(`/guru/ujian/${ujian}${akhiran}`);
      expect(guruLain.status, akhiran).toBe(404);
      expect(guruLain.data, akhiran).not.toMatch(RAHASIA);
    }
  });

  it("siswa tidak bisa memakai sesi siswa lain", async () => {
    // Token di cookie ditandatangani, jadi mengganti NIS-nya merusaknya.
    const [isi, ttd] = ani.isiCookie("aksara_ujian")!.split(".");
    const palsu = Buffer.from(isi, "base64url").toString().replaceAll(ANI, BUDI);
    const pencuri = new Pengunjung();
    pencuri.pasangCookie("aksara_ujian", `${Buffer.from(palsu).toString("base64url")}.${ttd}`);
    const alamat = `/api/ujian/${ujian}`;
    expect((await pencuri.api(alamat, "PUT", { urut: 99, jawaban: {} })).status).toBe(409);
    // Cookie masuk siswa juga ditandatangani, tapi bukan cookie ujian.
    pencuri.pasangCookie("aksara_ujian", ani.isiCookie("aksara_siswa")!);
    expect((await pencuri.api(alamat, "PUT", { urut: 99, jawaban: {} })).status).toBe(409);
    // Cookie ujian Ani yang disalin ke Budi tidak membuka soalnya.
    const budiPalsu = new Pengunjung();
    budiPalsu.pasangCookie("aksara_siswa", budi.isiCookie("aksara_siswa")!);
    budiPalsu.pasangCookie("aksara_ujian", ani.isiCookie("aksara_ujian")!);
    await budiPalsu.buka(`/siswa/ujian/${ujian}`);
    expect(budiPalsu.alamat).toBe("/siswa");
  });

  it("siswa tidak bisa menitipkan nilai atau menghapus pelanggarannya", async () => {
    const lapor = (isi: object) =>
      ani.api(`/api/ujian/${ujian}/pelanggaran`, "POST", {
        urut: 1,
        jawaban: { contoh01: "A" },
        nilai: 100,
        hasil: { nilai: 100 },
        status: "selesai",
        pelanggaran: [],
        batasPada: "2099-01-01T00:00:00Z",
        ...isi,
      });
    const satu = await lapor({ dasar: 0, jenis: ["pindah-tab"] });
    expect(await satu.json()).toMatchObject({ pelanggaran: 1, selesai: false });
    await jedaKiriman();
    // `dasar` yang dikarang tidak mengurangi yang sudah tercatat.
    const dua = await lapor({ dasar: 0, jenis: ["pindah-tab"] });
    expect(await dua.json()).toMatchObject({ pelanggaran: 1 });
    await jedaKiriman();
    for (const ngawur of [{ dasar: -5, jenis: ["pindah-tab"] }, { dasar: 0, jenis: ["<b>"] }]) {
      expect((await lapor(ngawur)).status).toBe(400);
      await jedaKiriman();
    }
    const sesi = (await db().doc(`kuis/${ujian}/sesi/${ANI}-1`).get()).data()!;
    expect(sesi).toMatchObject({ status: "mengerjakan", hasil: null, jawaban: { contoh01: "A" } });
    expect(sesi.pelanggaran).toHaveLength(1);
    expect(sesi).not.toHaveProperty("nilai");
    expect(sesi.batasPada.toDate().getFullYear()).toBeLessThan(2099);
  });

  it("nilai yang dirahasiakan tidak ikut terkirim, juga lewat data halaman", async () => {
    await budi.buka(`/siswa/ujian/${ujian}/hasil`);
    expect(budi.teks).toContain("Nilainya diumumkan gurumu");
    expect(budi.data).not.toMatch(/"nilai"|"benar"|pilihan ganda benar/);
    expect(budi.data).not.toMatch(RAHASIA);
  });

  it("kiriman kumpul yang beruntun ditahan", async () => {
    const kumpul = () =>
      budi.api(`/api/ujian/${ujian}/kumpul`, "POST", { urut: 1, jawaban: {} });
    const status = (await Promise.all(Array.from({ length: 5 }, kumpul))).map((j) => j.status);
    expect(status.filter((s) => s === 429).length).toBeGreaterThanOrEqual(4);
  });

  // Paling akhir, karena datanya habis dihapus. Kalau salah satu isian di atas
  // ternyata salah, percobaan dari siswa ditolak karena isiannya, bukan haknya.
  it("tombol yang sama memang jalan buat pemiliknya", async () => {
    expect(await guru.aksi("siapkanPantauan", ujian)).toMatch(/tiket/);
    let sebelum = JSON.stringify(await isiDatabase());
    for (const [nama, ...isian] of [...aksiUjian(), ...aksiGuru()]) {
      const jawaban = await guru.aksi(nama, ...isian);
      const sesudah = JSON.stringify(await isiDatabase());
      expect(sesudah !== sebelum, `${nama}: ${jawaban.slice(0, 200)}`).toBe(true);
      sebelum = sesudah;
    }
  });
});
