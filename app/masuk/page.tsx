import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { FormMasuk } from "@/features/auth/form-masuk";
import { penggunaSekarang } from "@/lib/sesi";

export const metadata: Metadata = { title: "Masuk guru" };

export default async function HalamanMasuk() {
  if (await penggunaSekarang()) redirect("/guru");

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-sm">
        <h1 className="font-judul text-4xl font-semibold text-papan">
          Masuk guru
        </h1>
        <p className="mt-2">
          Akun guru dibuatkan admin. Belum punya? Hubungi admin sekolah.
        </p>
        <FormMasuk />
        <Link href="/" className="mt-6 inline-block text-teal-tua underline">
          Kembali ke beranda
        </Link>
      </div>
    </main>
  );
}
