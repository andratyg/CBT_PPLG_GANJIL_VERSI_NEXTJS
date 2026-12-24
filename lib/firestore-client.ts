"use client";

import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";

import { clientApp } from "./firebase-client";

let firestore: Firestore | undefined;

/** Terpisah dari firebase-client, supaya halaman login tidak ikut memuatnya. */
export function clientFirestore(): Firestore {
  if (firestore) return firestore;
  firestore = getFirestore(clientApp());
  const emulator = process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST;
  if (emulator) {
    const [host, port] = emulator.split(":");
    connectFirestoreEmulator(firestore, host, Number(port));
  }
  return firestore;
}
