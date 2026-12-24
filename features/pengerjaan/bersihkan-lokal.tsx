"use client";

import { useEffect } from "react";

import { buangPunyaLain, hapusLokal } from "./simpanan-lokal";

/**
 * Membuang jawaban siswa sebelumnya dari browser ini. Kalau `kuisId` dan
 * `sesiId` diisi, ujian itu sudah selesai, jadi jawabannya ikut dibuang.
 */
export function BersihkanLokal({
  nis,
  kuisId,
  sesiId,
}: {
  nis: string;
  kuisId?: string;
  sesiId?: string;
}) {
  useEffect(() => {
    buangPunyaLain(nis);
    if (kuisId && sesiId) hapusLokal(kuisId, sesiId);
  }, [nis, kuisId, sesiId]);
  return null;
}
