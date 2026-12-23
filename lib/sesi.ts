import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import type { Pengguna } from "@/features/auth/auth.schema";
import { bacaSesi, UMUR_SESI_MS } from "@/features/auth/auth.service";

import { COOKIE_SESI_GURU } from "./cookie";

export const penggunaSekarang = cache(async (): Promise<Pengguna | null> => {
  const cookie = (await cookies()).get(COOKIE_SESI_GURU)?.value;
  return bacaSesi(cookie);
});

/** Panggil di setiap halaman, action, dan route handler milik guru. */
export async function wajibGuru(): Promise<Pengguna> {
  const pengguna = await penggunaSekarang();
  if (!pengguna) redirect("/masuk");
  return pengguna;
}

/** Sama seperti wajibGuru, tapi khusus admin. */
export async function wajibAdmin(): Promise<Pengguna> {
  const pengguna = await wajibGuru();
  if (pengguna.peran !== "admin") redirect("/guru");
  return pengguna;
}

export async function pasangSesi(nilai: string) {
  (await cookies()).set(COOKIE_SESI_GURU, nilai, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: UMUR_SESI_MS / 1000,
  });
}

export async function hapusSesi() {
  (await cookies()).delete(COOKIE_SESI_GURU);
}
