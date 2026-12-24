import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import type { SiswaMasuk } from "@/features/akses-siswa/akses.schema";
import {
  bacaSesiSiswa,
  buatSesiSiswa,
} from "@/features/akses-siswa/akses.service";

import { COOKIE_SESI_SISWA } from "./cookie";

export const siswaSekarang = cache(async (): Promise<SiswaMasuk | null> => {
  const cookie = (await cookies()).get(COOKIE_SESI_SISWA)?.value;
  return bacaSesiSiswa(cookie);
});

/** Panggil di setiap halaman, action, dan route handler milik siswa. */
export async function wajibSiswa(): Promise<SiswaMasuk> {
  const siswa = await siswaSekarang();
  if (!siswa) redirect("/");
  if (siswa.wajibGanti) redirect("/siswa/ganti-kode");
  return siswa;
}

/** Khusus halaman ganti kode: sudah masuk, tapi kodenya masih NIS. */
export async function wajibSiswaBaru(): Promise<SiswaMasuk> {
  const siswa = await siswaSekarang();
  if (!siswa) redirect("/");
  if (!siswa.wajibGanti) redirect("/siswa");
  return siswa;
}

export async function pasangSesiSiswa(siswa: SiswaMasuk) {
  // Tanpa maxAge, jadi hilang waktu browser ditutup. Komputer lab dipakai
  // bergantian. Batas 12 jamnya ada di dalam token.
  (await cookies()).set(COOKIE_SESI_SISWA, buatSesiSiswa(siswa), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}

export async function hapusSesiSiswa() {
  (await cookies()).delete(COOKIE_SESI_SISWA);
}
