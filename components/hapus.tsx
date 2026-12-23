import type { HasilAksi } from "@/lib/aksi";

import { FormAksi } from "./form-aksi";

/** Tombol hapus dua langkah: dibuka dulu, baru dikonfirmasi. */
export function Hapus({
  label,
  peringatan,
  aksi,
}: {
  label: string;
  peringatan: string;
  aksi: (lama: HasilAksi, form: FormData) => Promise<HasilAksi>;
}) {
  return (
    <details>
      <summary className="w-fit cursor-pointer font-semibold text-bata-tua underline">
        {label}
      </summary>
      <p className="my-3">{peringatan}</p>
      <FormAksi aksi={aksi} tombol={`Ya, ${label.toLowerCase()}`} gaya="bahaya" />
    </details>
  );
}
