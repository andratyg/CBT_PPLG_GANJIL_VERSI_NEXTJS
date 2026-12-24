import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { kodeBaruSchema } from "@/features/akses-siswa/akses.schema";
import { cocokKode, hashKode } from "@/lib/kode";
import { bacaToken, buatToken } from "@/lib/token";

describe("kode siswa", () => {
  it("cuma cocok dengan kode yang sama, dan hash-nya beda tiap siswa", async () => {
    const [a, b] = await Promise.all([hashKode("kucing7"), hashKode("kucing7")]);
    expect(a).not.toBe(b);
    expect(a).not.toContain("kucing7");
    expect(await cocokKode("kucing7", a)).toBe(true);
    expect(await cocokKode("Kucing7", a)).toBe(false);
    expect(await cocokKode("kucing7", "rusak")).toBe(false);
  });

  const cek = (kode: string, ulangi = kode) =>
    kodeBaruSchema("10000001").safeParse({ kode, ulangi });

  it("menerima kode yang wajar", () => {
    expect(cek("kucing7").success).toBe(true);
    expect(cek("748295").success).toBe(true);
    expect(cek("90817263").success).toBe(true);
  });

  it.each([
    ["sama dengan NIS", "10000001", /NIS/],
    ["terlalu pendek", "ab12", /minimal 6/],
    ["satu angka diulang", "777777", /gampang ditebak/],
    ["angka urut", "123456", /gampang ditebak/],
    ["angka urut mundur", "987654", /gampang ditebak/],
    ["tanggal lahir", "170809", /gampang ditebak/],
    ["tanggal lahir lengkap", "17082009", /gampang ditebak/],
    ["tanggal lahir dibalik", "20090817", /gampang ditebak/],
    ["berisi NIS", "a10000001", /gampang ditebak/],
  ])("menolak kode yang %s", (_, kode, pesan) => {
    expect(cek(kode).error?.issues[0].message).toMatch(pesan);
  });

  it("menolak kalau ketikan keduanya beda", () => {
    expect(cek("kucing7", "kucing8").error?.issues[0].message).toMatch(/belum sama/);
  });
});

describe("token cookie siswa", () => {
  beforeEach(() => {
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "127.0.0.1:9099");
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("membaca lagi token buatan sendiri", () => {
    expect(bacaToken(buatToken({ nis: "1" }))).toEqual({ nis: "1" });
  });

  it("menolak token yang isinya diganti", () => {
    const ttd = buatToken({ nis: "1" }).split(".")[1];
    const palsu = Buffer.from(JSON.stringify({ nis: "2" })).toString("base64url");
    for (const token of [`${palsu}.${ttd}`, palsu, `${palsu}.`, "", "a.b.c"]) {
      expect(bacaToken(token)).toBeNull();
    }
  });
});
