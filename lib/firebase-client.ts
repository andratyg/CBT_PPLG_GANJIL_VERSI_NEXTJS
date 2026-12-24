"use client";

import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  connectAuthEmulator,
  inMemoryPersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";

import { bacaKonfigPublik } from "./firebase-config";

let auth: Auth | undefined;

export function clientApp(): FirebaseApp {
  const [ada] = getApps();
  if (ada) return ada;
  // Next.js hanya mengganti process.env.NAMA yang ditulis lengkap.
  const konfig = bacaKonfigPublik({
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID:
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL,
  });
  return initializeApp(konfig);
}

export function clientAuth(): Auth {
  if (auth) return auth;
  // Token Firebase cukup di memori. Yang bertahan cuma cookie sesi httpOnly,
  // jadi komputer lab tidak menyimpan login guru di localStorage.
  auth = initializeAuth(clientApp(), { persistence: inMemoryPersistence });

  const emulator = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL;
  if (emulator) connectAuthEmulator(auth, emulator, { disableWarnings: true });
  return auth;
}
