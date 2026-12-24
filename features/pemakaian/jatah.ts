/** Tulisan Firestore per hari di paket gratis. */
export const JATAH_TULIS = 20_000;

/** Kirim jawaban tiap menit, ditambah mulai, mengumpulkan, dan cadangan. */
export const perkiraanTulisan = (jumlahSiswa: number, durasiMenit: number) =>
  jumlahSiswa * (durasiMenit + 5);

const hariPasifik = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  dateStyle: "short",
});

/** Jatah Firebase kembali penuh tengah malam waktu Pasifik, bukan WIB. */
export const hariJatah = (waktu: Date) => hariPasifik.format(waktu);
