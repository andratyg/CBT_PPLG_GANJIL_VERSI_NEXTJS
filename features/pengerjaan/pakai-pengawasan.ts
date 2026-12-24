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
  {
    kuisId,
    sesiId,
    terakhir: terakhirAwal,
  }: { kuisId: string; sesiId: string; terakhir: JenisPelanggaran | null },
  lapor: (jenis: JenisPelanggaran) => void,
) {
  const [terbuka, setTerbuka] = useState(!aktif);
  const [terakhir, setTerakhir] = useState(aktif ? terakhirAwal : null);
  const [pernahTampil] = useState(() => aktif && pernahDibuka(kuisId, sesiId));
  const [gagal, setGagal] = useState(false);
  const dicatatPada = useRef(-Infinity);
  /** Sedang di luar ujian. Sekali keluar dihitung sekali, selama apa pun. */
  const diLuar = useRef(false);

  const catat = useEffectEvent((jenis: JenisPelanggaran) => {
    setTerbuka(false);
    if (performance.now() - dicatatPada.current < JEDA_MS) return;
    dicatatPada.current = performance.now();
    setTerakhir(jenis);
    lapor(jenis);
  });

  // Begitu soalnya pernah tampil, keluar tetap dihitung walau sedang dijeda.
  // Kalau tidak, siswa bebas pindah tab asal tidak menekan "Kembali ke ujian".
  const diawasi = aktif && (terbuka || pernahTampil || terakhir !== null);
  useEffect(() => {
    if (!diawasi) return;
    let tunggu: ReturnType<typeof setTimeout>;
    const kendali = new AbortController();
    const { signal } = kendali;
    const keluar = (jenis: JenisPelanggaran) => {
      if (diLuar.current) return;
      diLuar.current = true;
      catat(jenis);
    };
    const kembali = () => {
      diLuar.current = false;
    };
    // Layar HP yang mati sendiri waktu siswa membaca soal terhitung pindah tab.
    // Browser melepasnya tiap tabnya ditinggal, jadi diminta lagi waktu kembali.
    let penjaga: WakeLockSentinel | undefined;
    const jagaLayar = async () => {
      try {
        const baru = await navigator.wakeLock.request("screen");
        if (signal.aborted) return void baru.release();
        void penjaga?.release();
        penjaga = baru;
      } catch {
        // Browser lama, atau baterainya tipis. Ujiannya tetap jalan.
      }
    };
    void jagaLayar();

    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) return keluar("pindah-tab");
        kembali();
        void jagaLayar();
      },
      { signal },
    );
    window.addEventListener(
      "blur",
      () => {
        tunggu = setTimeout(() => {
          if (!document.hasFocus()) keluar("keluar-jendela");
        }, TUNGGU_FOKUS_MS);
      },
      { signal },
    );
    window.addEventListener("focus", kembali, { signal });
    // Ditutup, dimuat ulang, atau pindah ke situs lain di tab yang sama.
    // `capture` supaya didahulukan dari titipan jawaban, jadi cukup satu kiriman.
    window.addEventListener("pagehide", () => keluar("keluar-halaman"), {
      signal,
      capture: true,
    });
    window.addEventListener("pageshow", kembali, { signal });
    // Tombol kembali cuma mengganti isi halaman, tanpa `pagehide`. Dimuat dari
    // awal supaya kalau siswa maju lagi, hitungannya dari server, bukan cache.
    window.addEventListener(
      "popstate",
      () => {
        keluar("keluar-halaman");
        window.location.reload();
      },
      { signal },
    );

    // Tarik ke bawah di HP memuat ulang halaman, padahal siswanya cuma menggulir.
    const { style } = document.documentElement;
    style.overscrollBehavior = "none";
    return () => {
      clearTimeout(tunggu);
      kendali.abort();
      void penjaga?.release();
      style.overscrollBehavior = "";
    };
  }, [diawasi]);

  // Yang ini cuma berlaku selama soalnya kelihatan.
  useEffect(() => {
    if (!aktif || !terbuka) return;
    const kendali = new AbortController();
    const dengar = (
      sasaran: EventTarget,
      nama: string,
      kerja: (event: Event) => void,
    ) => sasaran.addEventListener(nama, kerja, { signal: kendali.signal });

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
    return () => kendali.abort();
  }, [aktif, terbuka]);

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
