"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { FormAksi } from "@/components/form-aksi";
import { tulisSisa } from "@/lib/waktu";

import { dengarSesi } from "./dengar-sesi";
import {
  STATUS_PANTAU,
  statusPantau,
  terbaruPerSiswa,
  type SesiPantau,
  type StatusPantau,
} from "./pantauan";
import {
  bukaLagiUjian,
  izinkanPindahPerangkat,
  paksaKumpulSiswa,
  siapkanPantauan,
} from "./pengawasan.actions";
import { PELANGGARAN } from "./pengerjaan.schema";

export type SiswaPantau = { nis: string; nama: string; kelas: string };

const GAYA_STATUS: Record<StatusPantau, string> = {
  "belum-mulai": "border border-garis",
  mengerjakan: "bg-teal-tua text-white",
  terputus: "bg-bata-tua text-white",
  "waktu-habis": "border border-bata-tua text-bata-tua",
  dihentikan: "border border-bata-tua text-bata-tua",
  selesai: "border border-teal-tua text-teal-tua",
};

const jam = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
});

export function IsiPantau({
  kuisId,
  jumlahSoal,
  siswa,
}: {
  kuisId: string;
  jumlahSoal: number;
  siswa: SiswaPantau[];
}) {
  const [semua, setSemua] = useState<SesiPantau[] | null>(null);
  const [terputus, setTerputus] = useState(false);
  const [gagal, setGagal] = useState(false);
  /** Jam server, karena jam laptop guru bisa meleset. */
  const [kini, setKini] = useState(0);
  const [disaring, setDisaring] = useState(false);

  useEffect(() => {
    let batal = false;
    let berhenti = () => {};
    let selisih = 0;
    let detak: ReturnType<typeof setInterval>;

    async function sambungkan() {
      const { tiket, kini } = await siapkanPantauan(kuisId);
      if (batal) return;
      selisih = kini - Date.now();
      setKini(kini);
      detak = setInterval(() => setKini(Date.now() + selisih), 1000);
      const lepas = await dengarSesi(
        kuisId,
        tiket,
        (semua, terputus) => {
          setSemua(semua);
          setTerputus(terputus);
        },
        () => setGagal(true),
      );
      if (batal) lepas();
      else berhenti = lepas;
    }
    sambungkan().catch(() => {
      if (!batal) setGagal(true);
    });
    return () => {
      batal = true;
      clearInterval(detak);
      berhenti();
    };
  }, [kuisId]);

  if (gagal) {
    return (
      <p role="alert" className="mt-8 font-semibold text-bata-tua">
        Sambungan pantauannya terputus. Muat ulang halaman ini buat menyambung lagi.
      </p>
    );
  }
  if (!semua) return <p className="mt-8">Menyambungkan...</p>;

  const perSiswa = terbaruPerSiswa(semua);
  // Siswa yang baru ditambahkan atau pindah kelas setelah halaman ini dibuka.
  const terdaftar = new Set(siswa.map((s) => s.nis));
  const susulan = [...perSiswa.values()]
    .filter((s) => !terdaftar.has(s.nis))
    .map(({ nis, nama }) => ({ nis, nama, kelas: "Di luar daftar kelas" }));
  const baris = [...siswa, ...susulan].map((s) => {
    const sesi = perSiswa.get(s.nis);
    return { ...s, sesi, status: statusPantau(sesi, kini) };
  });
  const jumlah = (status: StatusPantau) => baris.filter((b) => b.status === status).length;
  const perluDilihat = baris.filter(
    ({ sesi, status }) =>
      status === "terputus" ||
      status === "waktu-habis" ||
      Boolean(sesi && (sesi.dihentikan || sesi.pelanggaran.length > 0)),
  );
  const ringkasan = [
    ["Mengerjakan", jumlah("mengerjakan")],
    ["Terputus", jumlah("terputus")],
    ["Mengumpulkan", jumlah("selesai")],
    ["Belum mulai", jumlah("belum-mulai")],
  ] as const;

  return (
    <>
      {terputus && (
        <p role="alert" className="mt-8 rounded-xl border border-bata-tua p-4">
          <span className="font-semibold text-bata-tua">Internetmu terputus.</span> Status di
          bawah ini belum tentu yang terbaru, dan akan menyusul sendiri begitu tersambung.
        </p>
      )}
      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {ringkasan.map(([nama, angka]) => (
          <div key={nama} className="rounded-xl border border-garis bg-kartu p-4">
            <dt>{nama}</dt>
            <dd className="font-judul text-4xl font-semibold text-papan tabular-nums">
              {angka}
            </dd>
          </div>
        ))}
      </dl>

      <label className="mt-6 flex items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-bata"
          checked={disaring}
          onChange={(event) => setDisaring(event.target.checked)}
        />
        Cuma yang perlu dilihat ({perluDilihat.length})
      </label>

      <ul className="mt-4 grid gap-3">
        {(disaring ? perluDilihat : baris).map(({ nis, nama, kelas, sesi, status }) => {
          const terakhir = sesi?.pelanggaran.at(-1);
          return (
            <li key={nis} className="rounded-xl border border-garis bg-kartu p-4">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <div>
                  <p className="font-semibold">{nama}</p>
                  <p className="text-sm">
                    {kelas}, {nis}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {sesi && (
                    <span className="tabular-nums">
                      {sesi.terjawab} dari {jumlahSoal} dijawab
                    </span>
                  )}
                  {sesi && (status === "mengerjakan" || status === "terputus") && (
                    <span className="tabular-nums">
                      sisa {tulisSisa(Math.ceil((sesi.batasPada - kini) / 1000))}
                    </span>
                  )}
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-semibold ${GAYA_STATUS[status]}`}
                  >
                    {STATUS_PANTAU[status]}
                  </span>
                </div>
              </div>

              {sesi && terakhir && (
                <p className="mt-2 text-bata-tua">
                  {sesi.pelanggaran.length} pelanggaran, terakhir{" "}
                  {PELANGGARAN[terakhir.jenis].toLowerCase()} jam{" "}
                  {jam.format(terakhir.pada)}.
                  {sesi.dihentikan === "pelanggaran" && " Dikumpulkan otomatis."}
                </p>
              )}

              {sesi && (
                <details className="mt-2">
                  <summary className="w-fit cursor-pointer text-teal-tua underline">
                    Tindakan
                  </summary>
                  <div className="mt-3 flex flex-wrap items-start gap-3">
                    {(status === "mengerjakan" || status === "terputus") && (
                      <>
                        <FormAksi
                          aksi={izinkanPindahPerangkat.bind(null, kuisId, sesi.id)}
                          tombol="Izinkan pindah perangkat"
                          gaya="biasa"
                        />
                        <FormAksi
                          aksi={paksaKumpulSiswa.bind(null, kuisId, sesi.id)}
                          tombol="Kumpulkan sekarang"
                          gaya="bahaya"
                        />
                      </>
                    )}
                    {sesi.dihentikan && (
                      <FormAksi
                        aksi={bukaLagiUjian.bind(null, kuisId, sesi.id)}
                        tombol="Buka lagi"
                        gaya="biasa"
                      />
                    )}
                    <Link
                      href={`/guru/ujian/${kuisId}/hasil/${sesi.id}`}
                      className="py-2.5 text-teal-tua underline"
                    >
                      Lihat jawabannya
                    </Link>
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
