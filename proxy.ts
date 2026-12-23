import { NextResponse, type NextRequest } from "next/server";

import { COOKIE_SESI_GURU } from "@/lib/cookie";

// Cuma jalan pintas buat yang jelas belum masuk. Pengecekan yang sebenarnya
// ada di wajibGuru(), karena isi cookie tidak diperiksa di sini.
export function proxy(request: NextRequest) {
  if (!request.cookies.has(COOKIE_SESI_GURU)) {
    return NextResponse.redirect(new URL("/masuk", request.url));
  }
}

export const config = { matcher: ["/guru", "/guru/:path*"] };
