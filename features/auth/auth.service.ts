import "server-only";

import { adminAuth, db } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";

import { peranSchema, type Pengguna, type Peran } from "./auth.schema";

export const UMUR_SESI_MS = 12 * 60 * 60 * 1000;
const UMUR_LOGIN_MAKS_DETIK = 5 * 60;

export type HasilSesi =
  | { ok: true; cookie: string }
  | { ok: false; alasan: "login-lama" | "tanpa-peran" | "tidak-sah" };

/** Menukar ID token Firebase jadi cookie sesi, khusus akun yang punya peran. */
export async function buatSesi(idToken: string): Promise<HasilSesi> {
  let token;
  try {
    token = await adminAuth().verifyIdToken(idToken, true);
  } catch (error) {
    if (!kesalahanToken(error)) throw error;
    return { ok: false, alasan: "tidak-sah" };
  }

  // Siapa pun bisa daftar lewat API Firebase, jadi peran yang menentukan.
  if (!peranSchema.safeParse(token.peran).success) {
    return { ok: false, alasan: "tanpa-peran" };
  }
  if (Date.now() / 1000 - token.auth_time > UMUR_LOGIN_MAKS_DETIK) {
    return { ok: false, alasan: "login-lama" };
  }

  const cookie = await adminAuth().createSessionCookie(idToken, {
    expiresIn: UMUR_SESI_MS,
  });
  return { ok: true, cookie };
}

/** Mengembalikan null kalau cookie palsu, kedaluwarsa, atau akunnya dimatikan. */
export async function bacaSesi(
  cookie: string | undefined,
): Promise<Pengguna | null> {
  if (!cookie) return null;
  try {
    const sesi = await adminAuth().verifySessionCookie(cookie, true);
    const peran = peranSchema.safeParse(sesi.peran);
    if (!peran.success) return null;
    return {
      uid: sesi.uid,
      nama: typeof sesi.name === "string" ? sesi.name : (sesi.email ?? "Guru"),
      email: sesi.email ?? "",
      peran: peran.data,
    };
  } catch (error) {
    if (!kesalahanToken(error)) throw error;
    return null;
  }
}

/**
 * Error karena token atau akunnya, bukan karena Firebase sedang bermasalah.
 * Yang kedua harus tetap terlihat sebagai error, bukan dianggap belum masuk.
 */
function kesalahanToken(error: unknown): boolean {
  const kode = (error as { code?: unknown } | null)?.code;
  return (
    kode === "auth/argument-error" ||
    kode === "auth/user-disabled" ||
    kode === "auth/user-not-found" ||
    kode === "auth/invalid-id-token" ||
    kode === "auth/invalid-session-cookie" ||
    kode === "auth/id-token-expired" ||
    kode === "auth/id-token-revoked" ||
    kode === "auth/session-cookie-expired" ||
    kode === "auth/session-cookie-revoked"
  );
}

/**
 * Membuat akun guru atau admin. Kalau emailnya sudah ada, cuma nama dan
 * perannya yang diperbarui, passwordnya tidak disentuh.
 */
export async function simpanPengguna(input: {
  nama: string;
  email: string;
  peran: Peran;
  password?: string;
}): Promise<{ uid: string; baru: boolean }> {
  const { nama, email, peran, password } = input;
  const lama = await cariPengguna(email);

  let uid: string;
  if (lama) {
    uid = lama.uid;
    await adminAuth().updateUser(uid, { displayName: nama });
  } else {
    if (!password) throw new Error("Akun baru butuh password.");
    const akun = await adminAuth().createUser({
      email,
      password,
      displayName: nama,
    });
    uid = akun.uid;
  }

  await adminAuth().setCustomUserClaims(uid, { peran });
  await db().doc(`pengguna/${uid}`).set(
    { nama, email, peran, aktif: true, diperbaruiPada: FieldValue.serverTimestamp() },
    { merge: true },
  );
  // Sesi lama masih membawa peran lama, jadi harus masuk ulang.
  if (lama) await adminAuth().revokeRefreshTokens(uid);
  return { uid, baru: !lama };
}

export async function cariPengguna(email: string) {
  try {
    return await adminAuth().getUserByEmail(email);
  } catch (error) {
    if ((error as { code?: string }).code === "auth/user-not-found") return null;
    throw error;
  }
}
