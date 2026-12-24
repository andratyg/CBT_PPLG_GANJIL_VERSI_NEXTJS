/** Mengisi Firebase Emulator dengan data contoh. Tidak bisa ke proyek asli. */
import { simpanPengguna } from "@/features/auth/auth.service";
import { aturBuka, buatKuis, koleksiKuis } from "@/features/kuis/kuis.service";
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

const ujian = await buatKuis(
  {
    judul: "Latihan Pengetahuan Umum",
    tipe: "kuis",
    rombelIds: [kelas.id],
    durasiMenit: 30,
    kkm: 75,
    mulaiPada: null,
    selesaiPada: null,
    acakSoal: true,
    tampilkanNilai: true,
  },
  { ...pelaku, email: guru.email, peran: "guru" },
  SOAL_CONTOH,
);
await aturBuka(ujian, true);
const token = (await koleksiKuis().doc(ujian).get()).get("token");

console.log(`Token ujian contoh: ${token}`);
console.log(`Siswa contoh: NIS ${SISWA_CONTOH[0].nis}, kodenya sama dengan NIS`);
console.log(`Akun contoh: ${guru.email}, password: ${PASSWORD_CONTOH}`);
process.exit(0);
