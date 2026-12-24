import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Kartu } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import { Hapus } from "@/components/hapus";
import { Kembali } from "@/components/kembali";
import {
  bukaTutupUjian,
  duplikatUjian,
  gantiTokenUjian,
  hapusUjian,
} from "@/features/kuis/kuis.actions";
import { statusAkses, TIPE } from "@/features/kuis/kuis.schema";
import { ambilKuis } from "@/features/kuis/kuis.service";
import { STATUS_UJIAN } from "@/features/kuis/status";
import { JATAH_TULIS } from "@/features/pemakaian/jatah";
import { perkiraanHariItu } from "@/features/pemakaian/pemakaian.service";
import { daftarRombel } from "@/features/rombel/rombel.service";
import { wajibGuru } from "@/lib/sesi";
import { waktuWib } from "@/lib/waktu";

export const metadata: Metadata = { title: "Atur ujian" };

export default async function HalamanSatuUjian({
  params,
}: PageProps<"/guru/ujian/[id]">) {
  const guru = await wajibGuru();
  const { id } = await params;
  const [kuis, kelas] = await Promise.all([ambilKuis(id, guru), daftarRombel()]);
  if (!kuis) notFound();
  const perkiraan = await perkiraanHariItu(kuis);

  const namaKelas = kelas
    .filter((k) => kuis.rombelIds.includes(k.id))
    .map((k) => k.nama)
    .join(", ");
  const rincian = [
    ["Jenis", TIPE[kuis.tipe]],
    ["Kelas", namaKelas || "Kelasnya sudah dihapus"],
    ["Durasi", `${kuis.durasiMenit} menit`],
    ["KKM", String(kuis.kkm)],
    ["Mulai", kuis.mulaiPada ? waktuWib(kuis.mulaiPada) : "Begitu dibuka"],
    ["Selesai", kuis.selesaiPada ? waktuWib(kuis.selesaiPada) : "Sampai ditutup"],
    ["Urutan soal dan pilihan", kuis.acakSoal ? "Diacak tiap siswa" : "Sama semua"],
    ["Nilai", kuis.tampilkanNilai ? "Langsung terlihat siswa" : "Disembunyikan"],
    [
      "Anti-contek",
      !kuis.antiContek
        ? "Mati"
        : kuis.maksPelanggaran > 0
          ? `Nyala, dikumpulkan setelah ${kuis.maksPelanggaran} pelanggaran`
          : "Nyala, cuma dicatat",
    ],
  ];

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <Kembali ke="/guru/ujian">daftar ujian</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">{kuis.judul}</h1>
      <p className="mt-2 font-semibold text-teal-tua">
        {STATUS_UJIAN[statusAkses(kuis)]}
      </p>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
        <div className="grid gap-6">
          <Kartu judul="Token">
            <p className="font-mono text-5xl font-semibold tracking-widest text-papan">
              {kuis.token}
            </p>
            <p className="my-4">Siswa mengetik ini di berandanya buat mulai.</p>
            {perkiraan > JATAH_TULIS && (
              <p role="alert" className="mb-4 rounded-lg border border-bata-tua p-3">
                Ujian di hari yang sama diperkirakan butuh{" "}
                {perkiraan.toLocaleString("id-ID")} tulisan, padahal jatah gratis Firebase{" "}
                {JATAH_TULIS.toLocaleString("id-ID")} per hari. Kalau habis, jawaban siswa
                tidak bisa tersimpan sampai sekitar jam 3 sore. Pindahkan sebagian ke hari
                lain.
              </p>
            )}
            <FormAksi
              aksi={bukaTutupUjian.bind(null, id, !kuis.dibuka)}
              tombol={kuis.dibuka ? "Tutup ujian" : "Buka ujian"}
              gaya={kuis.dibuka ? "biasa" : "utama"}
            />
            <div className="mt-4">
              <FormAksi
                aksi={gantiTokenUjian.bind(null, id)}
                tombol="Ganti token"
                gaya="biasa"
              />
            </div>
          </Kartu>

          <Kartu judul="Selama dan sesudah ujian">
            <ul className="grid gap-2">
              <li>
                <Link
                  href={`/guru/ujian/${id}/pantau`}
                  className="font-semibold text-teal-tua underline"
                >
                  Pantau langsung
                </Link>
              </li>
              <li>
                <Link
                  href={`/guru/ujian/${id}/hasil`}
                  className="font-semibold text-teal-tua underline"
                >
                  Lihat hasil dan nilai esai
                </Link>
              </li>
            </ul>
          </Kartu>
        </div>

        <div className="grid gap-6">
          <Kartu judul="Soal">
            <p className="mb-3">
              {kuis.jumlahSoal === 0 ? "Belum ada soal." : `${kuis.jumlahSoal} soal.`}
            </p>
            <Link
              href={`/guru/ujian/${id}/soal`}
              className="font-semibold text-teal-tua underline"
            >
              {kuis.jumlahSoal === 0 ? "Isi soal" : "Ubah soal"}
            </Link>
          </Kartu>

          <Kartu judul="Pengaturan">
            <dl className="mb-4 grid grid-cols-[8rem_1fr] gap-y-1">
              {rincian.map(([nama, isi]) => (
                <div key={nama} className="contents">
                  <dt>{nama}</dt>
                  <dd className="font-semibold">{isi}</dd>
                </div>
              ))}
            </dl>
            <Link
              href={`/guru/ujian/${id}/atur`}
              className="font-semibold text-teal-tua underline"
            >
              Ubah pengaturan
            </Link>
          </Kartu>

          <Kartu judul="Lainnya">
            <FormAksi
              aksi={duplikatUjian.bind(null, id)}
              tombol="Duplikat ujian"
              gaya="biasa"
            />
            <div className="mt-5">
              <Hapus
                label="Hapus ujian"
                peringatan="Soal, jawaban, dan nilai semua siswa di ujian ini ikut hilang dan tidak bisa dikembalikan."
                aksi={hapusUjian.bind(null, id)}
              />
            </div>
          </Kartu>
        </div>
      </div>
    </main>
  );
}
