import { PROYEK_EMULATOR } from "@/lib/firebase-config";

export const GURU = { uid: "g1", nama: "Guru Tes" };

export async function kosongkanFirestore() {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error("Jalankan lewat: bun run test:emulator");
  const jawaban = await fetch(
    `http://${host}/emulator/v1/projects/${PROYEK_EMULATOR}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  if (!jawaban.ok) throw new Error(await jawaban.text());
}
