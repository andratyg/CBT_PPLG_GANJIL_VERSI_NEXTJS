"use client";

import dynamic from "next/dynamic";

// Firestore versi browser cukup besar, jadi cuma dimuat di halaman ini.
export const PantauUjian = dynamic(
  () => import("./isi-pantau").then((m) => m.IsiPantau),
  { ssr: false, loading: () => <p className="mt-8">Menyambungkan...</p> },
);
