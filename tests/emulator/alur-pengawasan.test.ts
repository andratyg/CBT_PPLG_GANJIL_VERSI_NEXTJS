import readExcelFile from "read-excel-file/node";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { gantiKodePertama, masukSiswa } from "@/features/akses-siswa/akses.service";
import { bacaCadangan } from "@/features/cadangan/cadangan.service";
import { aturBuka, buatKuis, koleksiKuis } from "@/features/kuis/kuis.service";
import { aturAktivasi, daftarRombel } from "@/features/rombel/rombel.service";
import { imporSiswa } from "@/features/siswa/impor.service";
import { SOAL_CONTOH } from "@/tests/akun-contoh";

import { GURU, kosongkanFirestore, masukkanGuru } from "./bantuan";
import { nyalakanServer, Pengunjung } from "./server";

// Satu cerita lewat HTTP: siswa melanggar sampai dihentikan, guru membuka
// lagi, menilai esai, lalu mengunduh nilai dan cadangan.
const guru = new Pengunjung();
const guruLain = new Pengunjung();
const admin = new Pengunjung();
const ani = new Pengunjung();
const [ANI, BUDI] = ["01000001", "01000002"];
const JAWABAN = { contoh01: "B", contoh02: "A", contoh03: "=Mencatat\nulang" };
let matikan: () => Promise<void>;
let ujian: string;
let token: string;

const kirimJawaban = (tujuan: string, isi: object) =>
  ani.api(`/api/ujian/${ujian}${tujuan}`, "POST", { urut: 1, jawaban: JAWABAN, ...isi });

/** Lewat dari jeda minimal antarkiriman di server. */
const jedaKiriman = () => new Promise((r) => setTimeout(r, 1600));

async function mulai(tombol: string) {
  await ani.buka(`/siswa/token/${token}`);
  await ani.kirim(tombol);
  expect(ani.alamat).toBe(`/siswa/ujian/${ujian}`);
}

beforeAll(async () => {
  await kosongkanFirestore();
  await imporSiswa(
    [
      { nis: ANI, nama: "Ani Contoh", rombel: "XI A", rayon: "R1" },
      { nis: BUDI, nama: "Budi Contoh", rombel: "XI A", rayon: "R2" },
    ],
    GURU,
  );
  const [kelas] = await daftarRombel();
  await aturAktivasi(kelas.id, 60_000, GURU);
  await gantiKodePertama(await masukSiswa(ANI, ANI), "kucing7");

  const uid = await masukkanGuru(guru, "awas@contoh.test");
  await masukkanGuru(guruLain, "awas-lain@contoh.test");
  await masukkanGuru(admin, "awas-admin@contoh.test", "admin");

  ujian = await buatKuis(
    {
      judul: "UTS / Coba",
      tipe: "ujian",
      rombelIds: [kelas.id],
      durasiMenit: 60,
      kkm: 60,
      mulaiPada: null,
      selesaiPada: null,
      acakSoal: false,
      tampilkanNilai: true,
      antiContek: true,
      maksPelanggaran: 2,
    },
    { uid, nama: "Bu Alur", email: "", peran: "guru" },
    SOAL_CONTOH,
  );
  await aturBuka(ujian, true);
  token = (await koleksiKuis().doc(ujian).get()).get("token");
  matikan = await nyalakanServer();
});

afterAll(() => matikan?.());

describe("siswa melanggar", () => {
  it("dua kali, lalu ujiannya dikumpulkan server", async () => {
    await ani.buka("/");
    await ani.kirim("Masuk", { nis: ANI, kode: "kucing7" });
    await mulai("Mulai sekarang");
    const satu = await kirimJawaban("/pelanggaran", { jenis: ["pindah-tab"], dasar: 0 });
    expect(await satu.json()).toMatchObject({ selesai: false, pelanggaran: 1 });
    expect((await kirimJawaban("/pelanggaran", { jenis: ["cetak"], dasar: 1 })).status).toBe(429);
    expect((await kirimJawaban("/pelanggaran", { jenis: ["ngawur"], dasar: 1 })).status).toBe(429);
    await jedaKiriman();
    expect((await kirimJawaban("/pelanggaran", { jenis: ["ngawur"], dasar: 1 })).status).toBe(400);
    await jedaKiriman();
    const dua = await kirimJawaban("/pelanggaran", { jenis: ["cetak"], dasar: 1 });
    expect(await dua.json()).toMatchObject({ selesai: true, pelanggaran: 2 });

    await ani.buka(`/siswa/ujian/${ujian}`);
    expect(ani.alamat).toBe(`/siswa/ujian/${ujian}/hasil`);
    expect(ani.teks).toContain("batas pelanggarannya tercapai");
  });
});

describe("guru mengawasi", () => {
  it("halaman pantau memuat daftar siswa, dan tiketnya cuma buat pemilik", async () => {
    await guru.buka(`/guru/ujian/${ujian}/pantau`);
    expect(guru.teks).toContain("Pantau UTS / Coba");
    expect(guru.mentah).toContain("Budi Contoh");
    expect(await guru.aksi("siapkanPantauan", ujian)).toMatch(/"tiket":"[\w-]+\.[\w-]+\./);

    expect((await guruLain.buka(`/guru/ujian/${ujian}/pantau`)).status).toBe(404);
    guruLain.alamat = "/guru";
    expect(await guruLain.aksi("siapkanPantauan", ujian)).not.toContain("tiket");
    expect(await guruLain.aksi("bukaLagiUjian", ujian, `${ANI}-1`)).toContain(
      "tidak ditemukan",
    );
  });

  it("membuka lagi, dan siswa lanjut dengan jawabannya", async () => {
    await guru.buka(`/guru/ujian/${ujian}/hasil/${ANI}-1`);
    expect(guru.teks).toContain("Pindah tab atau aplikasi");
    expect(guru.teks).toContain("batas pelanggarannya tercapai");
    await guru.kirim("Buka lagi");
    expect(guru.teks).toContain("Masih mengerjakan");
    expect(guru.teks).not.toContain("Pindah tab atau aplikasi");

    await mulai("Lanjutkan");
    expect(ani.mentah).toContain("Mencatat");
  });

  it("menurunkan batasnya, dan siswa yang sudah mencapainya langsung berhenti", async () => {
    await jedaKiriman();
    const laporan = { jenis: ["keluar-halaman"], dasar: 0 };
    const satu = await kirimJawaban("/pelanggaran", laporan);
    expect(await satu.json()).toMatchObject({ selesai: false, pelanggaran: 1 });

    await guru.buka(`/guru/ujian/${ujian}/atur`);
    await guru.kirim("Simpan", { maksPelanggaran: "1" });
    const simpan = await ani.api(`/api/ujian/${ujian}`, "PUT", { urut: 1, jawaban: {} });
    expect(await simpan.json()).toMatchObject({ sisaDetik: 0, pelanggaran: 1 });
    expect(guru.teks).toContain("1 siswa yang sudah mencapai batasnya dihentikan");

    await guru.buka(`/guru/ujian/${ujian}/hasil/${ANI}-1`);
    expect(guru.teks).toContain("Keluar atau memuat ulang halaman ujian");
    await guru.kirim("Buka lagi");
    await mulai("Lanjutkan");
  });

  it("menghentikan, lalu jawaban terakhir siswa masuk", async () => {
    expect(await guru.aksi("paksaKumpulSiswa", ujian, `${ANI}-1`)).toContain("dihentikan");
    await jedaKiriman();
    const simpan = await ani.api(`/api/ujian/${ujian}`, "PUT", { urut: 2, jawaban: {} });
    expect(await simpan.json()).toMatchObject({ selesai: false, sisaDetik: 0 });
    expect((await kirimJawaban("/kumpul", { urut: 3 })).status).toBe(200);
    await ani.buka(`/siswa/ujian/${ujian}/hasil`);
    expect(ani.teks).toContain("dihentikan gurumu");
    expect(ani.teks).toContain("nilai sementara");
  });
});

describe("guru menilai", () => {
  it("esai, dengan angka yang masuk akal saja", async () => {
    await guru.buka(`/guru/ujian/${ujian}/hasil`);
    expect(guru.teks).toContain("Esai 1 siswa belum dinilai");
    await guru.buka(`/guru/ujian/${ujian}/hasil/${ANI}-1`);
    expect(guru.teks).toContain("Kuncinya D. 144");
    await guru.kirim("Simpan nilai esai", { "esai-contoh03": "101" });
    expect(guru.teks).toContain("Nilai esai harus 0 sampai 100.");
    await guru.kirim("Simpan nilai esai", { "esai-contoh03": "90" });
    expect(guru.teks).toContain("Nilai esai Ani Contoh disimpan.");
    // 1 benar dari 2 PG, ditambah 0,9 dari esai: 1,9 dari 3.
    await ani.buka(`/siswa/ujian/${ujian}/hasil`);
    expect(ani.teks).toContain("63");
    expect(ani.teks).toContain("kamu tuntas");
  });

  it("mengunduh Excel yang isinya lengkap", async () => {
    const jawaban = await guru.api(`/guru/ujian/${ujian}/hasil/unduh`, "GET");
    expect(jawaban.headers.get("content-disposition")).toContain('filename="Nilai UTS Coba.xlsx"');
    const [{ sheet, data }] = await readExcelFile(Buffer.from(await jawaban.arrayBuffer()));
    expect(sheet).toBe("Nilai");
    expect(data[0].slice(0, 5)).toEqual(["NO", "NIS", "NAMA", "ROMBEL", "RAYON"]);
    expect(data[1].slice(0, 9)).toEqual([
      1, ANI, "Ani Contoh", "XI A", "R1", "1 dari 2", 63, "Tuntas", 0,
    ]);
    expect(data[1][9]).toBeInstanceOf(Date);
    expect(data[2].slice(1, 8)).toEqual([
      BUDI, "Budi Contoh", "XI A", "R2", null, null, "Belum mengerjakan",
    ]);
    expect((await guruLain.api(`/guru/ujian/${ujian}/hasil/unduh`, "GET")).status).toBe(404);
  });
});

describe("cadangan", () => {
  it("cuma buat admin, dan berkasnya bisa dibaca lagi", async () => {
    await guru.buka("/guru");
    expect(guru.teks).not.toContain("Cadangan data");
    expect((await guru.buka("/guru/cadangan")).alamat).toBe("/guru");
    expect(await (await guru.api("/guru/cadangan/unduh", "GET")).text()).not.toContain(ANI);
    expect(await (await ani.api("/guru/cadangan/unduh", "GET")).text()).not.toContain(ANI);

    await admin.buka("/guru");
    expect(admin.teks).toContain("Cadangan data");
    const jawaban = await admin.api("/guru/cadangan/unduh", "GET");
    expect(jawaban.headers.get("content-type")).toBe("application/json");
    const { dokumen } = bacaCadangan(await jawaban.text()).data!;
    expect(dokumen[`siswa/${ANI}`]).toMatchObject({ nama: "Ani Contoh", kodeHash: null });
    expect(dokumen[`kuis/${ujian}/sesi/${ANI}-1`]).toMatchObject({ nilaiEsai: { contoh03: 90 } });
  });
});
