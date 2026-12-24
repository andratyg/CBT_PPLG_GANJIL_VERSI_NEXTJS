import type { Metadata } from "next";

import { Isian, Kartu } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import { pakaiToken } from "@/features/pengerjaan/pengerjaan.actions";
import { ambilRombel } from "@/features/rombel/rombel.service";
import { wajibSiswa } from "@/lib/sesi-siswa";

export const metadata: Metadata = { title: "Beranda siswa" };

export default async function BerandaSiswa() {
  const siswa = await wajibSiswa();
  const kelas = await ambilRombel(siswa.rombelId);

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-judul text-4xl font-semibold text-papan">
        Halo, {siswa.nama}
      </h1>
      {kelas && <p className="mt-2">{kelas.nama}</p>}
      <div className="mt-8 max-w-md">
        <Kartu judul="Masuk ujian">
          <FormAksi aksi={pakaiToken} tombol="Lanjut">
            <Isian
              label="Token"
              name="token"
              required
              maxLength={12}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              bantuan="6 huruf dan angka dari gurumu."
            />
          </FormAksi>
        </Kartu>
      </div>
    </main>
  );
}
