/**
 * Membuat atau memperbarui akun guru dan admin.
 *
 *   bun run buat-pengguna --email=guru@sekolah.sch.id --nama="Nama Guru" --peran=guru
 *
 * Password diketik saat diminta dan tidak pernah disimpan di berkas mana pun.
 */
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";

import {
  passwordBaruSchema,
  penggunaBaruSchema,
} from "@/features/auth/auth.schema";
import { cariPengguna, simpanPengguna } from "@/features/auth/auth.service";
import { bacaKonfigAdmin } from "@/lib/firebase-config";

async function tanya(pertanyaan: string): Promise<string> {
  const baris = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await baris.question(pertanyaan);
  } finally {
    baris.close();
  }
}

/** Sama seperti tanya, tapi yang diketik tidak muncul di layar. */
async function tanyaRahasia(pertanyaan: string): Promise<string> {
  process.stdout.write(pertanyaan);
  const bisu = new Writable({ write: (_isi, _kode, selesai) => selesai() });
  const baris = createInterface({
    input: process.stdin,
    output: bisu,
    terminal: true,
  });
  try {
    return await baris.question("");
  } finally {
    baris.close();
    process.stdout.write("\n");
  }
}

function berhenti(pesan: string): never {
  console.error(pesan);
  process.exit(1);
}

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    nama: { type: "string" },
    peran: { type: "string" },
  },
});

const input = penggunaBaruSchema.safeParse(values);
if (!input.success) {
  berhenti(
    `Isian belum benar: ${input.error.issues.map((i) => i.path.join(".")).join(", ")}\n` +
      'Contoh: bun run buat-pengguna --email=guru@sekolah.sch.id --nama="Nama Guru" --peran=guru',
  );
}

const { projectId } = bacaKonfigAdmin(process.env);
const lama = await cariPengguna(input.data.email);

console.log(`Proyek Firebase: ${projectId}`);
console.log(
  lama
    ? `${input.data.email} sudah ada. Nama dan perannya diganti jadi "${input.data.nama}" (${input.data.peran}), passwordnya tetap.`
    : `${input.data.email} akan dibuat sebagai ${input.data.peran}.`,
);
if ((await tanya("Lanjut? Ketik ya: ")).trim().toLowerCase() !== "ya") {
  berhenti("Dibatalkan, tidak ada yang berubah.");
}

let password: string | undefined;
if (!lama) {
  const isian = passwordBaruSchema.safeParse(
    await tanyaRahasia("Password (tidak akan tampil): "),
  );
  if (!isian.success) berhenti(isian.error.issues[0].message);
  if ((await tanyaRahasia("Ulangi password: ")) !== isian.data) {
    berhenti("Passwordnya tidak sama. Ulangi dari awal.");
  }
  password = isian.data;
}

const { baru } = await simpanPengguna({ ...input.data, password });
console.log(baru ? "Akun dibuat." : "Akun diperbarui. Ia perlu masuk ulang.");
process.exit(0);
