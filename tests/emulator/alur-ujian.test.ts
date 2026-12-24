import { readFileSync } from "node:fs";
import { Timestamp } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { gantiKodePertama, masukSiswa } from "@/features/akses-siswa/akses.service";
import { aturAktivasi, daftarRombel } from "@/features/rombel/rombel.service";
import { imporSiswa } from "@/features/siswa/impor.service";
import { db } from "@/lib/firebase-admin";

import { GURU, kosongkanFirestore, masukkanGuru } from "./bantuan";
import { jedaKiriman, nyalakanServer, Pengunjung } from "./server";

// Satu cerita lewat HTTP: guru membuat ujian dari Excel, siswa mengerjakan,
// lalu nilainya muncul di dua sisi. Urutan tesnya penting.
const guru = new Pengunjung();
const guruLain = new Pengunjung();
const ani = new Pengunjung();
const budi = new Pengunjung();
const [ANI, BUDI, CICI] = ["10000001", "10000002", "10000003"];
let matikan: () => Promise<void>;
let ujian: string;
let token: string;
let soal: { id: string; jenis: string; kunci?: string }[];

async function masuk(siswa: Pengunjung, nis: string) {
  await gantiKodePertama(await masukSiswa(nis, nis), "kucing7");
  await siswa.buka("/");
  await siswa.kirim("Masuk", { nis, kode: "kucing7" });
  expect(siswa.alamat).toBe("/siswa");
}

beforeAll(async () => {
  await kosongkanFirestore();
  await imporSiswa(
    [
      { nis: ANI, nama: "Ani Contoh", rombel: "XI A", rayon: "" },
      { nis: BUDI, nama: "Budi Contoh", rombel: "XI A", rayon: "" },
      { nis: CICI, nama: "Cici Contoh", rombel: "XI B", rayon: "" },
    ],
    GURU,
  );
  for (const { id } of await daftarRombel()) await aturAktivasi(id, 60_000, GURU);
  await masukkanGuru(guru, "ujian@contoh.test");
  await masukkanGuru(guruLain, "lain@contoh.test");
  matikan = await nyalakanServer();
});

afterAll(() => matikan?.());

describe("guru membuat ujian", () => {
  it("mengisi pengaturan, dan ditolak kalau belum memilih kelas", async () => {
    await guru.buka("/guru/ujian/baru");
    await guru.kirim("Lanjut isi soal", { judul: "UTS Basis Data" });
    expect(guru.teks).toContain("Pilih minimal satu kelas.");
    const kelas = (await daftarRombel())[0].id;
    await guru.kirim("Lanjut isi soal", { judul: "UTS Basis Data", rombelIds: [kelas] });
    expect(guru.alamat).toMatch(/^\/guru\/ujian\/[^/]+\/soal$/);
    ujian = guru.alamat.split("/")[3];
  });

  it("membaca soal dari Excel, lalu menyimpannya", async () => {
    const form = new FormData();
    form.set(
      "berkas",
      new File([new Uint8Array(readFileSync("tests/berkas/soal-contoh.xlsx"))], "soal.xlsx"),
    );
    const jawaban = await guru.aksi("bacaBerkasSoal", form);
    const { soal: dibaca, galat } = JSON.parse(jawaban.match(/^1:(.*)$/m)![1]);
    expect(galat).toEqual([]);
    expect(dibaca).toMatchObject([
      { jenis: "pg", kunci: "B", pilihan: { A: "3", B: "4" } },
      { jenis: "pg", kunci: "A" },
      { jenis: "esai" },
    ]);
    soal = dibaca;

    expect(await guru.aksi("simpanDaftarSoal", ujian, [{ ...soal[0], kunci: "" }])).toContain(
      "Soal 1: Kunci jawaban belum dipilih.",
    );
    expect(await guru.aksi("simpanDaftarSoal", ujian, soal)).toContain("3 soal disimpan.");
  });

  it("template yang diunduh guru terbaca, tapi memang belum ada soalnya", async () => {
    const form = new FormData();
    form.set(
      "berkas",
      new File([new Uint8Array(readFileSync("public/template-soal.xlsx"))], "t.xlsx"),
    );
    expect(await guru.aksi("bacaBerkasSoal", form)).toContain("Tidak ada soal di berkas ini");
  });

  it("sesi guru yang habis tidak membuang soal yang sedang diketik", async () => {
    const keluar = new Pengunjung();
    keluar.alamat = `/guru/ujian/${ujian}/soal`;
    const jawaban = await keluar.aksi("simpanDaftarSoal", ujian, []);
    expect(jawaban).toContain("Masuk lagi di tab baru");
  });

  it("guru lain tidak bisa membuka atau mengubahnya", async () => {
    for (const akhiran of ["", "/soal", "/atur", "/hasil"]) {
      expect((await guruLain.buka(`/guru/ujian/${ujian}${akhiran}`)).status).toBe(404);
    }
    expect(await guruLain.aksi("simpanDaftarSoal", ujian, [])).toContain("tidak ditemukan");
    guruLain.alamat = `/guru/ujian/${ujian}`;
    guruLain.dokumen = (await guru.buka(`/guru/ujian/${ujian}`)).dokumen;
    await guruLain.kirim("Buka ujian");
    expect((await db().doc(`kuis/${ujian}`).get()).get("dibuka")).toBe(false);
  });
});

describe("siswa mengerjakan", () => {
  it("token belum jalan sebelum ujiannya dibuka", async () => {
    token = (await db().doc(`kuis/${ujian}`).get()).get("token");
    await masuk(ani, ANI);
    await ani.kirim("Lanjut", { token: "ZZZZZZ" });
    expect(ani.teks).toContain("tidak ditemukan");
    await ani.kirim("Lanjut", { token: token.toLowerCase() });
    expect(ani.alamat).toBe(`/siswa/token/${token}`);
    expect(ani.teks).toContain("belum dibuka gurumu");
    expect(ani.teks).not.toContain("Mulai sekarang");
  });

  it("kelas lain ditolak", async () => {
    await guru.buka(`/guru/ujian/${ujian}`);
    await guru.kirim("Buka ujian");
    expect(guru.teks).toContain("Sedang dibuka");
    const cici = new Pengunjung();
    await masuk(cici, CICI);
    await cici.buka(`/siswa/token/${token}`);
    expect(cici.teks).toContain("bukan buat kelasmu");
  });

  it("halaman soal tidak bisa dibuka sebelum menekan Mulai", async () => {
    expect((await ani.buka(`/siswa/ujian/${ujian}`)).alamat).toBe("/siswa");
    expect((await ani.api(`/api/ujian/${ujian}`, "PUT", { urut: 1, jawaban: {} })).status).toBe(409);
  });

  it("menerima soal tanpa kunci jawaban", async () => {
    await ani.buka(`/siswa/token/${token}`);
    await ani.kirim("Mulai sekarang");
    expect(ani.alamat).toBe(`/siswa/ujian/${ujian}`);
    expect(ani.mentah).toContain("2 + 2 = ...");
    expect(ani.mentah).not.toMatch(/kunci|bobot/);
  });

  it("menyimpan jawaban, dan menolak kiriman yang ngawur", async () => {
    const alamat = `/api/ujian/${ujian}`;
    const jawaban = { [soal[0].id]: "B" };
    const hasil = await ani.api(alamat, "PUT", { urut: 1, jawaban });
    expect(await hasil.json()).toMatchObject({ selesai: false });
    expect((await ani.api(alamat, "PUT", { urut: 2, jawaban })).status).toBe(429);

    const kumpul = `${alamat}/kumpul`;
    for (const [isi, status] of [
      ["bukan json", 400],
      [{ urut: 1, jawaban: { x: 1 } }, 400],
      ["x".repeat(900 * 1024), 413],
    ] as const) {
      expect((await ani.api(kumpul, "POST", isi)).status).toBe(status);
      await jedaKiriman();
    }
    expect((await budi.api(kumpul, "POST", { urut: 1, jawaban })).status).toBe(409);
  });

  it("mengumpulkan, lalu melihat nilai sementara karena ada esai", async () => {
    const jawaban = { [soal[0].id]: "B", [soal[1].id]: "C", [soal[2].id]: "Wadah nilai" };
    const hasil = await ani.api(`/api/ujian/${ujian}/kumpul`, "POST", { urut: 5, jawaban });
    expect(hasil.status).toBe(200);
    await ani.buka(`/siswa/ujian/${ujian}/hasil`);
    expect(ani.teks).toContain("1 dari 2 pilihan ganda benar");
    expect(ani.teks).toContain("esainya belum dinilai");
    for (const alamat of [`/siswa/ujian/${ujian}`, `/siswa/token/${token}`]) {
      expect((await ani.buka(alamat)).alamat).toBe(`/siswa/ujian/${ujian}/hasil`);
    }
  });

  it("menekan Mulai lagi di browser yang sama bisa, walau jawaban pertama server hilang", async () => {
    await masuk(budi, BUDI);
    await budi.buka(`/siswa/token/${token}`);
    // aksi() tidak menyimpan cookie, persis seperti jawaban yang tidak sampai.
    await budi.aksi("mulaiUjian", token);
    expect((await db().doc(`kuis/${ujian}/sesi/${BUDI}-1`).get()).exists).toBe(true);
    await budi.buka(`/siswa/token/${token}`);
    await budi.kirim("Lanjutkan");
    expect(budi.alamat).toBe(`/siswa/ujian/${ujian}`);
  });

  it("siswa yang halamannya tertutup bisa lanjut, dan yang lewat waktu tetap dinilai", async () => {
    await budi.api(`/api/ujian/${ujian}`, "PUT", {
      urut: 1,
      jawaban: { [soal[0].id]: "B", [soal[1].id]: "A" },
    });
    await budi.buka(`/siswa/token/${token}`);
    await budi.kirim("Lanjutkan");
    expect(budi.alamat).toBe(`/siswa/ujian/${ujian}`);

    await db()
      .doc(`kuis/${ujian}/sesi/${BUDI}-1`)
      .update({ batasPada: Timestamp.fromMillis(Date.now() - 120_000) });
    // Halamannya tetap terbuka dengan sisa 0, supaya browser langsung mengumpulkan.
    await budi.buka(`/siswa/ujian/${ujian}`);
    expect(budi.mentah).toContain('\\"sisaDetik\\":0');
    await budi.buka(`/siswa/ujian/${ujian}/hasil`);
    expect(budi.teks).toContain("2 dari 2 pilihan ganda benar");
  });

  it("nilai yang disembunyikan tidak ikut terkirim ke siswa", async () => {
    await db().doc(`kuis/${ujian}`).update({ tampilkanNilai: false });
    await ani.buka(`/siswa/ujian/${ujian}/hasil`);
    expect(ani.teks).toContain("Nilainya diumumkan gurumu");
    expect(ani.mentah).not.toContain("pilihan ganda benar");
  });
});

describe("guru melihat hasil", () => {
  it("menampilkan nilai tiap siswa", async () => {
    await guru.buka(`/guru/ujian/${ujian}/hasil`);
    expect(guru.teks).toContain("2 siswa sudah mulai, 2 sudah");
    const baris = [...guru.dokumen.querySelectorAll("tbody tr")].map((tr) => tr.textContent);
    expect(baris[0]).toMatch(/Ani Contoh.*1 dari 2.*33/);
    expect(baris[1]).toMatch(/Budi Contoh.*2 dari 2.*67/);
  });

  it("memperbaiki kunci menilai ulang", async () => {
    const perbaikan = soal.map((s, i) => (i === 1 ? { ...s, kunci: "C" } : s));
    expect(await guru.aksi("simpanDaftarSoal", ujian, perbaikan)).toContain(
      "2 hasil dinilai ulang",
    );
  });

  it("menduplikat lalu menghapus salinannya", async () => {
    await guru.buka(`/guru/ujian/${ujian}`);
    await guru.kirim("Duplikat ujian");
    expect(guru.teks).toContain("UTS Basis Data (salinan)");
    expect(guru.teks).toContain("Ditutup");
    await guru.kirim("Ya, hapus ujian");
    expect(guru.alamat).toBe("/guru/ujian");
    expect(guru.teks).not.toContain("salinan");
    expect(guru.teks).toContain("UTS Basis Data");
  });
});
