import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  bacaSesiSiswa,
  buatSesiSiswa,
  gantiKodePertama,
  masukSiswa,
} from "@/features/akses-siswa/akses.service";
import { aturAktivasi, buatRombel } from "@/features/rombel/rombel.service";
import { hapusSiswa, resetKode, tambahSiswa } from "@/features/siswa/siswa.service";
import { db } from "@/lib/firebase-admin";

import { GURU, kosongkanFirestore } from "./bantuan";

const NIS = "10000001";
const KODE = "kucing7";
const JAM = 60 * 60 * 1000;
let kelas: string;

beforeEach(async () => {
  await kosongkanFirestore();
  kelas = await buatRombel("XI A");
  await tambahSiswa({ nis: NIS, nama: "Ani", rombelId: kelas, rayon: "" });
});

async function siswaAktif() {
  await aturAktivasi(kelas, JAM, GURU);
  return gantiKodePertama(await masukSiswa(NIS, NIS), KODE);
}

describe("masuk pertama kali", () => {
  it("NIS ditolak selama aktivasi kelas ditutup", async () => {
    await expect(masukSiswa(NIS, NIS)).rejects.toThrow(/membuka aktivasi/);
    await aturAktivasi(kelas, -1, GURU);
    await expect(masukSiswa(NIS, NIS)).rejects.toThrow(/membuka aktivasi/);
  });

  it("NIS diterima waktu aktivasi dibuka, tapi wajib ganti kode", async () => {
    await aturAktivasi(kelas, JAM, GURU);
    expect(await masukSiswa(NIS, NIS)).toMatchObject({ nama: "Ani", wajibGanti: true });
  });

  it("setelah diganti, NIS tidak berlaku lagi walau aktivasi masih dibuka", async () => {
    expect((await siswaAktif()).wajibGanti).toBe(false);
    await expect(masukSiswa(NIS, NIS)).rejects.toThrow();
    expect(await masukSiswa(NIS, KODE)).toMatchObject({ wajibGanti: false });
  });

  it("kodenya tidak tersimpan apa adanya", async () => {
    await siswaAktif();
    const isi = (await db().doc(`siswa/${NIS}`).get()).data();
    expect(JSON.stringify(isi)).not.toContain(KODE);
  });

  it("kalau dua orang masuk pakai NIS yang sama, cuma satu yang bisa mengganti", async () => {
    await aturAktivasi(kelas, JAM, GURU);
    const [satu, dua] = [await masukSiswa(NIS, NIS), await masukSiswa(NIS, NIS)];
    const sesiDua = buatSesiSiswa(dua);
    const hasil = await Promise.allSettled([
      gantiKodePertama(satu, "kucing7"),
      gantiKodePertama(dua, "anjing8"),
    ]);
    expect(hasil.map((h) => h.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await bacaSesiSiswa(sesiDua)).toBeNull();
  });
});

describe("menebak kode", () => {
  it("jawabannya sama buat NIS yang ada dan yang tidak ada", async () => {
    const pesan = (nis: string, kode: string) =>
      masukSiswa(nis, kode).then(
        () => "masuk",
        (error: Error) => error.message,
      );
    expect(await pesan(NIS, "salah1")).toBe(await pesan("99999999", "salah1"));
    expect(await pesan(NIS, NIS)).toBe(await pesan("99999999", "99999999"));
  });

  it("dikunci semenit setelah 5 percobaan", async () => {
    await siswaAktif();
    for (let i = 0; i < 5; i++) {
      await expect(masukSiswa(NIS, "tebakan")).rejects.toThrow("NIS atau kode salah.");
    }
    await expect(masukSiswa(NIS, KODE)).rejects.toThrow(/Coba lagi dalam/);

    // Seolah-olah semenit sudah lewat.
    await db()
      .doc(`siswa/${NIS}`)
      .update({ "percobaan.sejak": Date.now() - 61_000 });
    expect(await masukSiswa(NIS, KODE)).toMatchObject({ nis: NIS });
  });

  it("tebakan yang dikirim bersamaan tidak bisa melewati batas itu", async () => {
    await siswaAktif();
    for (let i = 0; i < 3; i++) await masukSiswa(NIS, "tebakan").catch(() => {});

    // Sisa jatahnya 2. Yang lain ditolak batas, atau kalah berebut dokumen.
    const hasil = await Promise.allSettled(
      Array.from({ length: 5 }, () => masukSiswa(NIS, "tebakan")),
    );
    const diperiksa = hasil.filter(
      (h) => h.status === "rejected" && h.reason.message === "NIS atau kode salah.",
    );
    expect(diperiksa.length).toBeLessThanOrEqual(2);
    expect(hasil.every((h) => h.status === "rejected")).toBe(true);
  }, 40_000);
});

describe("sesi siswa", () => {
  it("mati begitu kodenya direset guru", async () => {
    const sesi = buatSesiSiswa(await siswaAktif());
    expect(await bacaSesiSiswa(sesi)).toMatchObject({ nis: NIS });
    await resetKode(NIS, GURU);
    expect(await bacaSesiSiswa(sesi)).toBeNull();
    await expect(masukSiswa(NIS, KODE)).rejects.toThrow();
    expect(await masukSiswa(NIS, NIS)).toMatchObject({ wajibGanti: true });
  });

  it("mati begitu siswanya dihapus, atau lewat 12 jam", async () => {
    const siswa = await siswaAktif();
    const kini = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(kini - 13 * JAM);
    const lama = buatSesiSiswa(siswa);
    vi.restoreAllMocks();
    expect(await bacaSesiSiswa(lama)).toBeNull();

    const sesi = buatSesiSiswa(siswa);
    await hapusSiswa(NIS, GURU);
    expect(await bacaSesiSiswa(sesi)).toBeNull();
    expect(await bacaSesiSiswa("ngawur")).toBeNull();
  });
});
