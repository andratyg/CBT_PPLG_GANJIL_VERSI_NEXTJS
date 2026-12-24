import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";

import {
  ambilRombel,
  aturAktivasi,
  buatRombel,
  daftarRombel,
  gantiNamaRombel,
  hapusRombel,
  jumlahSiswa,
} from "@/features/rombel/rombel.service";
import { bacaBarisSiswa } from "@/features/siswa/impor";
import { imporSiswa, pratinjau } from "@/features/siswa/impor.service";
import {
  ambilSiswa,
  daftarSiswa,
  hapusSiswa,
  tambahSiswa,
  ubahSiswa,
} from "@/features/siswa/siswa.service";
import { bacaExcel } from "@/lib/excel";
import { db } from "@/lib/firebase-admin";

import { GURU, kosongkanFirestore } from "./bantuan";

beforeEach(kosongkanFirestore);

const ani = { nis: "10000001", nama: "Ani", rayon: "Ciawi 1" };

describe("kelas", () => {
  it("menolak nama yang sama walau beda huruf besar", async () => {
    await buatRombel("XI PPLG 1");
    await expect(buatRombel("xi pplg 1")).rejects.toThrow(/sudah ada/);
    const lain = await buatRombel("XI PPLG 2");
    await expect(gantiNamaRombel(lain, "XI PPLG 1")).rejects.toThrow(/sudah ada/);
    await gantiNamaRombel(lain, "Xi Pplg 2");
    expect((await ambilRombel(lain))?.nama).toBe("Xi Pplg 2");
  });

  it("dua orang membuat kelas yang sama bersamaan cuma jadi satu", async () => {
    await Promise.allSettled([buatRombel("XI A"), buatRombel("XI A"), buatRombel("XI A")]);
    expect(await daftarRombel()).toHaveLength(1);
  });

  it("mengurutkan angka dengan benar", async () => {
    for (const nama of ["XI 10", "XI 2", "XI 1"]) await buatRombel(nama);
    expect((await daftarRombel()).map((r) => r.nama)).toEqual(["XI 1", "XI 2", "XI 10"]);
  });

  it("cuma bisa dihapus kalau kosong", async () => {
    const id = await buatRombel("XI A");
    await tambahSiswa({ ...ani, rombelId: id });
    await expect(hapusRombel(id, GURU)).rejects.toThrow(/masih ada siswanya/);
    await hapusSiswa(ani.nis, GURU);
    await hapusRombel(id, GURU);
    expect(await ambilRombel(id)).toBeNull();
  });

  it("aktivasi yang sudah lewat waktunya dianggap tutup", async () => {
    const id = await buatRombel("XI A");
    await aturAktivasi(id, 60_000, GURU);
    expect((await ambilRombel(id))?.aktivasiSampai).toBeInstanceOf(Date);
    await aturAktivasi(id, -1, GURU);
    expect((await ambilRombel(id))?.aktivasiSampai).toBeNull();
  });
});

describe("siswa", () => {
  it("menolak NIS kembar dan kelas yang tidak ada", async () => {
    const id = await buatRombel("XI A");
    await tambahSiswa({ ...ani, rombelId: id });
    await expect(tambahSiswa({ ...ani, nama: "Lain", rombelId: id })).rejects.toThrow(
      /sudah dipakai Ani/,
    );
    await expect(
      tambahSiswa({ ...ani, nis: "10000002", rombelId: "tidak-ada" }),
    ).rejects.toThrow(/sudah dihapus/);
  });

  it("bisa pindah kelas, dan penghapusannya tercatat", async () => {
    const [a, b] = [await buatRombel("XI A"), await buatRombel("XI B")];
    await tambahSiswa({ ...ani, rombelId: a });
    await ubahSiswa({ ...ani, rombelId: b });
    expect(await jumlahSiswa(a)).toBe(0);
    expect((await daftarSiswa(b)).map((s) => s.nis)).toEqual([ani.nis]);

    await hapusSiswa(ani.nis, GURU);
    const catatan = (await db().collection("catatanGuru").get()).docs.map((d) => d.data());
    expect(catatan).toMatchObject([
      { uid: "g1", aksi: "hapus-siswa", sasaran: ani.nis },
    ]);
  });
});

describe("impor Excel", () => {
  const berkas = (jalur: string, nama = "daftar.xlsx") =>
    new File([new Uint8Array(readFileSync(jalur))], nama);

  it("membaca berkas .xlsx sungguhan sampai jadi siswa", async () => {
    const lembar = await bacaExcel(berkas("tests/berkas/daftar-contoh.xlsx"));
    const { siswa, masalah } = bacaBarisSiswa(lembar, "XI Cadangan");
    expect(masalah.map((m) => m.baris)).toEqual([6, 7]);
    expect((await pratinjau(siswa)).kelasBaru).toEqual(["XI Uji 1", "XI Cadangan"]);

    expect(await imporSiswa(siswa, GURU)).toEqual({ baru: 3, berubah: 0, sama: 0 });
    const kelas = await daftarRombel();
    expect(kelas.map((k) => k.nama)).toEqual(["XI Cadangan", "XI Uji 1"]);
    expect(await daftarSiswa(kelas[1].id)).toMatchObject([
      { nis: "20000001", nama: "Ani Contoh", rayon: "Ciawi 1", sudahGantiKode: false },
      { nis: "20000002", nama: "Budi Contoh", rayon: "" },
    ]);
  });

  it("contoh berkas buat guru terbaca, dan baris contohnya tidak ikut masuk", async () => {
    const lembar = await bacaExcel(berkas("public/template-siswa.xlsx"));
    expect(bacaBarisSiswa(lembar)).toEqual({ siswa: [], masalah: [] });
  });

  it("menolak berkas kosong dan berkas yang bukan Excel", async () => {
    await expect(bacaExcel(new File([], "a.xlsx"))).rejects.toThrow(/belum dipilih/);
    await expect(bacaExcel(new File(["halo"], "a.xlsx"))).rejects.toThrow(/tidak bisa dibaca/);
  });

  it("impor ulang tidak menyentuh kode siswa dan tidak menulis yang sama", async () => {
    const daftar = [
      { nis: "10000001", nama: "Ani", rombel: "XI A", rayon: "" },
      { nis: "10000002", nama: "Budi", rombel: "XI A", rayon: "" },
    ];
    await imporSiswa(daftar, GURU);
    await db().doc("siswa/10000001").update({ kodeHash: "x", versiKode: 3 });

    daftar[0].rombel = "XI B";
    expect(await imporSiswa(daftar, GURU)).toEqual({ baru: 0, berubah: 1, sama: 1 });
    expect((await db().doc("siswa/10000001").get()).data()).toMatchObject({
      kodeHash: "x",
      versiKode: 3,
    });
    expect((await ambilSiswa("10000001"))?.sudahGantiKode).toBe(true);
  });

  it("sanggup satu angkatan sekaligus", async () => {
    const daftar = Array.from({ length: 1000 }, (_, i) => ({
      nis: String(30000000 + i),
      nama: `Siswa ${i}`,
      rombel: `XI ${i % 28}`,
      rayon: "",
    }));
    expect(await imporSiswa(daftar, GURU)).toMatchObject({ baru: 1000 });
    expect((await db().collection("siswa").count().get()).data().count).toBe(1000);
  });
});
