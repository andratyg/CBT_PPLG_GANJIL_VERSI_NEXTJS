import type { Metadata } from "next";

import { Isian } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import { gantiKodeSiswa } from "@/features/akses-siswa/akses.actions";
import { wajibSiswaBaru } from "@/lib/sesi-siswa";

export const metadata: Metadata = { title: "Ganti kode" };

export default async function HalamanGantiKode() {
  await wajibSiswaBaru();

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="font-judul text-4xl font-semibold text-papan">
        Bikin kodemu sendiri
      </h1>
      <p className="mt-2">
        NIS gampang diketahui teman, jadi ganti dulu sebelum lanjut. Mulai
        sekarang kamu masuk pakai kode ini.
      </p>
      <FormAksi
        aksi={gantiKodeSiswa}
        tombol="Simpan dan lanjut"
        className="mt-8 grid gap-4"
      >
        <Isian
          label="Kode baru"
          name="kode"
          type="password"
          required
          minLength={6}
          maxLength={50}
          autoComplete="new-password"
          bantuan="Minimal 6 karakter, campur huruf dan angka. Jangan pakai tanggal lahir."
        />
        <Isian
          label="Ketik sekali lagi"
          name="ulangi"
          type="password"
          required
          maxLength={50}
          autoComplete="new-password"
        />
      </FormAksi>
    </main>
  );
}
