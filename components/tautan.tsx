import Link from "next/link";
import type { ComponentProps } from "react";

/** Tautan yang tampil sebagai tombol utama. */
export function TautanTombol(sisa: ComponentProps<typeof Link>) {
  return (
    <Link
      className="w-fit rounded-full bg-papan px-5 py-2.5 font-semibold text-kertas transition-colors hover:bg-teal-tua"
      {...sisa}
    />
  );
}
