import { Timestamp } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it } from "vitest";

import type { SiswaMasuk } from "@/features/akses-siswa/akses.schema";
import type { Pengguna } from "@/features/auth/auth.schema";
import type { Kuis, PengaturanKuis } from "@/features/kuis/kuis.schema";
import {
  ambilKuis,
  ambilSoal,
  aturBuka,
  buatKuis,
  cariToken,
  daftarKuis,
  duplikatKuis,
  gantiToken,
  hapusKuis,
  kuisUntukSiswa,
} from "@/features/kuis/kuis.service";
import type { Soal } from "@/features/kuis/soal.schema";
import { simpanSoal } from "@/features/kuis/soal.service";
import {
  ambilSesi,
  kumpulkan,
  mulaiSesi,
  semuaSesi,
  sesiTerakhir,
  simpanJawaban,
} from "@/features/pengerjaan/sesi.service";
import { db } from "@/lib/firebase-admin";

import { kosongkanFirestore } from "./bantuan";

const guru: Pengguna = { uid: "g1", nama: "Bu Tes", email: "g1@contoh.test", peran: "guru" };
const guruLain: Pengguna = { ...guru, uid: "g2" };
const admin: Pengguna = { ...guru, uid: "a1", peran: "admin" };
const ani: SiswaMasuk = {
  nis: "10000001",
  nama: "Ani",
  rombelId: "k1",
  versiKode: 1,
  wajibGanti: false,
};
const pengaturan: PengaturanKuis = {
  judul: "UTS",
  tipe: "ujian",
  rombelIds: ["k1"],
  durasiMenit: 60,
  kkm: 75,
  mulaiPada: null,
  selesaiPada: null,
  acakSoal: true,
  tampilkanNilai: true,
  antiContek: false,
  maksPelanggaran: 3,
};
const SOAL: Soal[] = (["A", "B"] as const).map((kunci, i) => ({
  id: `soal000${i}`,
  jenis: "pg",
  pertanyaan: `Tanya ${i}`,
  pilihan: { A: "a", B: "b", C: "c", D: "d" },
  kunci,
  bobot: null,
}));
const BENAR = { soal0000: "A", soal0001: "B" };
const SETENGAH = { soal0000: "A", soal0001: "C" };

beforeEach(kosongkanFirestore);

async function ujianTerbuka(ubahan: Partial<PengaturanKuis> = {}): Promise<Kuis> {
  const id = await buatKuis({ ...pengaturan, ...ubahan }, guru, SOAL);
  await aturBuka(id, true);
  return (await kuisUntukSiswa(id))!;
}
async function mulai(kuis: Kuis, siswa = ani, kunci: string | null = null) {
  const hasil = await mulaiSesi(kuis, siswa, kunci);
  if (hasil.selesai) throw new Error("sudah selesai");
  return hasil;
}
const sesiDok = (kuis: Kuis, sesiId: string) => db().doc(`kuis/${kuis.id}/sesi/${sesiId}`);
/** Memundurkan batas waktu, pengganti menunggu sungguhan. */
const lewatkan = (kuis: Kuis, sesiId: string, detik: number) =>
  sesiDok(kuis, sesiId).update({
    batasPada: Timestamp.fromMillis(Date.now() - detik * 1000),
  });

describe("ujian milik guru", () => {
  it("guru lain tidak bisa melihatnya, admin bisa", async () => {
    const id = await buatKuis(pengaturan, guru, SOAL);
    expect(await ambilKuis(id, guru)).toMatchObject({ judul: "UTS", jumlahSoal: 2 });
    expect(await ambilKuis(id, guruLain)).toBeNull();
    expect(await daftarKuis(guruLain)).toEqual([]);
    expect(await daftarKuis(admin)).toHaveLength(1);
  });

  it("tidak bisa dibuka tanpa soal", async () => {
    const id = await buatKuis(pengaturan, guru);
    await expect(aturBuka(id, true)).rejects.toThrow(/Isi soalnya dulu/);
  });

  it("token lama mati begitu diganti", async () => {
    const kuis = await ujianTerbuka();
    const baru = await gantiToken(kuis.id);
    expect(await cariToken(kuis.token)).toBeNull();
    expect((await cariToken(baru))?.id).toBe(kuis.id);
  });

  it("salinannya punya token sendiri, soal yang sama, dan masih tertutup", async () => {
    const kuis = await ujianTerbuka({ selesaiPada: new Date(Date.now() + 1e6) });
    const id = await duplikatKuis(kuis, guruLain);
    const salinan = (await kuisUntukSiswa(id))!;
    expect(salinan).toMatchObject({
      judul: "UTS (salinan)",
      guruId: "g2",
      dibuka: false,
      selesaiPada: null,
      jumlahSoal: 2,
    });
    expect(salinan.token).not.toBe(kuis.token);
    expect(await ambilSoal(id)).toEqual(SOAL);
  });

  it("menghapus ikut membuang token, soal, dan jawaban", async () => {
    const kuis = await ujianTerbuka();
    await mulai(kuis);
    await hapusKuis(kuis, guru);
    expect(await cariToken(kuis.token)).toBeNull();
    expect((await db().collectionGroup("sesi").get()).empty).toBe(true);
    expect((await db().collectionGroup("isi").get()).empty).toBe(true);
  });
});

describe("mulai mengerjakan", () => {
  it.each([
    ["belum dibuka", { dibuka: false }, /belum dibuka/],
    ["belum jadwalnya", { mulaiPada: new Date(Date.now() + 1e6) }, /baru mulai/],
    ["jadwalnya lewat", { selesaiPada: new Date(Date.now() - 1000) }, /sudah berakhir/],
    ["bukan kelasnya", { rombelIds: ["k2"] }, /bukan buat kelasmu/],
  ])("ditolak kalau %s", async (_, ubahan, pesan) => {
    const kuis = await ujianTerbuka();
    await expect(mulaiSesi({ ...kuis, ...ubahan }, ani, null)).rejects.toThrow(pesan);
    expect(await semuaSesi(kuis.id)).toEqual([]);
  });

  it("batas waktunya yang lebih cepat antara durasi dan jadwal selesai", async () => {
    const selesaiPada = new Date(Date.now() + 10 * 60_000);
    const pendek = await ujianTerbuka({ selesaiPada });
    await mulai(pendek);
    expect((await sesiTerakhir(pendek.id, ani.nis))!.batasPada).toEqual(selesaiPada);

    const biasa = await ujianTerbuka();
    await mulai(biasa);
    const sesi = (await sesiTerakhir(biasa.id, ani.nis))!;
    expect(sesi.batasPada.getTime() - sesi.mulaiPada.getTime()).toBe(60 * 60_000);
  });

  it("dilanjutkan di browser yang sama tanpa menambah waktu", async () => {
    const kuis = await ujianTerbuka();
    const awal = await mulai(kuis);
    const { batasPada } = (await sesiTerakhir(kuis.id, ani.nis))!;
    // Guru sudah menutup, tapi yang sedang mengerjakan boleh lanjut.
    const lagi = await mulai({ ...kuis, dibuka: false }, ani, awal.kunci);
    expect(lagi).toEqual(awal);
    expect((await sesiTerakhir(kuis.id, ani.nis))!.batasPada).toEqual(batasPada);
  });

  it("perangkat kedua ditolak sampai yang pertama diam 150 detik", async () => {
    const kuis = await ujianTerbuka();
    const satu = await mulai(kuis);
    await simpanJawaban(kuis.id, satu.sesiId, satu.kunci, { urut: 1, jawaban: SETENGAH });
    await expect(mulaiSesi(kuis, ani, null)).rejects.toThrow(/perangkat lain/);

    await sesiDok(kuis, satu.sesiId).update({
      tandaTerakhir: Timestamp.fromMillis(Date.now() - 151_000),
    });
    const dua = await mulai(kuis);
    expect(dua.sesiId).toBe(satu.sesiId);
    expect((await ambilSesi(kuis.id, dua.sesiId, dua.kunci))!.jawaban).toEqual(SETENGAH);

    const kiriman = { urut: 9, jawaban: BENAR };
    expect(await ambilSesi(kuis.id, satu.sesiId, satu.kunci)).toBeNull();
    expect(await simpanJawaban(kuis.id, satu.sesiId, satu.kunci, kiriman)).toBeNull();
    expect(await kumpulkan(kuis.id, satu.sesiId, satu.kunci, kiriman)).toBe(false);
  });

  it("ujian cuma sekali, kuis latihan boleh diulang dari kosong", async () => {
    for (const tipe of ["ujian", "kuis"] as const) {
      const kuis = await ujianTerbuka({ tipe });
      const { sesiId, kunci } = await mulai(kuis);
      await kumpulkan(kuis.id, sesiId, kunci, { urut: 1, jawaban: BENAR });
      const lagi = await mulaiSesi(kuis, ani, kunci);
      if (tipe === "ujian") expect(lagi).toEqual({ selesai: true });
      else {
        expect(lagi).toMatchObject({ selesai: false, sesiId: `${ani.nis}-2` });
        expect((await sesiTerakhir(kuis.id, ani.nis))!.jawaban).toEqual({});
      }
    }
  });

  it("menekan Mulai dua kali tidak membuat dua sesi", async () => {
    const kuis = await ujianTerbuka();
    await Promise.allSettled([mulai(kuis), mulai(kuis)]);
    expect(await semuaSesi(kuis.id)).toHaveLength(1);
  });
});

describe("menyimpan dan mengumpulkan", () => {
  it("kiriman lama yang datang terlambat tidak menimpa yang baru", async () => {
    const kuis = await ujianTerbuka();
    const { sesiId, kunci } = await mulai(kuis);
    await simpanJawaban(kuis.id, sesiId, kunci, { urut: 5, jawaban: BENAR });
    const hasil = await simpanJawaban(kuis.id, sesiId, kunci, { urut: 3, jawaban: SETENGAH });
    expect(hasil!.sisaDetik).toBeGreaterThan(3500);
    expect((await sesiTerakhir(kuis.id, ani.nis))!.jawaban).toEqual(BENAR);
  });

  it("menilai waktu dikumpulkan, dan kumpul dua kali tidak mengubah apa pun", async () => {
    const kuis = await ujianTerbuka();
    const { sesiId, kunci } = await mulai(kuis);
    expect(await kumpulkan(kuis.id, sesiId, kunci, { urut: 2, jawaban: SETENGAH })).toBe(true);
    expect(await kumpulkan(kuis.id, sesiId, kunci, { urut: 3, jawaban: BENAR })).toBe(true);
    const sesi = (await sesiTerakhir(kuis.id, ani.nis))!;
    expect(sesi).toMatchObject({ status: "selesai", jawaban: SETENGAH });
    expect(sesi.hasil).toMatchObject({ benar: 1, nilai: 50 });
    expect(await simpanJawaban(kuis.id, sesiId, kunci, { urut: 9, jawaban: BENAR })).toMatchObject({
      selesai: true,
    });
    expect((await sesiTerakhir(kuis.id, ani.nis))!.jawaban).toEqual(SETENGAH);
  });

  it("terlambat 30 detik masih diterima, 90 detik memakai simpanan terakhir", async () => {
    for (const [detik, nilai] of [
      [30, 100],
      [90, 50],
    ]) {
      const kuis = await ujianTerbuka();
      const { sesiId, kunci } = await mulai(kuis);
      await simpanJawaban(kuis.id, sesiId, kunci, { urut: 1, jawaban: SETENGAH });
      await lewatkan(kuis, sesiId, detik);
      await simpanJawaban(kuis.id, sesiId, kunci, { urut: 2, jawaban: BENAR });
      await kumpulkan(kuis.id, sesiId, kunci, { urut: 2, jawaban: BENAR });
      expect((await sesiTerakhir(kuis.id, ani.nis))!.hasil!.nilai).toBe(nilai);
    }
  });

  it("siswa yang tidak pernah kembali tetap dinilai waktu guru membuka hasil", async () => {
    const kuis = await ujianTerbuka();
    const { sesiId, kunci } = await mulai(kuis);
    await simpanJawaban(kuis.id, sesiId, kunci, { urut: 1, jawaban: BENAR });
    await lewatkan(kuis, sesiId, 61);
    expect(await semuaSesi(kuis.id)).toMatchObject([
      { status: "selesai", hasil: { nilai: 100 } },
    ]);
  });

  it("satu kelas mulai dan mengumpulkan bersamaan tanpa ada yang hilang", async () => {
    const kuis = await ujianTerbuka();
    const kelas = Array.from({ length: 36 }, (_, i) => ({ ...ani, nis: String(20000000 + i) }));
    await Promise.all(
      kelas.map(async (siswa, i) => {
        const { sesiId, kunci } = await mulai(kuis, siswa);
        const jawaban = i % 2 ? BENAR : SETENGAH;
        await simpanJawaban(kuis.id, sesiId, kunci, { urut: 1, jawaban });
        await kumpulkan(kuis.id, sesiId, kunci, { urut: 1, jawaban });
      }),
    );
    const nilai = (await semuaSesi(kuis.id)).map((s) => s.hasil!.nilai);
    expect(nilai.filter((n) => n === 100)).toHaveLength(18);
    expect(nilai.filter((n) => n === 50)).toHaveLength(18);
  }, 40_000);
});

describe("memperbaiki soal sesudah dikerjakan", () => {
  it("kunci yang diganti menilai ulang yang sudah mengumpulkan", async () => {
    const kuis = await ujianTerbuka();
    const { sesiId, kunci } = await mulai(kuis);
    await kumpulkan(kuis.id, sesiId, kunci, { urut: 1, jawaban: SETENGAH });
    const perbaikan = SOAL.map((s, i) => (i === 1 ? { ...s, kunci: "C" as const } : s));
    expect(await simpanSoal(kuis.id, perbaikan as Soal[], guru)).toBe(1);
    expect((await sesiTerakhir(kuis.id, ani.nis))!.hasil!.nilai).toBe(100);
  });

  it("tidak bisa menambah atau menghapus soal", async () => {
    const kuis = await ujianTerbuka();
    expect(await simpanSoal(kuis.id, [...SOAL].reverse(), guru)).toBe(0);
    await mulai(kuis);
    await expect(simpanSoal(kuis.id, SOAL.slice(1), guru)).rejects.toThrow(
      /tidak bisa ditambah, dihapus/,
    );
    expect(await ambilSoal(kuis.id)).toHaveLength(2);
  });

  it("soal ujian yang sedang dibuka tidak bisa dikosongkan", async () => {
    const kuis = await ujianTerbuka();
    await expect(simpanSoal(kuis.id, [], guru)).rejects.toThrow(/Tutup dulu/);
  });
});
