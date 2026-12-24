/**
 * Mengisi proyek Firebase yang masih kosong dari berkas cadangan.
 *
 *   bun run pulihkan --berkas=cadangan-cbt-2026-12-24.json
 */
import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

import {
  bacaCadangan,
  databaseKosong,
  pulihkan,
} from "@/features/cadangan/cadangan.service";
import { bacaKonfigAdmin } from "@/lib/firebase-config";

function berhenti(pesan: string): never {
  console.error(pesan);
  process.exit(1);
}

const { values } = parseArgs({ options: { berkas: { type: "string" } } });
if (!values.berkas) berhenti("Contoh: bun run pulihkan --berkas=cadangan.json");

const cadangan = bacaCadangan(await readFile(values.berkas, "utf8"));
if (!cadangan.success) berhenti("Berkas ini bukan cadangan dari aplikasi ini.");
if (!(await databaseKosong())) {
  berhenti("Proyek ini sudah ada isinya. Pulihkan cuma ke proyek yang masih kosong.");
}

const { dokumen, dibuat } = cadangan.data;
console.log(`Proyek Firebase: ${bacaKonfigAdmin(process.env).projectId}`);
console.log(`Cadangan dari ${dibuat}, isinya ${Object.keys(dokumen).length} dokumen.`);
const baris = createInterface({ input: process.stdin, output: process.stdout });
const setuju = await baris.question("Lanjut? Ketik ya: ");
baris.close();
if (setuju.trim().toLowerCase() !== "ya") {
  berhenti("Dibatalkan, tidak ada yang berubah.");
}

console.log(`${await pulihkan(dokumen)} dokumen dipulihkan.`);
console.log(
  "Akun guru dan admin tidak ikut. Buat lagi dengan: bun run buat-pengguna\n" +
    "Di proyek yang beda, ujian lama cuma kelihatan oleh admin.",
);
process.exit(0);
