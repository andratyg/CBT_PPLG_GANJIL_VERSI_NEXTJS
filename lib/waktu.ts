const jam = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

/** Contoh: "Rabu, 23 Desember pukul 21.45 WIB". */
export const waktuWib = (waktu: Date) => `${jam.format(waktu)} WIB`;

/** Isi awal <input type="datetime-local">, dalam WIB. */
export const isianWib = (waktu: Date | null) =>
  waktu
    ? new Date(waktu.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16)
    : "";

/** Hitung mundur: "09:58", atau "01:30:00" kalau lebih dari sejam. */
export function tulisSisa(detik: number) {
  const [jam, menit] = [Math.floor(detik / 3600), Math.floor(detik / 60) % 60];
  return [...(jam ? [jam] : []), menit, detik % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
