"use client";

import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { useActionState } from "react";

import { clientAuth } from "@/lib/firebase-client";
import { cobaKirim } from "@/lib/pakai-aksi";

import { masukGuru } from "./auth.actions";
import { pesanGagalMasuk } from "./auth.pesan";
import { masukSchema } from "./auth.schema";

type Keadaan = { email: string; pesan: string };

async function kirim(_: Keadaan, form: FormData): Promise<Keadaan> {
  const email = String(form.get("email") ?? "").trim();
  const input = masukSchema.safeParse({ email, password: form.get("password") });
  if (!input.success) return { email, pesan: input.error.issues[0].message };

  let idToken: string;
  try {
    const auth = clientAuth();
    const { user } = await signInWithEmailAndPassword(
      auth,
      input.data.email,
      input.data.password,
    );
    idToken = await user.getIdToken();
    // Setelah ini yang dipakai cuma cookie sesi dari server.
    await signOut(auth);
  } catch (error) {
    return { email, pesan: pesanGagalMasuk((error as { code?: string }).code) };
  }

  const { pesan } = await cobaKirim(() => masukGuru(idToken));
  return { email, pesan };
}

const gayaInput =
  "mt-1 w-full rounded-lg border border-garis bg-kartu px-4 py-3 text-base";

export function FormMasuk() {
  const [keadaan, aksi, menunggu] = useActionState(kirim, {
    email: "",
    pesan: "",
  });

  return (
    <form action={aksi} noValidate className="mt-8 grid gap-5">
      <label className="font-semibold">
        Email
        <input
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={keadaan.email}
          aria-describedby="pesan-masuk"
          className={gayaInput}
        />
      </label>
      <label className="font-semibold">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          aria-describedby="pesan-masuk"
          className={gayaInput}
        />
      </label>
      <p
        id="pesan-masuk"
        role="alert"
        className="font-medium text-bata-tua empty:hidden"
      >
        {menunggu ? "" : keadaan.pesan}
      </p>
      <button
        disabled={menunggu}
        className="rounded-full bg-bata-tua px-6 py-3 font-semibold text-white transition-colors hover:bg-papan disabled:opacity-60"
      >
        {menunggu ? "Sebentar..." : "Masuk"}
      </button>
    </form>
  );
}
