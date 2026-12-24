"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  JEDA_SIMPAN_DETIK,
  type JawabanSimpan,
  type JenisPelanggaran,
  type Kiriman,
} from "./pengerjaan.schema";
import {
  bacaAntrean,
  bacaLokal,
  hapusLokal,
  tulisAntrean,
  tulisLokal,
} from "./simpanan-lokal";

const COBA_LAGI_MS = 15_000;
const COBA_KUMPUL_MS = 5_000;
/** Lebih dari jeda minimal di server. */
const COBA_LAPOR_MS = 2_000;
const BATAS_KIRIM_MS = 20_000;

export type StatusKirim = "aman" | "putus" | "mengumpulkan" | "diambil-alih";

/**
 * Mengurus jawaban, sisa waktu, dan pengiriman ke server. Tiap jawaban
 * langsung masuk localStorage, lalu semuanya dikirim sekaligus tiap menit.
 */
export function usePengerjaan({
  kuisId,
  sesiId,
  server,
  sisaDetik,
  pelanggaran: pelanggaranAwal,
  terakhir,
  babak,
}: {
  kuisId: string;
  sesiId: string;
  server: Kiriman;
  sisaDetik: number;
  pelanggaran: number;
  terakhir: JenisPelanggaran | null;
  babak: number;
}) {
  const router = useRouter();
  const [isi, setIsi] = useState(() => bacaLokal(kuisId, sesiId, server));
  const [sisa, setSisa] = useState(sisaDetik);
  const [status, setStatus] = useState<StatusKirim>("aman");
  const [tertunda] = useState(() =>
    bacaAntrean(kuisId, sesiId, { babak, tercatat: pelanggaranAwal }),
  );
  const [pelanggaran, setPelanggaran] = useState(pelanggaranAwal + tertunda.length);
  /** Pelanggaran yang belum sampai ke server, misalnya karena internet putus. */
  const antrean = useRef<JenisPelanggaran[]>([...tertunda]);
  const tercatat = useRef(pelanggaranAwal);
  const simpanSekarang = useRef(() => {});
  const sudahDititip = useRef(false);
  const isiTerbaru = useRef(isi);
  // Jam browser bisa diubah siswa, jadi yang dipakai performance.now().
  const habisPada = useRef<number | null>(null);
  const berhenti = useRef(false);

  const kirim = useCallback(
    (tujuan: "simpan" | "kumpul" | "pelanggaran", keepalive = false) =>
      fetch(`/api/ujian/${kuisId}${tujuan === "simpan" ? "" : `/${tujuan}`}`, {
        method: tujuan === "simpan" ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...isiTerbaru.current,
          ...(tujuan === "pelanggaran" && {
            jenis: antrean.current.slice(0, 20),
            dasar: tercatat.current,
          }),
        }),
        keepalive,
        // Koneksi yang menggantung dianggap putus, lalu dicoba lagi.
        signal: keepalive ? undefined : AbortSignal.timeout(BATAS_KIRIM_MS),
      }),
    [kuisId],
  );

  const tutup = useCallback(() => {
    berhenti.current = true;
    hapusLokal(kuisId, sesiId);
    router.replace(`/siswa/ujian/${kuisId}/hasil`);
  }, [kuisId, sesiId, router]);

  const kumpulkan = useCallback(async () => {
    if (berhenti.current) return;
    berhenti.current = true;
    setStatus("mengumpulkan");
    for (;;) {
      try {
        const jawaban = await kirim("kumpul");
        if (jawaban.ok) return tutup();
        if (jawaban.status === 409) return setStatus("diambil-alih");
      } catch {
        // Internet putus. Jawabannya masih ada di localStorage.
      }
      await new Promise((lanjut) => setTimeout(lanjut, COBA_KUMPUL_MS));
    }
  }, [kirim, tutup]);

  const simpanAntrean = useCallback(
    () =>
      tulisAntrean(kuisId, sesiId, {
        babak,
        dasar: tercatat.current,
        jenis: antrean.current.slice(0, 20),
      }),
    [kuisId, sesiId, babak],
  );

  /** Halaman ditinggal: browser yang mengirimkan, walau halamannya sudah hilang. */
  const titip = useCallback(() => {
    if (berhenti.current) return;
    sudahDititip.current = true;
    const ada = antrean.current.length > 0;
    kirim(ada ? "pelanggaran" : "simpan", true).catch(() => {});
  }, [kirim]);

  // Kirim berkala. Jeda pertama diacak supaya satu kelas tidak bersamaan.
  useEffect(() => {
    let jadwal: ReturnType<typeof setTimeout>;
    let sibuk = false;

    async function simpan() {
      // Yang datang selama masih mengirim ikut kiriman berikutnya.
      if (berhenti.current || sibuk) return;
      clearTimeout(jadwal);
      sibuk = true;
      sudahDititip.current = false;
      let jeda = JEDA_SIMPAN_DETIK * 1000;
      const dilaporkan = Math.min(antrean.current.length, 20);
      try {
        const jawaban = await kirim(dilaporkan > 0 ? "pelanggaran" : "simpan");
        if (berhenti.current) return;
        if (jawaban.status === 409) {
          berhenti.current = true;
          return setStatus("diambil-alih");
        }
        if (jawaban.ok) {
          const hasil = (await jawaban.json()) as JawabanSimpan;
          antrean.current.splice(0, dilaporkan);
          tercatat.current = hasil.pelanggaran;
          simpanAntrean();
          setPelanggaran(hasil.pelanggaran + antrean.current.length);
          if (hasil.selesai) return tutup();
          habisPada.current = performance.now() + hasil.sisaDetik * 1000;
          setStatus("aman");
          if (antrean.current.length > 0) jeda = COBA_LAPOR_MS;
        } else {
          jeda = jawaban.status === 429 ? COBA_LAPOR_MS : COBA_LAGI_MS;
          if (jawaban.status !== 429) setStatus("putus");
        }
      } catch {
        jeda = COBA_LAGI_MS;
        if (!berhenti.current) setStatus("putus");
      } finally {
        sibuk = false;
      }
      jadwal = setTimeout(simpan, jeda);
    }

    const titipTerakhir = () => {
      if (!sudahDititip.current) titip();
    };
    simpanSekarang.current = simpan;

    jadwal = setTimeout(
      simpan,
      antrean.current.length > 0
        ? 0
        : (0.3 + 0.7 * Math.random()) * JEDA_SIMPAN_DETIK * 1000,
    );
    window.addEventListener("online", simpan);
    window.addEventListener("pagehide", titipTerakhir);
    return () => {
      clearTimeout(jadwal);
      window.removeEventListener("online", simpan);
      window.removeEventListener("pagehide", titipTerakhir);
    };
  }, [kirim, titip, tutup, simpanAntrean]);

  useEffect(() => {
    habisPada.current ??= performance.now() + sisaDetik * 1000;
    const detak = setInterval(() => {
      const tinggal = Math.max(
        0,
        Math.ceil((habisPada.current! - performance.now()) / 1000),
      );
      setSisa(tinggal);
      if (tinggal === 0) void kumpulkan();
    }, 1000);
    return () => clearInterval(detak);
  }, [sisaDetik, kumpulkan]);

  // Kalau ujian yang sama terbuka di dua tab, keduanya memakai yang terbaru.
  useEffect(() => {
    const samakan = () => {
      isiTerbaru.current = bacaLokal(kuisId, sesiId, isiTerbaru.current);
      setIsi(isiTerbaru.current);
    };
    window.addEventListener("storage", samakan);
    return () => window.removeEventListener("storage", samakan);
  }, [kuisId, sesiId]);

  const jawab = (soalId: string, jawaban: string) => {
    const baru = {
      urut: isiTerbaru.current.urut + 1,
      jawaban: { ...isiTerbaru.current.jawaban, [soalId]: jawaban },
    };
    isiTerbaru.current = baru;
    sudahDititip.current = false;
    tulisLokal(kuisId, sesiId, baru);
    setIsi(baru);
  };

  const lapor = useCallback(
    (jenis: JenisPelanggaran) => {
      if (berhenti.current) return;
      antrean.current.push(jenis);
      simpanAntrean();
      setPelanggaran((n) => n + 1);
      // Kiriman biasa dibatalkan browser kalau halamannya ditutup.
      if (jenis === "keluar-halaman") titip();
      else simpanSekarang.current();
    },
    [simpanAntrean, titip],
  );

  return {
    jawaban: isi.jawaban,
    sisa,
    status,
    jawab,
    kumpulkan,
    pelanggaran,
    terakhir: tertunda.at(-1) ?? terakhir,
    lapor,
  };
}
