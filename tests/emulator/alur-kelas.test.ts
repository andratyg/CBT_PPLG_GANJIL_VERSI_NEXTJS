import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buatSesi, simpanPengguna } from "@/features/auth/auth.service";
import { adminAuth, db } from "@/lib/firebase-admin";

import { kosongkanFirestore } from "./bantuan";
import { nyalakanServer, Pengunjung, SITUS } from "./server";

// Satu cerita utuh lewat HTTP, dari guru mengimpor kelas sampai siswa punya
// kode sendiri. Urutan tesnya penting.
const guru = new Pengunjung();
const siswa = new Pengunjung();
const NIS = "20000001";
let matikan: () => Promise<void>;

beforeAll(async () => {
  await kosongkanFirestore();
  const { uid } = await simpanPengguna({
    nama: "Bu Alur",
    email: "alur@contoh.test",
    peran: "guru",
    password: "password-tes",
  });
  const khusus = await adminAuth().createCustomToken(uid);
  const jawaban = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: khusus, returnSecureToken: true }),
    },
  );
  const sesi = await buatSesi((await jawaban.json()).idToken);
  if (!sesi.ok) throw new Error(sesi.alasan);
  guru.pasangCookie("aksara_guru", sesi.cookie);
  matikan = await nyalakanServer();
});

afterAll(() => matikan?.());

const bukaKelas = async (nama: string) => {
  await guru.buka("/guru/kelas");
  const tautan = [...guru.dokumen.querySelectorAll("a")].find(
    (a) => a.querySelector("h2")?.textContent === nama,
  );
  return guru.buka(tautan!.getAttribute("href")!);
};

describe("guru menyiapkan kelas", () => {
  it("mengimpor Excel, melihat pratinjau, lalu menyimpan", async () => {
    await guru.buka("/guru/kelas/impor");
    await guru.kirim("Periksa dulu", {
      berkas: new File(
        [new Uint8Array(readFileSync("tests/berkas/daftar-contoh.xlsx"))],
        "daftar.xlsx",
      ),
      kelas: "XI Cadangan",
    });
    expect(guru.teks).toContain("3 siswa baru, 0 berubah");
    expect(guru.teks).toContain("Baris 6: NIS harus angka");
    expect((await db().collection("siswa").get()).empty).toBe(true);

    await guru.kirim("Simpan ke daftar siswa");
    expect(guru.teks).toContain("Selesai. 3 siswa baru");
    await bukaKelas("XI Uji 1");
    expect(guru.teks).toContain("Ani Contoh");
    expect(guru.teks).toContain("2 belum mengganti kode");
  });

  it("menolak berkas yang rusak atau kebesaran dengan pesan yang jelas", async () => {
    for (const [mb, pesan] of [
      [2, "tidak bisa dibaca"],
      [3.5, "lebih dari 3 MB"],
    ] as const) {
      await guru.buka("/guru/kelas/impor");
      const isi = new Uint8Array(mb * 1024 * 1024);
      await guru.kirim("Periksa dulu", { berkas: new File([isi], "besar.xlsx") });
      expect(guru.teks).toContain(pesan);
    }
  });

  it("menambah kelas dan siswa satu-satu, dengan pesan kalau salah", async () => {
    await guru.buka("/guru/kelas");
    await guru.kirim("Tambah kelas", { nama: "xi uji 1" });
    expect(guru.teks).toContain("Kelas xi uji 1 sudah ada.");
    await guru.kirim("Tambah kelas", { nama: "XI Baru" });

    await bukaKelas("XI Baru");
    await guru.kirim("Tambah siswa", { nis: NIS, nama: "Kembar" });
    expect(guru.teks).toContain(`NIS ${NIS} sudah dipakai Ani Contoh.`);
    await guru.kirim("Tambah siswa", { nis: "20000009", nama: "Dedi" });
    await bukaKelas("XI Baru");
    expect(guru.teks).toContain("Dedi");
  });

  it("nama yang berisi HTML tampil sebagai teks biasa", async () => {
    await bukaKelas("XI Baru");
    await guru.kirim("Tambah siswa", {
      nis: "20000010",
      nama: "<img src=x onerror=alert(1)>",
    });
    await bukaKelas("XI Baru");
    expect(guru.teks).toContain("<img src=x onerror=alert(1)>");
    expect(guru.dokumen.querySelector("img")).toBeNull();
  });
});

describe("siswa masuk pertama kali", () => {
  it("ditolak sebelum guru membuka aktivasi", async () => {
    await siswa.buka("/");
    await siswa.kirim("Masuk", { nis: NIS, kode: NIS });
    expect(siswa.teks).toContain("minta gurumu membuka aktivasi");
    expect(siswa.punyaCookie("aksara_siswa")).toBe(false);
  });

  it("dipaksa ganti kode dulu, apa pun halaman yang dibuka", async () => {
    await bukaKelas("XI Uji 1");
    await guru.kirim("Simpan", { lama: "1-jam" });
    expect(guru.teks).toContain("Aktivasi dibuka sampai");

    await siswa.buka("/");
    await siswa.kirim("Masuk", { nis: NIS, kode: NIS });
    expect(siswa.alamat).toBe("/siswa/ganti-kode");
    for (const alamat of ["/", "/siswa"]) {
      expect((await siswa.buka(alamat)).alamat).toBe("/siswa/ganti-kode");
    }
  });

  it("menolak NIS sebagai kode baru, lalu menerima kode yang benar", async () => {
    await siswa.kirim("Simpan dan lanjut", { kode: NIS, ulangi: NIS });
    expect(siswa.teks).toContain("tidak boleh sama dengan NIS");
    await siswa.kirim("Simpan dan lanjut", { kode: "kucing7", ulangi: "kucing7" });
    expect(siswa.alamat).toBe("/siswa");
    expect(siswa.teks).toContain("Halo, Ani Contoh");
    expect(siswa.teks).toContain("XI Uji 1");
    expect((await siswa.buka("/siswa/ganti-kode")).alamat).toBe("/siswa");
  });

  it("cookie siswa tidak membuka halaman guru", async () => {
    for (const alamat of ["/guru", "/guru/kelas", "/guru/kelas/impor"]) {
      expect((await siswa.buka(alamat)).alamat).toBe("/masuk");
    }
  });

  it("setelah keluar, masuk lagi pakai kode baru", async () => {
    await siswa.buka("/siswa");
    await siswa.kirim("Keluar");
    expect(siswa.alamat).toBe("/");
    expect((await siswa.buka("/siswa")).alamat).toBe("/");
    await siswa.kirim("Masuk", { nis: NIS, kode: "kucing7" });
    expect(siswa.alamat).toBe("/siswa");
  });
});

describe("guru mengurus siswa", () => {
  it("reset kode langsung mengeluarkan siswa", async () => {
    await bukaKelas("XI Uji 1");
    await guru.buka(`${guru.alamat}/siswa/${NIS}`);
    expect(guru.teks).toContain("sudah punya kode sendiri");
    await guru.kirim("Reset kode jadi NIS");
    expect(guru.teks).toContain("Kode Ani Contoh kembali jadi NIS");
    expect((await siswa.buka("/siswa")).alamat).toBe("/");
  });

  it("menghapus siswa mengembalikan guru ke isi kelas", async () => {
    await guru.kirim("Ya, hapus siswa");
    expect(guru.alamat).toMatch(/^\/guru\/kelas\/[^/]+$/);
    expect(guru.teks).not.toContain("Ani Contoh");
  });

  it("aksi guru ditolak tanpa cookie guru", async () => {
    await bukaKelas("XI Baru");
    const alamat = guru.alamat;
    const orangLain = new Pengunjung();
    orangLain.alamat = alamat;
    orangLain.dokumen = guru.dokumen;
    await orangLain.kirim("Tambah siswa", { nis: "20000099", nama: "Penyusup" });
    expect(orangLain.alamat).toBe("/masuk");

    // Cookie palsu melewati proxy.ts, jadi yang diuji di sini pengecekan di action.
    const pemalsu = new Pengunjung();
    pemalsu.pasangCookie("aksara_guru", "palsu");
    pemalsu.alamat = alamat;
    pemalsu.dokumen = guru.dokumen;
    await pemalsu.kirim("Tambah siswa", { nis: "20000099", nama: "Penyusup" });
    expect(pemalsu.alamat).toBe("/masuk");
    expect((await db().doc("siswa/20000099").get()).exists).toBe(false);
  });

  it("alamat yang ngawur jadi 404, bukan error", async () => {
    for (const alamat of [
      "/guru/kelas/tidak-ada",
      "/guru/kelas/x/siswa/abc",
      "/guru/kelas/x/siswa/99999999",
    ]) {
      expect((await guru.buka(alamat)).status, alamat).toBe(404);
    }
    expect((await fetch(`${SITUS}/template-siswa.xlsx`)).status).toBe(200);
  });
});
