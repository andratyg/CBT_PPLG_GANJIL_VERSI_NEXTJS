"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { hapusSesi, pasangSesi } from "@/lib/sesi";

import { buatSesi } from "./auth.service";

// Next.js menolak Server Action dari situs lain dengan mencocokkan Origin.
export async function masukGuru(idToken: string): Promise<{ pesan: string }> {
  const token = z.string().min(1).max(5000).safeParse(idToken);
  if (!token.success) return { pesan: "Belum bisa masuk. Coba lagi sebentar." };

  const hasil = await buatSesi(token.data);
  if (!hasil.ok) {
    return {
      pesan:
        hasil.alasan === "tanpa-peran"
          ? "Akun ini belum terdaftar sebagai guru. Minta admin untuk mendaftarkan."
          : "Belum bisa masuk. Coba lagi sebentar.",
    };
  }

  await pasangSesi(hasil.cookie);
  redirect("/guru");
}

export async function keluarGuru() {
  await hapusSesi();
  redirect("/masuk");
}
