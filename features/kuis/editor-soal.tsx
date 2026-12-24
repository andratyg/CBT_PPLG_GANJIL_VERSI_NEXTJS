"use client";

import { useEffect, useState, useTransition } from "react";

import { Isian, Kartu, Pesan, Tombol } from "@/components/dasar";
import type { HasilAksi } from "@/lib/aksi";
import { cobaKirim } from "@/lib/pakai-aksi";

import { bacaBerkasSoal, simpanDaftarSoal } from "./soal.actions";
import { HURUF, MAKS_SOAL, type Huruf, type Soal } from "./soal.schema";

/** Bentuk longgar selama diketik. Aturan lengkapnya diperiksa server. */
type SoalDraf = {
  id: string;
  jenis: Soal["jenis"];
  pertanyaan: string;
  pilihan: Record<Huruf, string>;
  kunci: Huruf | "";
  bobot: string;
};

const KOSONG = { A: "", B: "", C: "", D: "" };

const jadiDraf = (soal: Soal): SoalDraf => ({
  id: soal.id,
  jenis: soal.jenis,
  pertanyaan: soal.pertanyaan,
  pilihan: soal.jenis === "pg" ? soal.pilihan : KOSONG,
  kunci: soal.jenis === "pg" ? soal.kunci : "",
  bobot: soal.bobot === null ? "" : String(soal.bobot),
});

const jadiKiriman = ({ pilihan, kunci, bobot, ...soal }: SoalDraf) => ({
  ...soal,
  bobot: bobot.trim() === "" ? null : Number(bobot),
  ...(soal.jenis === "pg" && { pilihan, kunci }),
});

const drafBaru = (jenis: Soal["jenis"]): SoalDraf => ({
  id: crypto.randomUUID().slice(0, 8),
  jenis,
  pertanyaan: "",
  pilihan: KOSONG,
  kunci: "",
  bobot: "",
});

const GAYA_TEKS = "mt-1 w-full rounded-lg border border-garis bg-white p-3 font-normal";

export function EditorSoal({
  kuisId,
  awal,
  terkunci,
}: {
  kuisId: string;
  awal: Soal[];
  /** true kalau sudah ada yang mengerjakan. */
  terkunci: boolean;
}) {
  const [daftar, setDaftar] = useState(() => awal.map(jadiDraf));
  const [tersimpan, setTersimpan] = useState(daftar);
  const [hasil, setHasil] = useState<HasilAksi>(null);
  const [galat, setGalat] = useState<string[]>([]);
  const [menunggu, mulai] = useTransition();
  const berubah = daftar !== tersimpan;

  useEffect(() => {
    if (!berubah) return;
    const tahan = (event: BeforeUnloadEvent) => event.preventDefault();
    // Pindah halaman lewat tautan tidak memicu beforeunload.
    const tanya = (event: MouseEvent) => {
      const tautan = (event.target as Element).closest("a[href]:not([download])");
      if (tautan && !confirm("Ada soal yang belum disimpan. Tinggalkan halaman ini?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", tahan);
    window.addEventListener("click", tanya, true);
    return () => {
      window.removeEventListener("beforeunload", tahan);
      window.removeEventListener("click", tanya, true);
    };
  }, [berubah]);

  const ganti = (baru: SoalDraf[]) => {
    setDaftar(baru);
    setHasil(null);
  };
  const ubah = (id: string, isi: Partial<SoalDraf>) =>
    ganti(daftar.map((s) => (s.id === id ? { ...s, ...isi } : s)));
  const geser = (dari: number, ke: number) => {
    const baru = [...daftar];
    baru.splice(ke, 0, ...baru.splice(dari, 1));
    ganti(baru);
  };

  const simpan = () =>
    mulai(async () => {
      const jawaban = await cobaKirim(() =>
        simpanDaftarSoal(kuisId, daftar.map(jadiKiriman)),
      );
      setHasil(jawaban);
      // Yang diketik selama menunggu server tetap dihitung belum disimpan.
      if (jawaban.ok) setTersimpan(daftar);
    });

  const impor = (form: FormData) =>
    mulai(async () => {
      const isi = await cobaKirim(
        () => bacaBerkasSoal(form),
        "Berkasnya belum terkirim. Pilih ulang berkasnya, cek internetnya, lalu coba lagi.",
      );
      if ("pesan" in isi) return setGalat([isi.pesan]);
      const { soal, galat } = isi;
      setGalat(galat);
      if (soal.length === 0) return;
      setDaftar((sekarang) => [...sekarang, ...soal.map(jadiDraf)]);
      setHasil({ ok: true, pesan: `${soal.length} soal masuk ke daftar. Cek dulu, lalu simpan.` });
    });

  const bobotSebagian =
    daftar.some((s) => s.bobot.trim()) && daftar.some((s) => !s.bobot.trim());

  return (
    <div className="mt-8 grid gap-6">
      {terkunci ? (
        <p className="rounded-xl border border-bata-tua p-4">
          Sudah ada yang mengerjakan. Isi, kunci, dan bobot masih bisa diperbaiki,
          dan yang sudah mengumpulkan dinilai ulang waktu kamu simpan.
        </p>
      ) : (
        <Kartu judul="Impor dari Excel">
          <form action={impor} className="grid max-w-md gap-4">
            <Isian label="Berkas .xlsx" name="berkas" type="file" accept=".xlsx" required />
            <Tombol gaya="biasa" disabled={menunggu}>
              Tambahkan ke daftar
            </Tombol>
          </form>
          <p className="mt-3">
            Formatnya sama dengan aplikasi lama.{" "}
            <a
              href="/template-soal.xlsx"
              download
              className="font-semibold text-teal-tua underline"
            >
              Unduh template soal
            </a>
          </p>
          {galat.length > 0 && (
            <div role="alert" className="mt-4 rounded-lg border border-bata-tua p-4">
              <p className="font-semibold text-bata-tua">
                Belum ada soal yang masuk. Perbaiki ini dulu:
              </p>
              <ul className="mt-2 grid gap-1">
                {galat.map((pesan) => (
                  <li key={pesan}>{pesan}</li>
                ))}
              </ul>
            </div>
          )}
        </Kartu>
      )}

      <ol className="grid gap-5">
        {daftar.map((soal, i) => (
          <li key={soal.id}>
            <fieldset className="rounded-xl border border-garis bg-kartu p-5">
              <legend className="px-2 font-semibold">
                Soal {i + 1}, {soal.jenis === "pg" ? "pilihan ganda" : "esai"}
              </legend>
              <label className="block font-semibold">
                Pertanyaan
                <textarea
                  rows={3}
                  maxLength={5000}
                  value={soal.pertanyaan}
                  onChange={(e) => ubah(soal.id, { pertanyaan: e.target.value })}
                  className={GAYA_TEKS}
                />
              </label>

              {soal.jenis === "pg" && (
                <div className="mt-4 grid gap-2">
                  <p>Klik huruf jawaban yang benar.</p>
                  {HURUF.map((huruf) => (
                    <div key={huruf} className="flex items-center gap-3">
                      <label className="shrink-0 cursor-pointer">
                        <input
                          type="radio"
                          name={`kunci-${soal.id}`}
                          aria-label={`Kunci ${huruf}`}
                          checked={soal.kunci === huruf}
                          onChange={() => ubah(soal.id, { kunci: huruf })}
                          className="peer sr-only"
                        />
                        <span className="grid size-10 place-items-center rounded-full border border-papan font-semibold peer-checked:border-bata peer-checked:bg-bata peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-teal">
                          {huruf}
                        </span>
                      </label>
                      <input
                        aria-label={`Pilihan ${huruf}`}
                        maxLength={500}
                        value={soal.pilihan[huruf]}
                        onChange={(e) =>
                          ubah(soal.id, {
                            pilihan: { ...soal.pilihan, [huruf]: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-garis bg-white px-4 py-2.5"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                <div className="w-32">
                  <Isian
                    label="Bobot"
                    type="number"
                    min={1}
                    max={100}
                    placeholder="rata"
                    value={soal.bobot}
                    onChange={(e) => ubah(soal.id, { bobot: e.target.value })}
                  />
                </div>
                <div className="flex gap-4 text-teal-tua">
                  <button
                    className="underline disabled:opacity-40"
                    disabled={i === 0}
                    onClick={() => geser(i, i - 1)}
                  >
                    Naikkan
                  </button>
                  <button
                    className="underline disabled:opacity-40"
                    disabled={i === daftar.length - 1}
                    onClick={() => geser(i, i + 1)}
                  >
                    Turunkan
                  </button>
                  {!terkunci && (
                    <button
                      className="text-bata-tua underline"
                      onClick={() => ganti(daftar.filter((s) => s.id !== soal.id))}
                    >
                      Hapus soal {i + 1}
                    </button>
                  )}
                </div>
              </div>
            </fieldset>
          </li>
        ))}
      </ol>

      {!terkunci && daftar.length < MAKS_SOAL && (
        <div className="flex flex-wrap gap-3">
          <Tombol gaya="biasa" onClick={() => ganti([...daftar, drafBaru("pg")])}>
            Tambah pilihan ganda
          </Tombol>
          <Tombol gaya="biasa" onClick={() => ganti([...daftar, drafBaru("esai")])}>
            Tambah esai
          </Tombol>
        </div>
      )}

      <div className="sticky bottom-0 grid gap-2 border-t border-garis bg-kertas py-4">
        {bobotSebagian && (
          <p>Bobot baru dipakai kalau semua soal diisi. Sekarang nilainya dibagi rata.</p>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <Tombol onClick={simpan} disabled={menunggu || !berubah}>
            {menunggu ? "Sebentar..." : `Simpan ${daftar.length} soal`}
          </Tombol>
          <Pesan hasil={hasil} />
          {berubah && <p>Ada perubahan yang belum disimpan.</p>}
        </div>
      </div>
    </div>
  );
}
