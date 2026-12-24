// @vitest-environment happy-dom
import { disableNetwork, enableNetwork, setLogLevel } from "firebase/firestore";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

import { simpanPengguna } from "@/features/auth/auth.service";
import { dengarSesi } from "@/features/pengerjaan/dengar-sesi";
import type { SesiPantau } from "@/features/pengerjaan/pantauan";
import { adminAuth, db } from "@/lib/firebase-admin";
import { clientAuth } from "@/lib/firebase-client";
import { clientFirestore } from "@/lib/firestore-client";

import { kosongkanFirestore } from "./bantuan";

// Memakai firestore.rules yang sebenarnya, karena emulatornya memuat berkas itu.
let guruId: string;
const tunggu: (() => void)[] = [];

beforeAll(async () => {
  setLogLevel("silent");
  vi.stubEnv(
    "NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL",
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`,
  );
  vi.stubEnv("NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST", process.env.FIRESTORE_EMULATOR_HOST);
  await kosongkanFirestore();
  guruId = (
    await simpanPengguna({
      nama: "Pantau",
      email: "pantau@contoh.test",
      peran: "guru",
      password: "password-tes",
    })
  ).uid;
  await db().doc("kuis/punyaku").set({ guruId });
  await db().doc("kuis/punyaorang").set({ guruId: "lain" });
});
afterEach(() => tunggu.splice(0).forEach((berhenti) => berhenti()));

async function pantau(kuisId: string) {
  const berubah = vi.fn<(semua: SesiPantau[], terputus: boolean) => void>();
  const gagal = vi.fn();
  const tiket = await adminAuth().createCustomToken(guruId);
  const berhenti = await dengarSesi(kuisId, tiket, berubah, gagal);
  tunggu.push(berhenti);
  return { berubah, gagal, berhenti };
}

it("guru menerima perubahan di ujiannya tanpa memuat ulang", async () => {
  const { berubah, gagal, berhenti } = await pantau("punyaku");
  await vi.waitFor(() => expect(berubah).toHaveBeenLastCalledWith([], false), 10_000);

  const waktu = new Date(5000);
  const sesi = db().doc("kuis/punyaku/sesi/1-1");
  await sesi.set({
    nis: "1",
    nama: "Ani",
    percobaan: 1,
    status: "mengerjakan",
    batasPada: waktu,
    tandaTerakhir: waktu,
    jawaban: { a: "B", b: " " },
    pelanggaran: [{ jenis: "cetak", pada: waktu }],
    dihentikan: null,
  });
  await vi.waitFor(
    () =>
      expect(berubah).toHaveBeenLastCalledWith(
        [
          {
            id: "1-1",
            nis: "1",
            nama: "Ani",
            percobaan: 1,
            selesai: false,
            batasPada: 5000,
            tandaTerakhir: 5000,
            terjawab: 1,
            pelanggaran: [{ jenis: "cetak", pada: 5000 }],
            dihentikan: null,
          },
        ],
        false,
      ),
    10_000,
  );
  await disableNetwork(clientFirestore());
  await vi.waitFor(() => expect(berubah.mock.lastCall![1]).toBe(true));
  expect(berubah.mock.lastCall![0]).toHaveLength(1);
  await enableNetwork(clientFirestore());
  await vi.waitFor(() => expect(berubah.mock.lastCall![1]).toBe(false), 10_000);
  expect(gagal).not.toHaveBeenCalled();

  berhenti();
  await vi.waitFor(() => expect(clientAuth().currentUser).toBeNull());
  const jumlah = berubah.mock.calls.length;
  await sesi.update({ status: "selesai" });
  await new Promise((r) => setTimeout(r, 500));
  expect(berubah).toHaveBeenCalledTimes(jumlah);
});

it("ujian guru lain ditolak Firestore", async () => {
  const { berubah, gagal } = await pantau("punyaorang");
  await vi.waitFor(() => expect(gagal).toHaveBeenCalled(), 10_000);
  expect(berubah).not.toHaveBeenCalled();
});
