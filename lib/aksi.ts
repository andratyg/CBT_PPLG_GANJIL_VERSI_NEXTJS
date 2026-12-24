/** Jawaban Server Action ke formulir. null berarti belum pernah dikirim. */
export type HasilAksi = { ok: boolean; pesan: string } | null;

/** Kesalahan yang pesannya memang buat dibaca pengguna. */
export class PesanPengguna extends Error {}

/** Menjalankan service dan mengubah PesanPengguna jadi jawaban formulir. */
export async function jawab(
  kerja: () => Promise<string>,
): Promise<NonNullable<HasilAksi>> {
  try {
    return { ok: true, pesan: await kerja() };
  } catch (error) {
    if (error instanceof PesanPengguna) return { ok: false, pesan: error.message };
    throw error;
  }
}
