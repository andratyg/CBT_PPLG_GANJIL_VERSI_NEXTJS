import { useEffect, useEffectEvent, useRef, useState } from "react";

import type { JenisPelanggaran } from "./pengerjaan.schema";
import { pernahDibuka, tandaiDibuka } from "./simpanan-lokal";

/** Satu gerakan sering memicu beberapa kejadian sekaligus. Dihitung sekali. */
const JEDA_MS = 2000;
/** Pindah fokus sebentar di halaman yang sama bukan pelanggaran. */
const TUNGGU_FOKUS_MS = 150;

const layarPenuh = () => Boolean(document.fullscreenElement);
/** iPhone dan beberapa tablet tidak punya layar penuh. */
const bisaLayarPenuh = () => document.fullscreenEnabled;

/**
 * Mengawasi browser siswa. Soalnya cuma boleh tampil selama `terbuka`.
 * Semua ini bisa diakali, jadi hasilnya laporan buat pengawas, bukan bukti.
 */
export function usePengawasan(
  aktif: boolean,
  { kuisId, sesiId }: { kuisId: string; sesiId: string },
  lapor: (jenis: JenisPelanggaran) => void,
) {
  const [terbuka, setTerbuka] = useState(!aktif);
  // Memuat ulang halaman menutup soal tanpa dicatat. Supaya itu tidak jadi
  // jalan buat pindah tab, gerbangnya ikut diawasi sampai ada yang tercatat.
  const [dimuatUlang] = useState(() => aktif && pernahDibuka(kuisId, sesiId));
  const [terakhir, setTerakhir] = useState<JenisPelanggaran | null>(null);
  const [gagal, setGagal] = useState(false);
  const dicatatPada = useRef(-Infinity);

  const catat = useEffectEvent((jenis: JenisPelanggaran) => {
    setTerbuka(false);
    if (performance.now() - dicatatPada.current < JEDA_MS) return;
    dicatatPada.current = performance.now();
    setTerakhir(jenis);
    lapor(jenis);
  });

  const diawasi = aktif && (terbuka || (dimuatUlang && terakhir === null));
  useEffect(() => {
    if (!diawasi) return;
    let tunggu: ReturnType<typeof setTimeout>;
    const kendali = new AbortController();
    const hentikan = () => {
      clearTimeout(tunggu);
      kendali.abort();
    };
    const dengar = (
      sasaran: EventTarget,
      nama: string,
      kerja: (event: Event) => void,
    ) => sasaran.addEventListener(nama, kerja, { signal: kendali.signal });

    dengar(document, "visibilitychange", () => {
      if (document.hidden) catat("pindah-tab");
    });
    dengar(window, "blur", () => {
      tunggu = setTimeout(() => {
        if (!document.hasFocus()) catat("keluar-jendela");
      }, TUNGGU_FOKUS_MS);
    });
    // Memuat ulang atau menutup halaman bukan pindah tab. Kalau halamannya
    // kembali dari cache browser, siswa masuk lagi lewat tombol.
    dengar(window, "pagehide", () => {
      kendali.abort();
      setTerbuka(false);
    });
    // Selagi di gerbang, soalnya tidak kelihatan. Jadi cukup yang di atas.
    if (!terbuka) return hentikan;
    dengar(document, "fullscreenchange", () => {
      if (!layarPenuh()) catat("keluar-layar-penuh");
    });
    for (const nama of ["copy", "cut", "paste"]) {
      dengar(document, nama, (event) => {
        event.preventDefault();
        catat("salin-tempel");
      });
    }
    for (const nama of ["contextmenu", "dragstart"]) {
      dengar(document, nama, (event) => event.preventDefault());
    }
    dengar(window, "beforeprint", () => catat("cetak"));
    dengar(document, "keyup", (event) => {
      if ((event as KeyboardEvent).key === "PrintScreen") catat("tangkap-layar");
    });
    return hentikan;
  }, [diawasi, terbuka]);

  useEffect(
    () => () => {
      if (aktif && layarPenuh()) void document.exitFullscreen();
    },
    [aktif],
  );

  /** Harus dari klik siswa, karena browser menolak layar penuh tanpa itu. */
  const masuk = async () => {
    try {
      if (bisaLayarPenuh() && !layarPenuh()) {
        await document.documentElement.requestFullscreen();
      }
      setGagal(false);
      tandaiDibuka(kuisId, sesiId);
      setTerbuka(true);
    } catch {
      setGagal(true);
    }
  };

  return { terbuka, terakhir, gagal, masuk };
}
