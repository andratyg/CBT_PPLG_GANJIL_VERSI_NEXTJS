"use client";

import { unstable_rethrow } from "next/navigation";
import {
  useActionState,
  useState,
  useTransition,
  type FormEvent,
} from "react";

type Gagal = { ok: false; pesan: string };

const PESAN_PUTUS =
  "Belum ada jawaban dari server. Cek internetnya, lalu coba lagi.";

/**
 * Tanpa ini, satu kiriman yang gagal karena internet putus mengganti seluruh
 * halaman dengan halaman error, dan semua yang sudah diketik hilang.
 */
export async function cobaKirim<Hasil>(
  kirim: () => Promise<Hasil>,
  pesan = PESAN_PUTUS,
): Promise<Hasil | Gagal> {
  try {
    return await kirim();
  } catch (error) {
    // redirect() dari server juga datang sebagai error, dan harus diteruskan.
    unstable_rethrow(error);
    return { ok: false, pesan };
  }
}

/** Menjalankan Server Action dari formulir, tanpa mengosongkan isiannya. */
export function usePakaiAksi<Hasil>(
  aksi: (lama: Hasil | null, form: FormData) => Promise<Hasil | null>,
  pesanPutus?: string,
) {
  // Cuma dipakai kalau tombolnya ditekan sebelum JavaScript siap.
  const [awal, tanpaJavaScript] = useActionState(aksi, null);
  const [hasil, setHasil] = useState<Hasil | Gagal | null>(awal as Hasil | null);
  const [menunggu, mulai] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const isian = new FormData(event.currentTarget);
    mulai(async () => {
      setHasil(await cobaKirim(() => aksi(null, isian), pesanPutus));
    });
  };

  return { hasil, menunggu, form: { action: tanpaJavaScript, onSubmit } };
}
