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
