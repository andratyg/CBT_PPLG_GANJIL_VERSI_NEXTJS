import { buatSesi, simpanPengguna } from "@/features/auth/auth.service";
import { adminAuth } from "@/lib/firebase-admin";
import { PROYEK_EMULATOR } from "@/lib/firebase-config";

import type { Pengunjung } from "./server";

export const GURU = { uid: "g1", nama: "Guru Tes" };

export async function kosongkanFirestore() {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error("Jalankan lewat: bun run test:emulator");
  const jawaban = await fetch(
    `http://${host}/emulator/v1/projects/${PROYEK_EMULATOR}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  if (!jawaban.ok) throw new Error(await jawaban.text());
}

/** Membuat akun guru dan memasang cookie sesinya, tanpa lewat formulir. */
export async function masukkanGuru(
  pengunjung: Pengunjung,
  email: string,
  peran: "guru" | "admin" = "guru",
) {
  const { uid } = await simpanPengguna({
    nama: "Bu Alur",
    email,
    peran,
    password: "password-tes",
  });
  const jawaban = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=emulator`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: await adminAuth().createCustomToken(uid),
        returnSecureToken: true,
      }),
    },
  );
  const sesi = await buatSesi((await jawaban.json()).idToken);
  if (!sesi.ok) throw new Error(sesi.alasan);
  pengunjung.pasangCookie("aksara_guru", sesi.cookie);
  return uid;
}
