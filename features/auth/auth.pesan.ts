/** Pesan buat kode error Firebase Auth waktu guru masuk. */
export function pesanGagalMasuk(kode: string | undefined): string {
  switch (kode) {
    // Sengaja disamakan, supaya orang tidak bisa menebak email yang terdaftar.
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/user-disabled":
      return "Email atau password salah.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.";
    case "auth/network-request-failed":
      return "Internetnya terputus. Cek koneksi, lalu coba lagi.";
    default:
      return "Belum bisa masuk. Coba lagi sebentar.";
  }
}
