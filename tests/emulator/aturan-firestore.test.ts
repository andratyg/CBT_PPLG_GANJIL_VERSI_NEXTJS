import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  setLogLevel,
} from "firebase/firestore";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, it } from "vitest";

const SESI = "kuis/k1/sesi/123-1";
const TERTUTUP = [
  "siswa/123",
  "kuis/k1",
  "kuis/k1/isi/soal",
  "token/ABC123",
  "pengguna/g1",
  "catatanGuru/c1",
  "pengaturan/umum",
  "koleksiBaru/x",
];

let env: RulesTestEnvironment;

beforeAll(async () => {
  setLogLevel("silent");
  env = await initializeTestEnvironment({
    projectId: "demo-aksara-aturan",
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
      host: "127.0.0.1",
      port: 8080,
    },
  });
  await env.withSecurityRulesDisabled(async (ctx) => {
    for (const jalur of [SESI, ...TERTUTUP]) {
      await setDoc(doc(ctx.firestore(), jalur), { isi: "rahasia", guruId: "g1" });
    }
  });
});

afterAll(() => env?.cleanup());

const orang = {
  tamu: () => env.unauthenticatedContext().firestore(),
  "akun tanpa peran": () => env.authenticatedContext("x").firestore(),
  "akun dengan peran lain": () =>
    env.authenticatedContext("x", { peran: "siswa" }).firestore(),
  "guru lain": () => env.authenticatedContext("g2", { peran: "guru" }).firestore(),
  guru: () => env.authenticatedContext("g1", { peran: "guru" }).firestore(),
  admin: () => env.authenticatedContext("a1", { peran: "admin" }).firestore(),
};

describe.each(["tamu", "akun tanpa peran", "akun dengan peran lain", "guru lain"] as const)(
  "%s",
  (siapa) => {
    it("tidak bisa membaca apa pun", async () => {
      for (const jalur of [SESI, ...TERTUTUP]) {
        await assertFails(getDoc(doc(orang[siapa](), jalur)));
      }
    });

    it("tidak bisa menulis sesi ujian", async () => {
      await assertFails(setDoc(doc(orang[siapa](), SESI), { skor: 100 }));
    });
  },
);

describe.each(["guru", "admin"] as const)("%s", (siapa) => {
  it("bisa memantau sesi di ujian miliknya", async () => {
    await assertSucceeds(getDoc(doc(orang[siapa](), SESI)));
    await assertSucceeds(getDocs(collection(orang[siapa](), "kuis/k1/sesi")));
  });

  it("tetap tidak bisa menulis atau membaca yang lain langsung", async () => {
    await assertFails(setDoc(doc(orang[siapa](), SESI), { skor: 100 }));
    for (const jalur of TERTUTUP) {
      await assertFails(getDoc(doc(orang[siapa](), jalur)));
      await assertFails(setDoc(doc(orang[siapa](), jalur), { isi: "x" }));
    }
  });
});
