"use server";

import { redirect } from "next/navigation";

import { tokenSchema } from "@/features/kuis/kuis.schema";
import { cariToken } from "@/features/kuis/kuis.service";
import { jawab, PesanPengguna, type HasilAksi } from "@/lib/aksi";
import { lolosBatasIp } from "@/lib/batas-ip";
import { wajibSiswa } from "@/lib/sesi-siswa";
import { pasangSesiUjian, sesiUjianBrowser } from "@/lib/sesi-ujian";

import { mulaiSesi } from "./sesi.service";

const TIDAK_ADA = "Token itu tidak ditemukan. Cek lagi tulisannya.";

export async function pakaiToken(_: HasilAksi, form: FormData): Promise<HasilAksi> {
  await wajibSiswa();
  const token = tokenSchema.safeParse(form.get("token"));
  if (!token.success) return { ok: false, pesan: token.error.issues[0].message };
  if (!(await lolosBatasIp())) {
    return { ok: false, pesan: "Terlalu banyak yang mencoba. Tunggu 10 menit." };
  }
  if (!(await cariToken(token.data))) return { ok: false, pesan: TIDAK_ADA };
  redirect(`/siswa/token/${token.data}`);
}

export async function mulaiUjian(tokenMentah: string): Promise<HasilAksi> {
  const siswa = await wajibSiswa();
  const token = tokenSchema.safeParse(tokenMentah);
  if (!token.success) return { ok: false, pesan: TIDAK_ADA };

  let tujuan = "";
  const hasil = await jawab(async () => {
    const kuis = await cariToken(token.data);
    if (!kuis) throw new PesanPengguna(TIDAK_ADA);
    tujuan = `/siswa/ujian/${kuis.id}`;

    const pegang = await sesiUjianBrowser(kuis.id);
    // Cookie bisa saja sisa siswa lain di komputer yang sama.
    const kunci = pegang?.sesiId.startsWith(`${siswa.nis}-`) ? pegang.kunci : null;
    const mulai = await mulaiSesi(kuis, siswa, kunci);
    if (mulai.selesai) tujuan += "/hasil";
    else {
      const { sesiId, kunci } = mulai;
      await pasangSesiUjian({ kuisId: kuis.id, sesiId, kunci });
    }
    return "";
  });
  if (!hasil.ok) return hasil;
  redirect(tujuan);
}
