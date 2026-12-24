"use client";

import { useEffect, useRef, type ReactNode } from "react";

import type { HasilAksi } from "@/lib/aksi";
import { usePakaiAksi } from "@/lib/pakai-aksi";

import { Pesan, Tombol } from "./dasar";

/**
 * Formulir buat Server Action yang menjawab HasilAksi. Isiannya tetap ada
 * kalau ditolak, dan cuma dikosongkan setelah berhasil kalau `kosongkan`.
 */
export function FormAksi({
  aksi,
  tombol,
  gaya,
  kosongkan = false,
  className = "grid gap-4",
  children,
}: {
  aksi: (lama: HasilAksi, form: FormData) => Promise<HasilAksi>;
  tombol: string;
  gaya?: "utama" | "biasa" | "bahaya";
  kosongkan?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const { hasil, menunggu, form } = usePakaiAksi(aksi);
  const elemen = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (hasil?.ok && kosongkan) elemen.current?.reset();
  }, [hasil, kosongkan]);

  return (
    <form ref={elemen} {...form} className={className}>
      {children}
      <Tombol gaya={gaya} disabled={menunggu}>
        {menunggu ? "Sebentar..." : tombol}
      </Tombol>
      <Pesan hasil={menunggu ? null : hasil} />
    </form>
  );
}
