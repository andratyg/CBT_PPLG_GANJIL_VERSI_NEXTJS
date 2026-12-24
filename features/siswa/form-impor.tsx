"use client";

import { Isian, Kartu, Pesan, Tombol } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import { usePakaiAksi } from "@/lib/pakai-aksi";

import type { BarisImpor } from "./impor";
import { periksaBerkas, simpanImpor } from "./impor.actions";

const LABEL = { baru: "Baru", berubah: "Berubah", sama: "Tidak berubah" };

export function FormImpor() {
  // Browser juga menolak mengirim berkas yang diubah setelah dipilih.
  const { hasil, menunggu, form } = usePakaiAksi(
    periksaBerkas,
    "Berkasnya belum terkirim. Pilih ulang berkasnya, cek internetnya, lalu coba lagi.",
  );

  return (
    <div className="mt-8 grid gap-6">
      <Kartu judul="1. Pilih berkas">
        <form {...form} className="grid max-w-md gap-4">
          <Isian label="Berkas .xlsx" name="berkas" type="file" accept=".xlsx" required />
          <Isian
            label="Kelas kalau kolom ROMBEL kosong"
            name="kelas"
            maxLength={50}
            bantuan="Boleh dilewati kalau kolomnya terisi."
          />
          <Tombol disabled={menunggu}>
            {menunggu ? "Sebentar..." : "Periksa dulu"}
          </Tombol>
          <Pesan hasil={hasil?.ok === false ? hasil : null} />
        </form>
      </Kartu>

      {hasil?.ok && !menunggu && <Pratinjau {...hasil} />}
    </div>
  );
}

function Pratinjau({
  baris,
  kelasBaru,
  masalah,
}: Extract<Awaited<ReturnType<typeof periksaBerkas>>, { ok: true }>) {
  const jumlah = (status: string) => baris.filter((b) => b.status === status).length;
  const adaPerubahan = baris.some((b) => b.status !== "sama");
  const daftar: BarisImpor[] = baris.map(({ nis, nama, rombel, rayon }) => ({
    nis,
    nama,
    rombel,
    rayon,
  }));

  return (
    <Kartu judul="2. Cek, lalu simpan">
      <p>
        {jumlah("baru")} siswa baru, {jumlah("berubah")} berubah, {jumlah("sama")}{" "}
        tidak berubah.
      </p>
      {kelasBaru.length > 0 && (
        <p className="mt-1">Kelas baru: {kelasBaru.join(", ")}.</p>
      )}

      {masalah.length > 0 && (
        <div className="mt-4 rounded-lg border border-bata-tua p-4">
          <p className="font-semibold text-bata-tua">
            {masalah.length} baris tidak ikut disimpan
          </p>
          <ul className="mt-2 grid gap-1">
            {masalah.map(({ baris: nomor, pesan }) => (
              <li key={nomor}>
                Baris {nomor}: {pesan}
              </li>
            ))}
          </ul>
        </div>
      )}

      {baris.length > 0 && (
        <div className="mt-4 max-h-96 overflow-auto rounded-lg border border-garis">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-kartu">
              <tr>
                {["Status", "NIS", "Nama", "Kelas", "Rayon"].map((kolom) => (
                  <th key={kolom} className="px-3 py-2">
                    {kolom}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {baris.map((b) => (
                <tr key={b.nis} className="border-t border-garis">
                  <td className="px-3 py-2">
                    <span className="font-semibold">{LABEL[b.status]}</span>
                    {b.perubahan && <span className="block text-sm">{b.perubahan}</span>}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{b.nis}</td>
                  <td className="px-3 py-2">{b.nama}</td>
                  <td className="px-3 py-2">{b.rombel}</td>
                  <td className="px-3 py-2">{b.rayon}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adaPerubahan && (
        <FormAksi aksi={simpanImpor} tombol="Simpan ke daftar siswa" className="mt-5 grid gap-4">
          <input type="hidden" name="daftar" value={JSON.stringify(daftar)} />
        </FormAksi>
      )}
    </Kartu>
  );
}
