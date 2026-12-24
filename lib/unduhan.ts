/** Header berkas unduhan. Nama aslinya ikut dikirim dalam bentuk UTF-8. */
export function headerUnduhan(nama: string, tipe: string): HeadersInit {
  const rapi = nama.replace(/[\\/:*?"<>|\p{Cc}]+/gu, " ").replace(/\s+/g, " ").trim();
  const polos = rapi.replace(/[^\x20-\x7e]/g, "_");
  return {
    "Content-Type": tipe,
    "Content-Disposition": `attachment; filename="${polos}"; filename*=UTF-8''${encodeURIComponent(rapi).replace(/['()]/g, escape)}`,
    "Cache-Control": "no-store",
  };
}
