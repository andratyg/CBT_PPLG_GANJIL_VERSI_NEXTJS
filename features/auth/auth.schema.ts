import { z } from "zod";

export const peranSchema = z.enum(["guru", "admin"]);
export type Peran = z.infer<typeof peranSchema>;

export const masukSchema = z.object({
  email: z.email("Tulis email yang benar, contohnya nama@sekolah.sch.id."),
  password: z.string().min(1, "Password belum diisi."),
});

export const penggunaBaruSchema = z.object({
  nama: z.string().trim().min(1, "Nama belum diisi.").max(100),
  email: z.email("Email tidak benar."),
  peran: peranSchema,
});

export const passwordBaruSchema = z
  .string()
  .min(10, "Password minimal 10 karakter.");

export type Pengguna = {
  uid: string;
  nama: string;
  email: string;
  peran: Peran;
};
