"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  JEDA_SIMPAN_DETIK,
  type JawabanSimpan,
  type Kiriman,
} from "./pengerjaan.schema";
import { bacaLokal, hapusLokal, tulisLokal } from "./simpanan-lokal";

const COBA_LAGI_MS = 15_000;
const COBA_KUMPUL_MS = 5_000;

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
}: {
  kuisId: string;
  sesiId: string;
  server: Kiriman;
  sisaDetik: number;
}) {
  const router = useRouter();
  const [isi, setIsi] = useState(() => bacaLokal(kuisId, sesiId, server));
  const [sisa, setSisa] = useState(sisaDetik);
  const [status, setStatus] = useState<StatusKirim>("aman");
  const isiTerbaru = useRef(isi);
  // Jam browser bisa diubah siswa, jadi yang dipakai performance.now().
  const habisPada = useRef<number | null>(null);
  const berhenti = useRef(false);

  const kirim = useCallback(
    (metode: "PUT" | "POST", keepalive = false) =>
      fetch(`/api/ujian/${kuisId}${metode === "POST" ? "/kumpul" : ""}`, {
        method: metode,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isiTerbaru.current),
        keepalive,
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
        const jawaban = await kirim("POST");
        if (jawaban.ok) return tutup();
        if (jawaban.status === 409) return setStatus("diambil-alih");
      } catch {
        // Internet putus. Jawabannya masih ada di localStorage.
      }
      await new Promise((lanjut) => setTimeout(lanjut, COBA_KUMPUL_MS));
    }
  }, [kirim, tutup]);

  // Kirim berkala. Jeda pertama diacak supaya satu kelas tidak bersamaan.
  useEffect(() => {
    let jadwal: ReturnType<typeof setTimeout>;

    async function simpan() {
      clearTimeout(jadwal);
      if (berhenti.current) return;
      let jeda = JEDA_SIMPAN_DETIK * 1000;
      try {
        const jawaban = await kirim("PUT");
        if (berhenti.current) return;
        if (jawaban.status === 409) {
          berhenti.current = true;
          return setStatus("diambil-alih");
        }
        if (jawaban.ok) {
          const hasil = (await jawaban.json()) as JawabanSimpan;
          if (hasil.selesai) return tutup();
          habisPada.current = performance.now() + hasil.sisaDetik * 1000;
          setStatus("aman");
        } else {
          jeda = COBA_LAGI_MS;
          if (jawaban.status !== 429) setStatus("putus");
        }
      } catch {
        jeda = COBA_LAGI_MS;
        if (!berhenti.current) setStatus("putus");
      }
      jadwal = setTimeout(simpan, jeda);
    }

    // Halaman ditutup atau dimuat ulang: titip jawaban terakhir ke browser.
    const titip = () => {
      if (!berhenti.current) kirim("PUT", true).catch(() => {});
    };

    jadwal = setTimeout(simpan, (0.3 + 0.7 * Math.random()) * JEDA_SIMPAN_DETIK * 1000);
    window.addEventListener("online", simpan);
    window.addEventListener("pagehide", titip);
    return () => {
      clearTimeout(jadwal);
      window.removeEventListener("online", simpan);
      window.removeEventListener("pagehide", titip);
    };
  }, [kirim, tutup]);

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
    tulisLokal(kuisId, sesiId, baru);
    setIsi(baru);
  };

  return { jawaban: isi.jawaban, sisa, status, jawab, kumpulkan };
}
