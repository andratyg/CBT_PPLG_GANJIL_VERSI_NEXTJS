"use client";

import dynamic from "next/dynamic";

// Cuma dijalankan di browser, karena isian awalnya bisa dari localStorage.
export const LembarUjian = dynamic(
  () => import("./isi-lembar-ujian").then((m) => m.IsiLembarUjian),
  { ssr: false, loading: () => <p className="p-8">Membuka soal...</p> },
);
