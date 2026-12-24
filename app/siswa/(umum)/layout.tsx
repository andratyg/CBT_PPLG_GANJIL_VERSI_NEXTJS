import { keluarSiswa } from "@/features/akses-siswa/akses.actions";
import { BersihkanLokal } from "@/features/pengerjaan/bersihkan-lokal";
import { siswaSekarang } from "@/lib/sesi-siswa";

// Pengecekannya ada di tiap halaman, karena halaman ganti kode punya syarat
// yang berbeda dari halaman lain.
export default async function TataLetakSiswa({ children }: LayoutProps<"/siswa">) {
  const siswa = await siswaSekarang();

  return (
    <>
      {siswa && <BersihkanLokal nis={siswa.nis} />}
      <header className="bg-papan text-kertas">
        <form
          action={keluarSiswa}
          className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4 px-4 py-4"
        >
          <span className="font-semibold">{siswa?.nama}</span>
          <button className="rounded-full border border-kertas/50 px-4 py-2 text-sm font-semibold transition-colors hover:bg-teal">
            Keluar
          </button>
        </form>
      </header>
      {children}
    </>
  );
}
