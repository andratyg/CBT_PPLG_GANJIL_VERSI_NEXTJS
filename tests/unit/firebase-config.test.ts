import { describe, expect, it } from "vitest";

import { bacaKonfigAdmin, bacaKonfigPublik } from "@/lib/firebase-config";

const kunci = {
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "proyek",
  FIREBASE_CLIENT_EMAIL: "a@proyek.test",
  FIREBASE_PRIVATE_KEY: "awal\\nakhir",
};

describe("bacaKonfigAdmin", () => {
  it("mengubah \\n di private key jadi baris baru", () => {
    expect(bacaKonfigAdmin(kunci)).toEqual({
      mode: "asli",
      projectId: "proyek",
      clientEmail: "a@proyek.test",
      privateKey: "awal\nakhir",
    });
  });

  it.each(Object.keys(kunci))("menolak kalau %s kosong", (nama) => {
    expect(() => bacaKonfigAdmin({ ...kunci, [nama]: "" })).toThrow(
      /belum lengkap/,
    );
  });

  const emulator = {
    FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
    FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  };

  it("selalu memakai proyek demo saat emulator menyala", () => {
    expect(bacaKonfigAdmin({ ...kunci, ...emulator })).toEqual({
      mode: "emulator",
      projectId: "demo-aksara",
    });
  });

  it("menolak emulator di Vercel", () => {
    expect(() => bacaKonfigAdmin({ ...emulator, VERCEL: "1" })).toThrow(
      /Vercel/,
    );
  });

  it.each(Object.keys(emulator))("menolak kalau cuma %s yang mati", (nama) => {
    expect(() =>
      bacaKonfigAdmin({ ...kunci, ...emulator, [nama]: undefined }),
    ).toThrow(/berdua/);
  });
});

describe("bacaKonfigPublik", () => {
  it("menolak konfigurasi yang belum lengkap", () => {
    expect(() =>
      bacaKonfigPublik({ NEXT_PUBLIC_FIREBASE_API_KEY: "a" }),
    ).toThrow(/belum lengkap/);
  });
});
