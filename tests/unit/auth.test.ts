import { describe, expect, it } from "vitest";

import { pesanGagalMasuk } from "@/features/auth/auth.pesan";
import { masukSchema, penggunaBaruSchema } from "@/features/auth/auth.schema";
import { pengaturanSchema } from "@/features/pengaturan/pengaturan.schema";

describe("pesanGagalMasuk", () => {
  it("tidak membocorkan email mana yang terdaftar", () => {
    const salahPassword = pesanGagalMasuk("auth/wrong-password");
    expect(pesanGagalMasuk("auth/user-not-found")).toBe(salahPassword);
    expect(pesanGagalMasuk("auth/user-disabled")).toBe(salahPassword);
    expect(pesanGagalMasuk("auth/invalid-credential")).toBe(salahPassword);
  });

  it("punya pesan cadangan buat kode yang tidak dikenal", () => {
    expect(pesanGagalMasuk(undefined)).toMatch(/Coba lagi/);
  });
});

describe("skema", () => {
  it("menolak email yang salah tulis dan password kosong", () => {
    expect(masukSchema.safeParse({ email: "guru", password: "x" }).success).toBe(false);
    expect(masukSchema.safeParse({ email: "a@b.id", password: "" }).success).toBe(false);
  });

  it("cuma mengenal peran guru dan admin", () => {
    const akun = { nama: "A", email: "a@b.id" };
    expect(penggunaBaruSchema.safeParse({ ...akun, peran: "guru" }).success).toBe(true);
    expect(penggunaBaruSchema.safeParse({ ...akun, peran: "siswa" }).success).toBe(false);
  });

  it("memakai nama bawaan kalau pengaturan kosong atau rusak", () => {
    const bawaan = { namaAplikasi: "Aksara CBT", namaSekolah: "" };
    expect(pengaturanSchema.parse({})).toEqual(bawaan);
    expect(pengaturanSchema.parse({ namaAplikasi: 5 })).toEqual(bawaan);
  });
});
