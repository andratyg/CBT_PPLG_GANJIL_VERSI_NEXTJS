import "server-only";

import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

import { bacaKonfigAdmin } from "./firebase-config";

function aplikasi(): App {
  const [ada] = getApps();
  if (ada) return ada;

  const konfig = bacaKonfigAdmin(process.env);
  if (konfig.mode === "emulator") {
    return initializeApp({ projectId: konfig.projectId });
  }
  const { projectId, clientEmail, privateKey } = konfig;
  return initializeApp({
    projectId,
    credential: cert({ projectId, clientEmail, privateKey }),
  });
}

export const adminAuth = () => getAuth(aplikasi());
export const db = () => getFirestore(aplikasi());
