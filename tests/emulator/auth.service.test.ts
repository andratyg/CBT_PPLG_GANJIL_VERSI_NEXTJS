import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  bacaSesi,
  buatSesi,
  simpanPengguna,
} from "@/features/auth/auth.service";
import { adminAuth, db } from "@/lib/firebase-admin";

const HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const API = `http://${HOST}/identitytoolkit.googleapis.com/v1/accounts`;
const PASSWORD = "password-tes";

async function panggil(aksi: string, email: string): Promise<string> {
  const jawaban = await fetch(`${API}:${aksi}?key=emulator`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
  });
  if (!jawaban.ok) throw new Error(await jawaban.text());
  return (await jawaban.json()).idToken;
}
const masuk = (email: string) => panggil("signInWithPassword", email);

beforeAll(() => {
  if (!HOST) throw new Error("Jalankan lewat: bun run test:emulator");
});

beforeEach(async () => {
  await fetch(`http://${HOST}/emulator/v1/projects/demo-aksara/accounts`, {
    method: "DELETE",
  });
});

const guru = {
  nama: "Bu Contoh",
  email: "bu@contoh.test",
  peran: "guru" as const,
  password: PASSWORD,
};

async function sesiGuru() {
  const { uid } = await simpanPengguna(guru);
  const hasil = await buatSesi(await masuk(guru.email));
  if (!hasil.ok) throw new Error(hasil.alasan);
  return { uid, cookie: hasil.cookie };
}

describe("buatSesi dan bacaSesi", () => {
  it("menerima guru dan membawa nama serta perannya", async () => {
    const { uid, cookie } = await sesiGuru();
    expect(await bacaSesi(cookie)).toEqual({
      uid,
      nama: guru.nama,
      email: guru.email,
      peran: "guru",
    });
  });

  it("menolak orang asing yang daftar sendiri lewat API Firebase", async () => {
    const token = await panggil("signUp", "asing@contoh.test");
    expect(await buatSesi(token)).toEqual({ ok: false, alasan: "tanpa-peran" });
  });

  it("menolak token dan cookie yang ngawur", async () => {
    expect(await buatSesi("bukan-token")).toEqual({
      ok: false,
      alasan: "tidak-sah",
    });
    expect(await bacaSesi("bukan-cookie")).toBeNull();
    expect(await bacaSesi(undefined)).toBeNull();
  });

  it("menolak ID token biasa yang dipasang sebagai cookie sesi", async () => {
    await simpanPengguna(guru);
    expect(await bacaSesi(await masuk(guru.email))).toBeNull();
  });

  it("memutus sesi begitu akunnya dimatikan", async () => {
    const { uid, cookie } = await sesiGuru();
    await adminAuth().updateUser(uid, { disabled: true });
    expect(await bacaSesi(cookie)).toBeNull();
  });

  it("memutus sesi begitu akunnya dihapus", async () => {
    const { uid, cookie } = await sesiGuru();
    await adminAuth().deleteUser(uid);
    expect(await bacaSesi(cookie)).toBeNull();
  });
});

describe("simpanPengguna", () => {
  it("tidak menyimpan password di Firestore", async () => {
    const { uid } = await simpanPengguna(guru);
    const isi = (await db().doc(`pengguna/${uid}`).get()).data();
    expect(isi).toMatchObject({ email: guru.email, peran: "guru", aktif: true });
    expect(JSON.stringify(isi)).not.toContain(PASSWORD);
  });

  it("mengganti peran akun lama tanpa mengubah password", async () => {
    const awal = await simpanPengguna(guru);
    const lagi = await simpanPengguna({
      ...guru,
      peran: "admin",
      password: "password-lain",
    });
    expect(lagi).toEqual({ uid: awal.uid, baru: false });

    const hasil = await buatSesi(await masuk(guru.email));
    if (!hasil.ok) throw new Error(hasil.alasan);
    expect((await bacaSesi(hasil.cookie))?.peran).toBe("admin");
  });

  it("menolak akun baru tanpa password", async () => {
    await expect(
      simpanPengguna({ ...guru, password: undefined }),
    ).rejects.toThrow(/butuh password/);
  });
});
