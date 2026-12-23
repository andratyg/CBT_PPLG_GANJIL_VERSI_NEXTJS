import { z } from "zod";

export const PROYEK_EMULATOR = "demo-aksara";

const publikSchema = z.object({
  apiKey: z.string().min(1),
  authDomain: z.string().min(1),
  projectId: z.string().min(1),
  appId: z.string().min(1),
});

export type KonfigFirebase = z.infer<typeof publikSchema>;

/** Konfigurasi web Firebase. Nilai ini memang publik, bukan rahasia. */
export function bacaKonfigPublik(
  env: Record<string, string | undefined>,
): KonfigFirebase {
  if (env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL) {
    return {
      apiKey: "emulator",
      authDomain: "localhost",
      projectId: PROYEK_EMULATOR,
      appId: "emulator",
    };
  }

  const hasil = publikSchema.safeParse({
    apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
  if (!hasil.success) {
    throw new Error(
      "Konfigurasi Firebase belum lengkap. Isi NEXT_PUBLIC_FIREBASE_* sesuai .env.example.",
    );
  }
  return hasil.data;
}

export type KonfigAdmin =
  | { mode: "emulator"; projectId: string }
  | {
      mode: "asli";
      projectId: string;
      clientEmail: string;
      privateKey: string;
    };

/** Konfigurasi server. Private key hanya dibaca di sini. */
export function bacaKonfigAdmin(
  env: Record<string, string | undefined>,
): KonfigAdmin {
  const auth = env.FIREBASE_AUTH_EMULATOR_HOST;
  const firestore = env.FIRESTORE_EMULATOR_HOST;

  if (auth || firestore) {
    // Emulator menerima token palsu, jadi tidak boleh menyala di hosting.
    if (env.VERCEL) {
      throw new Error("Firebase Emulator tidak boleh dipakai di Vercel.");
    }
    if (!auth || !firestore) {
      throw new Error(
        "Emulator Auth dan Firestore harus menyala berdua, jangan salah satu.",
      );
    }
    return { mode: "emulator", projectId: PROYEK_EMULATOR };
  }

  const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = env.FIREBASE_CLIENT_EMAIL;
  // Vercel dan berkas .env sering menyimpan baris baru sebagai "\n" biasa.
  const privateKey = env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "Kunci server Firebase belum lengkap. Isi NEXT_PUBLIC_FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, dan FIREBASE_PRIVATE_KEY.",
    );
  }
  return { mode: "asli", projectId, clientEmail, privateKey };
}
