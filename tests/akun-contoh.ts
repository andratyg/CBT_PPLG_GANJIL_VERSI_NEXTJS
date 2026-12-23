import type { Soal } from "@/features/kuis/soal.schema";

/** Cuma dipakai di Firebase Emulator. */
export const PASSWORD_CONTOH = "contoh-emulator";

export const AKUN_CONTOH = {
  guru: { email: "guru@contoh.test", nama: "Guru Contoh" },
  admin: { email: "admin@contoh.test", nama: "Admin Contoh" },
  tanpaPeran: { email: "orang-asing@contoh.test" },
};

/** Nama karangan. Kelas pertama aktivasinya dibuka oleh `bun run coba`. */
export const SISWA_CONTOH = [
  { nis: "10000001", nama: "Ani Contoh", rombel: "XI Contoh 1", rayon: "Rayon 1" },
  { nis: "10000002", nama: "Budi Contoh", rombel: "XI Contoh 1", rayon: "Rayon 2" },
  { nis: "10000003", nama: "Cici Contoh", rombel: "XI Contoh 2", rayon: "Rayon 1" },
];

export const SOAL_CONTOH: Soal[] = [
  {
    id: "contoh01",
    jenis: "pg",
    pertanyaan: "Ibu kota Jawa Barat adalah ...",
    pilihan: { A: "Bogor", B: "Bandung", C: "Bekasi", D: "Cirebon" },
    kunci: "B",
    bobot: null,
  },
  {
    id: "contoh02",
    jenis: "pg",
    pertanyaan: "Hasil dari 12 x 12 adalah ...",
    pilihan: { A: "122", B: "124", C: "142", D: "144" },
    kunci: "D",
    bobot: null,
  },
  {
    id: "contoh03",
    jenis: "esai",
    pertanyaan: "Ceritakan satu kebiasaan yang bikin belajarmu lebih mudah.",
    bobot: null,
  },
];
