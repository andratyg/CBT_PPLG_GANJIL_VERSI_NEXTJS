import { NextResponse, type NextRequest } from "next/server";

import { COOKIE_SESI_GURU, COOKIE_SESI_SISWA } from "@/lib/cookie";

// Cuma jalan pintas buat yang jelas belum masuk. Pengecekan yang sebenarnya
// ada di wajibGuru() dan wajibSiswa(), karena isi cookie tidak diperiksa di sini.
export function proxy(request: NextRequest) {
  // Server Action memeriksa sendiri, dan jawabannya harus sampai ke formulir.
  if (request.method === "POST") return;
  const guru = request.nextUrl.pathname.startsWith("/guru");
  if (!request.cookies.has(guru ? COOKIE_SESI_GURU : COOKIE_SESI_SISWA)) {
    return NextResponse.redirect(new URL(guru ? "/masuk" : "/", request.url));
  }
}

export const config = {
  matcher: ["/guru", "/guru/:path*", "/siswa", "/siswa/:path*"],
};
