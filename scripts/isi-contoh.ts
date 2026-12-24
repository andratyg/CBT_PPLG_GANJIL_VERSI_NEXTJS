/** Mengisi Firebase Emulator dengan data contoh. Tidak bisa ke proyek asli. */
import { simpanPengguna } from "@/features/auth/auth.service";
import type { PengaturanKuis } from "@/features/kuis/kuis.schema";
import { aturBuka, buatKuis, kuisUntukSiswa } from "@/features/kuis/kuis.service";
import {
  kumpulkan,
  mulaiSesi,
  simpanJawaban,
} from "@/features/pengerjaan/sesi.service";
import { LAMA_AKTIVASI } from "@/features/rombel/rombel.schema";
import { aturAktivasi, daftarRombel } from "@/features/rombel/rombel.service";
import { imporSiswa } from "@/features/siswa/impor.service";
import { adminAuth, db } from "@/lib/firebase-admin";
import { bacaKonfigAdmin } from "@/lib/firebase-config";
import {
  AKUN_CONTOH,
  PASSWORD_CONTOH,
  SISWA_CONTOH,
  SOAL_CONTOH,
} from "@/tests/akun-contoh";

if (bacaKonfigAdmin(process.env).mode !== "emulator") {
  console.error("Skrip ini cuma buat emulator. Pakai lewat: bun run coba");
  process.exit(1);
}

const { guru, admin, tanpaPeran } = AKUN_CONTOH;
const { uid } = await simpanPengguna({
  ...guru,
  peran: "guru",
  password: PASSWORD_CONTOH,
});
await simpanPengguna({ ...admin, peran: "admin", password: PASSWORD_CONTOH });
await adminAuth().createUser({
  email: tanpaPeran.email,
  password: PASSWORD_CONTOH,
});
await db().doc("pengaturan/umum").set({
  namaAplikasi: "Aksara CBT",
  namaSekolah: "Sekolah Contoh",
});

const pelaku = { uid, nama: guru.nama };
await imporSiswa(SISWA_CONTOH, pelaku);
const [kelas] = await daftarRombel();
await aturAktivasi(kelas.id, LAMA_AKTIVASI["1-jam"].ms, pelaku);

const pengaturan: PengaturanKuis = {
  judul: "Latihan Pengetahuan Umum",
  tipe: "kuis",
  rombelIds: [kelas.id],
  durasiMenit: 30,
  kkm: 75,
  mulaiPada: null,
  selesaiPada: null,
  acakSoal: true,
  tampilkanNilai: true,
  antiContek: true,
  maksPelanggaran: 3,
};

async function bukaUjian(ubahan: Partial<PengaturanKuis> = {}) {
  const id = await buatKuis(
    { ...pengaturan, ...ubahan },
    { ...pelaku, email: guru.email, peran: "guru" },
    SOAL_CONTOH,
  );
  await aturBuka(id, true);
  return (await kuisUntukSiswa(id))!;
}

// Ujian yang sudah ada isinya, buat mencoba menilai esai dan mengunduh Excel.
const uts = await bukaUjian({ judul: "UTS Contoh", tipe: "ujian" });
const { nis, nama } = SISWA_CONTOH[1];
const sesi = await mulaiSesi(
  uts,
  { nis, nama, rombelId: kelas.id, versiKode: 0, wajibGanti: false },
  null,
);
if (!sesi.selesai) {
  const kiriman = {
    urut: 1,
    jawaban: { contoh01: "B", contoh02: "A", contoh03: "Mencatat ulang dengan kata sendiri." },
  };
  const laporan = { jenis: ["pindah-tab" as const], dasar: 0 };
  await simpanJawaban(uts.id, sesi.sesiId, sesi.kunci, kiriman, laporan);
  await kumpulkan(uts.id, sesi.sesiId, sesi.kunci, kiriman);
}

const { token } = await bukaUjian();
console.log(`Token ujian contoh: ${token}`);
console.log(`Siswa contoh: NIS ${SISWA_CONTOH[0].nis}, kodenya sama dengan NIS`);
console.log(`Akun contoh: ${guru.email}, password: ${PASSWORD_CONTOH}`);
process.exit(0);
