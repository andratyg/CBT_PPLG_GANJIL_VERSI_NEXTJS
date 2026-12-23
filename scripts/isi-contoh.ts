/** Mengisi Firebase Emulator dengan akun contoh. Tidak bisa ke proyek asli. */
import { simpanPengguna } from "@/features/auth/auth.service";
import { adminAuth, db } from "@/lib/firebase-admin";
import { bacaKonfigAdmin } from "@/lib/firebase-config";
import { AKUN_CONTOH, PASSWORD_CONTOH } from "@/tests/akun-contoh";

if (bacaKonfigAdmin(process.env).mode !== "emulator") {
  console.error("Skrip ini cuma buat emulator. Pakai lewat: bun run coba");
  process.exit(1);
}

const { guru, admin, tanpaPeran } = AKUN_CONTOH;
await simpanPengguna({ ...guru, peran: "guru", password: PASSWORD_CONTOH });
await simpanPengguna({ ...admin, peran: "admin", password: PASSWORD_CONTOH });
await adminAuth().createUser({
  email: tanpaPeran.email,
  password: PASSWORD_CONTOH,
});
await db().doc("pengaturan/umum").set({
  namaAplikasi: "Aksara CBT",
  namaSekolah: "Sekolah Contoh",
});

console.log(`Akun contoh: ${guru.email}, password: ${PASSWORD_CONTOH}`);
process.exit(0);
