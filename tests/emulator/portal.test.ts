import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { simpanPengguna } from "@/features/auth/auth.service";
import { adminAuth, db } from "@/lib/firebase-admin";

import { nyalakanServer, SITUS } from "./server";

const PASSWORD = "password-tes";
let matikan: () => Promise<void>;

const buka = (jalur: string, cookie?: string) =>
  fetch(SITUS + jalur, {
    redirect: "manual",
    headers: cookie ? { cookie } : {},
  });

async function idToken(email: string, aksi = "signInWithPassword") {
  const jawaban = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:${aksi}?key=emulator`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
    },
  );
  return (await jawaban.json()).idToken as string;
}

/** Memanggil Server Action masukGuru persis seperti yang dilakukan browser. */
function kirimMasuk(token: string, origin = SITUS) {
  const { node } = JSON.parse(
    readFileSync(".next/server/server-reference-manifest.json", "utf8"),
  ) as { node: Record<string, { exportedName?: string }> };
  const id = Object.keys(node).find((k) => node[k].exportedName === "masukGuru");
  if (!id) throw new Error("Server Action masukGuru tidak ditemukan di build.");
  return fetch(`${SITUS}/masuk`, {
    method: "POST",
    redirect: "manual",
    headers: { "Next-Action": id, "Content-Type": "text/plain", origin },
    body: JSON.stringify([token]),
  });
}

const cookieGuru = (jawaban: Response) =>
  jawaban.headers.getSetCookie().find((c) => c.startsWith("aksara_guru="));

beforeAll(async () => {
  await simpanPengguna({
    nama: "Bu Portal",
    email: "portal@contoh.test",
    peran: "guru",
    password: PASSWORD,
  });
  await db().doc("pengaturan/umum").set({
    namaAplikasi: "Aksara CBT",
    namaSekolah: "Sekolah Contoh",
  });

  matikan = await nyalakanServer();
});

afterAll(() => matikan?.());

describe("tanpa login", () => {
  it("beranda menampilkan nama sekolah dari pengaturan", async () => {
    expect(await (await buka("/")).text()).toContain("Sekolah Contoh");
  });

  it.each([
    ["tanpa cookie", undefined],
    ["dengan cookie palsu", "aksara_guru=palsu"],
    ["dengan cookie siswa", "aksara_siswa=palsu"],
  ])("portal guru dialihkan ke halaman masuk %s", async (_, cookie) => {
    const jawaban = await buka("/guru", cookie);
    expect(jawaban.status).toBe(307);
    expect(jawaban.headers.get("location")).toMatch(/\/masuk$/);
  });

  it("cookie palsu tidak membuat halaman masuk berputar-putar", async () => {
    expect((await buka("/masuk", "aksara_guru=palsu")).status).toBe(200);
  });

  it("halaman siswa dialihkan ke beranda", async () => {
    for (const cookie of [undefined, "aksara_siswa=palsu", "aksara_guru=palsu"]) {
      for (const jalur of ["/siswa", "/siswa/ganti-kode"]) {
        const jawaban = await buka(jalur, cookie);
        expect(jawaban.status).toBe(307);
        expect(new URL(jawaban.headers.get("location")!, SITUS).pathname).toBe("/");
      }
    }
  });

  it.each(["/register", "/daftar"])("%s tidak ada", async (jalur) => {
    expect((await buka(jalur)).status).toBe(404);
  });

  it("header keamanan terpasang", async () => {
    const { headers } = await buka("/masuk");
    expect(headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(headers.get("x-robots-tag")).toContain("noindex");
    expect(headers.get("x-powered-by")).toBeNull();
  });
});

describe("login guru", () => {
  it("memasang cookie aman, membuka portal, lalu bisa keluar", async () => {
    const jawaban = await kirimMasuk(await idToken("portal@contoh.test"));
    const cookie = cookieGuru(jawaban);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    // Hilang waktu browser ditutup, karena komputer lab dipakai bergantian.
    expect(cookie).not.toMatch(/Max-Age|Expires/i);

    const sesi = cookie!.split(";")[0];
    const portal = await buka("/guru", sesi);
    expect(portal.status).toBe(200);
    const html = await portal.text();
    expect(html).toContain("Bu Portal");

    // Tombol Keluar tetap jalan walau JavaScript mati.
    const aksi = html.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
    const form = new FormData();
    form.set(aksi!, "");
    const keluar = await fetch(`${SITUS}/guru`, {
      method: "POST",
      redirect: "manual",
      headers: { cookie: sesi, origin: SITUS },
      body: form,
    });
    expect(keluar.status).toBe(303);
    expect(cookieGuru(keluar)).toMatch(/^aksara_guru=;/);
  });

  it("menolak akun yang daftar sendiri lewat API Firebase", async () => {
    const jawaban = await kirimMasuk(await idToken("asing@contoh.test", "signUp"));
    expect(cookieGuru(jawaban)).toBeUndefined();
    expect(await jawaban.text()).toContain("belum terdaftar sebagai guru");
  });

  it("menolak kiriman dari situs lain", async () => {
    const token = await idToken("portal@contoh.test");
    const jawaban = await kirimMasuk(token, "https://situs-lain.test");
    expect(jawaban.status).toBeGreaterThanOrEqual(400);
    expect(cookieGuru(jawaban)).toBeUndefined();
  });

  it("sesi lama langsung mati setelah akunnya dimatikan", async () => {
    const sesi = cookieGuru(
      await kirimMasuk(await idToken("portal@contoh.test")),
    )!.split(";")[0];
    expect((await buka("/guru", sesi)).status).toBe(200);
    const { uid } = await adminAuth().getUserByEmail("portal@contoh.test");
    await adminAuth().updateUser(uid, { disabled: true });
    expect((await buka("/guru", sesi)).status).toBe(307);
  });
});
