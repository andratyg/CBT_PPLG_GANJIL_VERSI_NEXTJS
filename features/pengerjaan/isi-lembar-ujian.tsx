"use client";

import Link from "next/link";
import { useState } from "react";

import { Tombol } from "@/components/dasar";
import type { SoalSiswa } from "@/features/kuis/nilai";
import { tulisSisa } from "@/lib/waktu";

import { usePengawasan } from "./pakai-pengawasan";
import { usePengerjaan, type StatusKirim } from "./pakai-ujian";
import {
  MAKS_ESAI,
  PELANGGARAN,
  type JenisPelanggaran,
  type Kiriman,
} from "./pengerjaan.schema";

const LABEL = ["A", "B", "C", "D"];

const PESAN: Record<StatusKirim, string> = {
  aman: "Jawabanmu tersimpan otomatis.",
  putus: "Internet terputus. Lanjutkan saja, jawabanmu aman di perangkat ini. Sambungkan lagi sebelum waktunya habis.",
  mengumpulkan: "Mengumpulkan jawaban. Jangan tutup halaman ini.",
  "diambil-alih": "Ujian ini sudah dibuka di perangkat lain.",
};

export function IsiLembarUjian({
  judul,
  soal,
  antiContek,
  maksPelanggaran,
  ...sesi
}: {
  kuisId: string;
  sesiId: string;
  judul: string;
  soal: SoalSiswa[];
  server: Kiriman;
  sisaDetik: number;
  /** Jumlah yang sudah tercatat sebelum halaman ini dibuka. */
  pelanggaran: number;
  /** Pelanggaran terakhir yang sudah tercatat, buat ditunjukkan ke siswa. */
  terakhir: JenisPelanggaran | null;
  /** Bertambah tiap guru menekan Buka lagi. */
  babak: number;
  antiContek: boolean;
  maksPelanggaran: number;
}) {
  const { jawaban, sisa, status, jawab, kumpulkan, pelanggaran, terakhir, lapor } =
    usePengerjaan(sesi);
  const mengerjakan = status === "aman" || status === "putus";
  const pengawasan = usePengawasan(
    antiContek && mengerjakan,
    { ...sesi, terakhir },
    lapor,
  );
  const [nomor, setNomor] = useState(0);
  const [yakin, setYakin] = useState(false);

  const terisi = (id: string) => Boolean(jawaban[id]?.trim());
  const kosong = soal.filter((s) => !terisi(s.id)).length;
  const ini = soal[nomor];

  if (!mengerjakan) {
    return (
      <main className="grid min-h-dvh place-items-center px-4 text-center">
        <div>
          <p role="status" className="text-xl font-semibold">
            {PESAN[status]}
          </p>
          {status === "diambil-alih" && (
            <Link href="/siswa" className="mt-4 inline-block text-teal-tua underline">
              Kembali ke beranda
            </Link>
          )}
        </div>
      </main>
    );
  }

  const lembar = (
    <main className="mx-auto grid max-w-5xl items-start gap-6 px-4 py-6 md:grid-cols-[1fr_16rem]">
      <section className="rounded-xl border border-garis bg-kartu p-5 sm:p-7">
        <h2 className="font-semibold text-teal-tua">
          Soal {nomor + 1} dari {soal.length}
        </h2>
        <p id="pertanyaan" className="mt-3 text-lg wrap-anywhere whitespace-pre-wrap">
          {ini.pertanyaan}
        </p>

        {ini.pilihan ? (
          <div role="radiogroup" aria-labelledby="pertanyaan" className="mt-5 grid gap-3">
            {ini.pilihan.map(({ huruf, teks }, i) => (
              <label
                key={huruf}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-garis bg-white p-3 has-checked:border-bata has-focus-visible:outline-3 has-focus-visible:outline-teal"
              >
                <input
                  type="radio"
                  name={ini.id}
                  className="peer sr-only"
                  checked={jawaban[ini.id] === huruf}
                  onChange={() => jawab(ini.id, huruf)}
                />
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-papan font-semibold peer-checked:border-bata peer-checked:bg-bata peer-checked:text-white">
                  {LABEL[i]}
                </span>
                <span className="pt-1 wrap-anywhere whitespace-pre-wrap">{teks}</span>
              </label>
            ))}
          </div>
        ) : (
          <textarea
            key={ini.id}
            aria-labelledby="pertanyaan"
            rows={10}
            maxLength={MAKS_ESAI}
            value={jawaban[ini.id] ?? ""}
            onChange={(event) => jawab(ini.id, event.target.value)}
            className="mt-5 w-full rounded-lg border border-garis bg-white p-3"
          />
        )}

        <div className="mt-6 flex justify-between gap-3">
          <Tombol
            gaya="biasa"
            disabled={nomor === 0}
            onClick={() => setNomor(nomor - 1)}
          >
            Sebelumnya
          </Tombol>
          <Tombol
            disabled={nomor === soal.length - 1}
            onClick={() => setNomor(nomor + 1)}
          >
            Berikutnya
          </Tombol>
        </div>
      </section>

      <aside className="grid gap-5 rounded-xl border border-garis bg-kartu p-5">
        <nav aria-label="Nomor soal" className="grid grid-cols-6 gap-2 md:grid-cols-5">
          {soal.map((s, i) => (
            <button
              key={s.id}
              onClick={() => setNomor(i)}
              aria-current={i === nomor || undefined}
              aria-label={`Soal ${i + 1}, ${terisi(s.id) ? "sudah" : "belum"} dijawab`}
              className={`grid aspect-square place-items-center rounded-full border text-sm font-semibold aria-current:ring-3 aria-current:ring-teal ${
                terisi(s.id) ? "border-bata bg-bata text-white" : "border-papan"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </nav>

        {yakin ? (
          <div role="group" aria-label="Kumpulkan jawaban" className="grid gap-3">
            <p>
              {kosong > 0
                ? `Masih ada ${kosong} soal yang belum dijawab. Tetap kumpulkan?`
                : "Semua soal sudah dijawab. Kumpulkan sekarang?"}
            </p>
            <Tombol gaya="bahaya" onClick={() => void kumpulkan()}>
              Ya, kumpulkan
            </Tombol>
            <Tombol gaya="biasa" onClick={() => setYakin(false)}>
              Belum
            </Tombol>
          </div>
        ) : (
          <Tombol onClick={() => setYakin(true)}>Kumpulkan</Tombol>
        )}
      </aside>
    </main>
  );

  const hitungan = maksPelanggaran > 0 ? `${pelanggaran} dari ${maksPelanggaran}` : pelanggaran;
  const gerbang = (
    <main className="mx-auto max-w-xl px-4 py-12">
      <h2 className="font-judul text-3xl font-semibold text-papan">
        {pengawasan.terakhir ? "Ujianmu dijeda" : "Sebelum mulai"}
      </h2>
      {pengawasan.terakhir && (
        <p role="alert" className="mt-4 rounded-xl border border-bata-tua p-4">
          <span className="font-semibold text-bata-tua">
            {PELANGGARAN[pengawasan.terakhir]}
          </span>{" "}
          tercatat dan terlihat gurumu. Pelanggaranmu sekarang {hitungan}.
        </p>
      )}
      <ul className="my-6 grid list-disc gap-1 pl-5">
        <li>Ujian ini memakai layar penuh. Waktunya tetap jalan.</li>
        <li>
          Pindah tab, keluar dari layar penuh, salin tempel, dan menutup atau memuat
          ulang halaman ini langsung dihitung pelanggaran.
        </li>
        {maksPelanggaran > 0 && (
          <li>Setelah {maksPelanggaran} pelanggaran, jawabanmu otomatis dikumpulkan.</li>
        )}
      </ul>
      <Tombol onClick={() => void pengawasan.masuk()}>
        {pengawasan.terakhir ? "Kembali ke ujian" : "Masuk layar penuh"}
      </Tombol>
      {pengawasan.gagal && (
        <p role="alert" className="mt-4 font-semibold text-bata-tua">
          Browser menolak layar penuh. Tekan tombolnya sekali lagi, atau pakai Chrome.
        </p>
      )}
    </main>
  );

  return (
    <>
      <header className="sticky top-0 z-10 bg-papan text-kertas">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3">
          <h1 className="font-semibold">{judul}</h1>
          <p
            role="timer"
            aria-label="Sisa waktu"
            className={`rounded-full px-4 py-1 text-xl font-semibold tabular-nums ${sisa <= 300 ? "bg-bata-tua" : ""}`}
          >
            {tulisSisa(sisa)}
          </p>
        </div>
        <p
          role="status"
          className={`px-4 py-1 text-center text-sm ${status === "putus" ? "bg-bata-tua font-semibold" : "bg-teal-tua"}`}
        >
          {PESAN[status]}
        </p>
      </header>

      {pengawasan.terbuka ? lembar : gerbang}
    </>
  );
}
