import type { ComponentProps, ReactNode } from "react";

import type { HasilAksi } from "@/lib/aksi";

const GAYA_TOMBOL = {
  utama: "bg-papan text-kertas hover:bg-teal",
  biasa: "border border-papan text-papan hover:bg-papan hover:text-kertas",
  bahaya: "bg-bata-tua text-white hover:bg-papan",
};

export function Tombol({
  gaya = "utama",
  className = "",
  ...sisa
}: ComponentProps<"button"> & { gaya?: keyof typeof GAYA_TOMBOL }) {
  return (
    <button
      className={`w-fit rounded-full px-5 py-2.5 font-semibold transition-colors disabled:opacity-60 ${GAYA_TOMBOL[gaya]} ${className}`}
      {...sisa}
    />
  );
}

const GAYA_ISIAN =
  "mt-1 w-full rounded-lg border border-garis bg-white px-4 py-2.5 text-base font-normal";

export function Isian({
  label,
  bantuan,
  ...sisa
}: ComponentProps<"input"> & { label: string; bantuan?: string }) {
  return (
    <label className="block font-semibold">
      {label}
      <input className={GAYA_ISIAN} {...sisa} />
      {bantuan && <span className="mt-1 block text-sm font-normal">{bantuan}</span>}
    </label>
  );
}

export function Pilihan({
  label,
  children,
  ...sisa
}: ComponentProps<"select"> & { label: string }) {
  return (
    <label className="block font-semibold">
      {label}
      <select className={GAYA_ISIAN} {...sisa}>
        {children}
      </select>
    </label>
  );
}

export function Pesan({ hasil }: { hasil: HasilAksi }) {
  return (
    <p
      role={hasil && !hasil.ok ? "alert" : "status"}
      className={`font-medium empty:hidden ${hasil?.ok ? "text-teal-tua" : "text-bata-tua"}`}
    >
      {hasil?.pesan}
    </p>
  );
}

export function Kartu({ judul, children }: { judul?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-garis bg-kartu p-5">
      {judul && <h2 className="mb-3 text-lg font-semibold">{judul}</h2>}
      {children}
    </section>
  );
}
