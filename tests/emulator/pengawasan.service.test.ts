import { Timestamp } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it } from "vitest";

import type { SiswaMasuk } from "@/features/akses-siswa/akses.schema";
import type { Pengguna } from "@/features/auth/auth.schema";
import {
  bacaCadangan,
  databaseKosong,
  pulihkan,
  tulisCadangan,
} from "@/features/cadangan/cadangan.service";
import type { Kuis, PengaturanKuis } from "@/features/kuis/kuis.schema";
import { aturBuka, buatKuis, kuisUntukSiswa } from "@/features/kuis/kuis.service";
import type { Soal } from "@/features/kuis/soal.schema";
import { simpanSoal } from "@/features/kuis/soal.service";
import {
  catatPemakaian,
  perkiraanHariItu,
} from "@/features/pemakaian/pemakaian.service";
import {
  bukaLagi,
  hentikanYangMencapaiBatas,
  izinkanPindah,
  paksaKumpul,
  simpanNilaiEsai,
} from "@/features/pengerjaan/pengawasan.service";
import type { JenisPelanggaran } from "@/features/pengerjaan/pengerjaan.schema";
import {
  ambilSesi,
  esaiBerikutnya,
  kumpulkan,
  mulaiSesi,
  semuaSesi,
  sesiTerakhir,
  simpanJawaban,
} from "@/features/pengerjaan/sesi.service";
import { imporSiswa } from "@/features/siswa/impor.service";
import { daftarRombel } from "@/features/rombel/rombel.service";
import { db } from "@/lib/firebase-admin";

import { kosongkanFirestore } from "./bantuan";

const guru: Pengguna = { uid: "g1", nama: "Bu Tes", email: "g1@contoh.test", peran: "guru" };
const siswa = (nis: string): SiswaMasuk => ({
  nis,
  nama: `Siswa ${nis}`,
  rombelId: "k1",
  versiKode: 1,
  wajibGanti: false,
});
const ani = siswa("10000001");
const budi = siswa("10000002");
const SOAL: Soal[] = [
  {
    id: "pilihan1",
    jenis: "pg",
    pertanyaan: "?",
    pilihan: { A: "a", B: "b", C: "c", D: "d" },
    kunci: "A",
    bobot: null,
  },
  { id: "esai0001", jenis: "esai", pertanyaan: "Jelaskan", bobot: null },
];
const JAWABAN = { pilihan1: "A", esai0001: "Begini" };
const MENIT = 60_000;

beforeEach(kosongkanFirestore);

async function ujian(ubahan: Partial<PengaturanKuis> = {}): Promise<Kuis> {
  const id = await buatKuis(
    {
      judul: "UTS",
      tipe: "ujian",
      rombelIds: ["k1"],
      durasiMenit: 60,
      kkm: 75,
      mulaiPada: null,
      selesaiPada: null,
      acakSoal: false,
      tampilkanNilai: true,
      antiContek: true,
      maksPelanggaran: 3,
      ...ubahan,
    },
    guru,
    SOAL,
  );
  await aturBuka(id, true);
  return (await kuisUntukSiswa(id))!;
}
async function mulai(kuis: Kuis, oleh = ani, kunci: string | null = null) {
  const hasil = await mulaiSesi(kuis, oleh, kunci);
  if (hasil.selesai) throw new Error("sudah selesai");
  return hasil;
}
const dok = (kuis: Kuis, sesiId: string) => db().doc(`kuis/${kuis.id}/sesi/${sesiId}`);
const catatan = async () =>
  (await db().collection("catatanGuru").get()).docs.map((d) => d.get("aksi")).sort();

describe("pelanggaran", () => {
  const lapor = (
    kuis: Kuis,
    { sesiId, kunci }: { sesiId: string; kunci: string },
    jenis: JenisPelanggaran[],
    dasar: number,
    urut = 1,
  ) => simpanJawaban(kuis.id, sesiId, kunci, { jawaban: JAWABAN, urut }, { jenis, dasar });

  it("dicatat, dan di batasnya ujian langsung ditutup dengan jawaban terakhir", async () => {
    const kuis = await ujian();
    const sesi = await mulai(kuis);
    expect(await lapor(kuis, sesi, ["pindah-tab"], 0)).toMatchObject({
      selesai: false,
      pelanggaran: 1,
    });
    expect(await lapor(kuis, sesi, ["cetak", "salin-tempel"], 1, 2)).toMatchObject({
      selesai: true,
      pelanggaran: 3,
    });
    expect(await sesiTerakhir(kuis.id, ani.nis)).toMatchObject({
      status: "selesai",
      jawaban: JAWABAN,
      hasil: { nilai: 50, menungguEsai: true },
      dihentikan: { oleh: "pelanggaran" },
      pelanggaran: [{ jenis: "pindah-tab" }, { jenis: "cetak" }, { jenis: "salin-tempel" }],
    });
    expect(await mulaiSesi(kuis, ani, sesi.kunci)).toEqual({ selesai: true });
  });

  it("laporan yang terkirim dua kali dihitung sekali", async () => {
    const kuis = await ujian();
    const sesi = await mulai(kuis);
    for (let i = 0; i < 3; i++) await lapor(kuis, sesi, ["cetak"], 0);
    expect((await sesiTerakhir(kuis.id, ani.nis))!.pelanggaran).toHaveLength(1);
  });

  it("batas 0 cuma mencatat, dan tanpa anti-contek diabaikan", async () => {
    const longgar = await ujian({ maksPelanggaran: 0 });
    const sesi = await mulai(longgar);
    for (let i = 0; i < 5; i++) await lapor(longgar, sesi, ["cetak"], i);
    expect(await sesiTerakhir(longgar.id, ani.nis)).toMatchObject({ status: "mengerjakan" });
    expect((await sesiTerakhir(longgar.id, ani.nis))!.pelanggaran).toHaveLength(5);

    const mati = await ujian({ antiContek: false });
    const lain = await mulai(mati);
    expect(await lapor(mati, lain, ["cetak", "cetak", "cetak"], 0)).toMatchObject({
      selesai: false,
      pelanggaran: 0,
    });
  });
});

describe("tindakan guru", () => {
  it("paksa kumpul: waktunya habis, dan jawaban terakhir masih diterima", async () => {
    const kuis = await ujian();
    const { sesiId, kunci } = await mulai(kuis);
    expect(await paksaKumpul(kuis, sesiId, guru)).toBe(ani.nama);
    await expect(paksaKumpul(kuis, sesiId, guru)).rejects.toThrow(/Sudah dihentikan/);
    expect(
      await simpanJawaban(kuis.id, sesiId, kunci, { jawaban: {}, urut: 5 }),
    ).toMatchObject({ selesai: false, sisaDetik: 0 });

    // 80 detik kemudian browser siswa baru tahu dan mengumpulkan.
    await dok(kuis, sesiId).update({ batasPada: Timestamp.fromMillis(Date.now() - 80_000) });
    expect((await semuaSesi(kuis.id))[0].status).toBe("mengerjakan");
    await kumpulkan(kuis.id, sesiId, kunci, { jawaban: JAWABAN, urut: 6 });
    expect(await sesiTerakhir(kuis.id, ani.nis)).toMatchObject({
      status: "selesai",
      jawaban: JAWABAN,
      dihentikan: { oleh: "guru" },
    });
    await expect(paksaKumpul(kuis, sesiId, guru)).rejects.toThrow(/sudah mengumpulkan/);
    expect(await catatan()).toEqual(["paksa-kumpul"]);
  });

  it("paksa kumpul tetap dinilai walau browser siswa mati", async () => {
    const kuis = await ujian();
    const { sesiId, kunci } = await mulai(kuis);
    await simpanJawaban(kuis.id, sesiId, kunci, { jawaban: JAWABAN, urut: 1 });
    await paksaKumpul(kuis, sesiId, guru);
    await dok(kuis, sesiId).update({ batasPada: Timestamp.fromMillis(Date.now() - 91_000) });
    expect(await semuaSesi(kuis.id)).toMatchObject([{ status: "selesai", hasil: { benar: 1 } }]);
  });

  it("izin pindah: perangkat lama lepas, yang baru langsung bisa lanjut", async () => {
    const kuis = await ujian();
    const lama = await mulai(kuis);
    await simpanJawaban(kuis.id, lama.sesiId, lama.kunci, { jawaban: JAWABAN, urut: 1 });
    await expect(mulai(kuis)).rejects.toThrow(/perangkat lain/);
    await izinkanPindah(kuis, lama.sesiId, guru);
    const baru = await mulai(kuis);
    expect(baru.sesiId).toBe(lama.sesiId);
    expect(await ambilSesi(kuis.id, lama.sesiId, lama.kunci)).toBeNull();
    expect((await ambilSesi(kuis.id, baru.sesiId, baru.kunci))!.jawaban).toEqual(JAWABAN);
    await expect(mulai(kuis)).rejects.toThrow(/perangkat lain/);
  });

  it("buka lagi: sisa waktu kembali, jawaban tetap, pelanggaran dari nol", async () => {
    const kuis = await ujian({ maksPelanggaran: 1 });
    const { sesiId, kunci } = await mulai(kuis);
    await dok(kuis, sesiId).update({
      batasPada: Timestamp.fromMillis(Date.now() + 10 * MENIT),
    });
    const kiriman = { jawaban: JAWABAN, urut: 4 };
    await simpanJawaban(kuis.id, sesiId, kunci, kiriman, { jenis: ["cetak"], dasar: 0 });
    // Guru baru sempat membuka lagi jauh sesudahnya.
    await dok(kuis, sesiId).update({ batasPada: Timestamp.fromMillis(Date.now() - 1) });
    await bukaLagi(kuis, sesiId, guru);

    const lanjut = await mulai(kuis);
    const sesi = (await ambilSesi(kuis.id, sesiId, lanjut.kunci))!;
    expect(sesi).toMatchObject({
      status: "mengerjakan",
      babak: 1,
      jawaban: JAWABAN,
      pelanggaran: [],
      hasil: null,
      dihentikan: null,
    });
    const sisa = sesi.batasPada.getTime() - Date.now();
    expect(sisa).toBeGreaterThan(9 * MENIT);
    expect(sisa).toBeLessThanOrEqual(10 * MENIT);
    await expect(bukaLagi(kuis, sesiId, guru)).rejects.toThrow(/yang dihentikan/);
  });

  it("buka lagi tidak melewati jadwal, dan yang kumpul sendiri tidak bisa dibuka", async () => {
    const selesaiPada = new Date(Date.now() + 5 * MENIT);
    const kuis = await ujian({ selesaiPada });
    const { sesiId, kunci } = await mulai(kuis);
    await paksaKumpul(kuis, sesiId, guru);
    await expect(
      bukaLagi({ ...kuis, selesaiPada: new Date(Date.now() - 1) }, sesiId, guru),
    ).rejects.toThrow(/Jadwal/);
    await bukaLagi(kuis, sesiId, guru);
    const sesi = (await sesiTerakhir(kuis.id, ani.nis))!;
    expect(sesi.batasPada.getTime()).toBeLessThanOrEqual(selesaiPada.getTime());

    const lagi = await mulai(kuis);
    await expect(
      kumpulkan(kuis.id, sesiId, kunci, { jawaban: {}, urut: 0 }),
    ).resolves.toBe(false);
    await kumpulkan(kuis.id, sesiId, lagi.kunci, { jawaban: {}, urut: 0 });
    await expect(bukaLagi(kuis, sesiId, guru)).rejects.toThrow(/yang dihentikan/);
  });
});

describe("batas pelanggaran diturunkan selagi ujian jalan", () => {
  const langgar = async (kuis: Kuis, oleh: SiswaMasuk, jumlah: number) => {
    const sesi = await mulai(kuis, oleh);
    const jenis = Array<JenisPelanggaran>(jumlah).fill("pindah-tab");
    const isi = { jawaban: {}, urut: 1 };
    await simpanJawaban(kuis.id, sesi.sesiId, sesi.kunci, isi, { jenis, dasar: 0 });
    return sesi;
  };

  it("yang sudah mencapainya dihentikan, dan jawaban terakhirnya masih masuk", async () => {
    const kuis = await ujian({ maksPelanggaran: 5 });
    const { sesiId, kunci } = await langgar(kuis, ani, 3);
    await langgar(kuis, budi, 2);

    expect(await hentikanYangMencapaiBatas({ ...kuis, maksPelanggaran: 3 })).toBe(1);
    expect(
      await simpanJawaban(kuis.id, sesiId, kunci, { jawaban: {}, urut: 2 }),
    ).toMatchObject({ sisaDetik: 0 });
    await kumpulkan(kuis.id, sesiId, kunci, { jawaban: JAWABAN, urut: 3 });
    expect(await sesiTerakhir(kuis.id, ani.nis)).toMatchObject({
      status: "selesai",
      jawaban: JAWABAN,
      dihentikan: { oleh: "pelanggaran" },
    });
    expect(await sesiTerakhir(kuis.id, budi.nis)).toMatchObject({
      status: "mengerjakan",
      dihentikan: null,
    });
    // Disimpan lagi tanpa perubahan tidak mengusik siapa pun.
    expect(await hentikanYangMencapaiBatas({ ...kuis, maksPelanggaran: 3 })).toBe(0);
  });

  it("batas 0 atau tanpa anti-contek tidak menghentikan siapa pun", async () => {
    const kuis = await ujian({ maksPelanggaran: 5 });
    await langgar(kuis, ani, 3);
    expect(await hentikanYangMencapaiBatas({ ...kuis, maksPelanggaran: 0 })).toBe(0);
    expect(
      await hentikanYangMencapaiBatas({ ...kuis, maksPelanggaran: 1, antiContek: false }),
    ).toBe(0);
    expect(await sesiTerakhir(kuis.id, ani.nis)).toMatchObject({ dihentikan: null });
  });
});

describe("nilai esai", () => {
  async function terkumpul(kuis: Kuis, oleh: SiswaMasuk, jawaban: Record<string, string>) {
    const { sesiId, kunci } = await mulai(kuis, oleh);
    await kumpulkan(kuis.id, sesiId, kunci, { jawaban, urut: 1 });
    return sesiId;
  }

  it("masuk ke nilai akhir, bisa diubah, dan bertahan waktu kunci diperbaiki", async () => {
    const kuis = await ujian();
    const sesiId = await terkumpul(kuis, ani, JAWABAN);
    const hasil = async () => (await sesiTerakhir(kuis.id, ani.nis))!.hasil;
    await simpanNilaiEsai(kuis, sesiId, { esai0001: 80, asing000: 100, pilihan1: 100 }, guru);
    expect(await hasil()).toMatchObject({ nilai: 90, menungguEsai: false });
    await simpanNilaiEsai(kuis, sesiId, { esai0001: 0 }, guru);
    expect(await hasil()).toMatchObject({ nilai: 50, menungguEsai: false });
    await simpanNilaiEsai(kuis, sesiId, { esai0001: 60 }, guru);

    await simpanSoal(kuis.id, [{ ...SOAL[0], kunci: "B" } as Soal, SOAL[1]], guru);
    expect(await hasil()).toMatchObject({ nilai: 30, menungguEsai: false });
    await simpanNilaiEsai(kuis, sesiId, {}, guru);
    expect(await hasil()).toMatchObject({ nilai: 0, menungguEsai: true });
  });

  it("menunjukkan siswa berikutnya, tanpa yang esainya kosong", async () => {
    const kuis = await ujian();
    const satu = await terkumpul(kuis, ani, JAWABAN);
    await terkumpul(kuis, budi, { pilihan1: "A" });
    const tiga = await terkumpul(kuis, siswa("10000003"), JAWABAN);
    expect((await esaiBerikutnya(kuis.id, ani.nis))?.id).toBe(tiga);
    await simpanNilaiEsai(kuis, tiga, { esai0001: 100 }, guru);
    expect(await esaiBerikutnya(kuis.id, ani.nis)).toBeNull();
    expect((await esaiBerikutnya(kuis.id, budi.nis))?.id).toBe(satu);
  });

  it("yang masih mengerjakan belum bisa dinilai", async () => {
    const kuis = await ujian();
    const { sesiId } = await mulai(kuis);
    await expect(simpanNilaiEsai(kuis, sesiId, {}, guru)).rejects.toThrow(/belum mengumpulkan/);
  });
});

describe("perkiraan jatah", () => {
  it("menjumlahkan ujian di hari yang sama, dan membuka ulang tidak dobel", async () => {
    await imporSiswa(
      ["10000001", "10000002"].map((nis) => ({ nis, nama: nis, rombel: "XI A", rayon: "" })),
      guru,
    );
    const rombelIds = [(await daftarRombel())[0].id];
    const satu = await ujian({ rombelIds, durasiMenit: 95 });
    const dua = await ujian({ rombelIds, durasiMenit: 45 });
    const lusa = await ujian({ rombelIds, mulaiPada: new Date(Date.now() + 48 * 60 * MENIT) });
    await catatPemakaian(satu);
    await catatPemakaian(satu);
    await catatPemakaian(lusa);
    expect(await perkiraanHariItu(satu)).toBe(200);
    expect(await perkiraanHariItu(dua)).toBe(300);
    expect(await perkiraanHariItu(lusa)).toBe(130);
  });
});

it("cadangan bisa dipulihkan utuh ke database kosong, tanpa kode siswa", async () => {
  await imporSiswa([{ nis: ani.nis, nama: "Ani", rombel: "XI A", rayon: "R1" }], guru);
  await db().doc(`siswa/${ani.nis}`).update({ kodeHash: "rahasia" });
  const kuis = await ujian();
  const { sesiId, kunci } = await mulai(kuis);
  await simpanJawaban(kuis.id, sesiId, kunci, { jawaban: JAWABAN, urut: 1 }, {
    jenis: ["cetak"],
    dasar: 0,
  });
  const sebelum = await db().doc(`kuis/${kuis.id}`).get();
  const sesiSebelum = await dok(kuis, sesiId).get();

  let teks = "";
  for await (const potongan of tulisCadangan()) teks += potongan;
  expect(teks).not.toContain("rahasia");
  expect(await databaseKosong()).toBe(false);
  await kosongkanFirestore();
  expect(await databaseKosong()).toBe(true);

  const { dokumen } = bacaCadangan(teks).data!;
  expect(await pulihkan(dokumen)).toBe(Object.keys(dokumen).length);
  expect((await db().doc(`kuis/${kuis.id}`).get()).data()).toEqual(sebelum.data());
  expect((await dok(kuis, sesiId).get()).data()).toEqual(sesiSebelum.data());
  expect((await db().doc(`siswa/${ani.nis}`).get()).data()).toMatchObject({
    nama: "Ani",
    kodeHash: null,
  });
  expect(bacaCadangan('{"versi":1,"dibuat":"","dokumen":{"lain/x":{}}}').success).toBe(false);
  expect(bacaCadangan(teks.slice(0, -20)).success).toBe(false);
});
