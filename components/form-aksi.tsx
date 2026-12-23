"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";

import type { HasilAksi } from "@/lib/aksi";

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
  const [hasil, kirim, menunggu] = useActionState(aksi, null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (hasil?.ok && kosongkan) form.current?.reset();
  }, [hasil, kosongkan]);

  return (
    <form
      ref={form}
      // `action` dipakai kalau JavaScript belum siap. Sesudahnya onSubmit yang
      // jalan, karena React mengosongkan isian setiap kali `action` selesai.
      action={kirim}
      onSubmit={(event) => {
        event.preventDefault();
        const isian = new FormData(event.currentTarget);
        startTransition(() => kirim(isian));
      }}
      className={className}
    >
      {children}
      <Tombol gaya={gaya} disabled={menunggu}>
        {menunggu ? "Sebentar..." : tombol}
      </Tombol>
      <Pesan hasil={menunggu ? null : hasil} />
    </form>
  );
}
