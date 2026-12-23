import Link from "next/link";

import { keluarGuru } from "@/features/auth/auth.actions";
import { wajibGuru } from "@/lib/sesi";

export default async function TataLetakGuru({ children }: LayoutProps<"/guru">) {
  const pengguna = await wajibGuru();

  return (
    <>
      <header className="bg-papan text-kertas">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <Link href="/guru" className="font-judul text-xl font-semibold">
            Portal guru
          </Link>
          <form action={keluarGuru} className="flex items-center gap-4">
            <span>{pengguna.nama}</span>
            <button className="rounded-full border border-kertas/50 px-4 py-2 text-sm font-semibold transition-colors hover:bg-teal">
              Keluar
            </button>
          </form>
        </div>
      </header>
      {children}
    </>
  );
}
