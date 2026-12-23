import { z } from "zod";

export const pengaturanSchema = z.object({
  namaAplikasi: z.string().trim().min(1).max(60).catch("Aksara CBT"),
  namaSekolah: z.string().trim().max(100).catch(""),
});

export type Pengaturan = z.infer<typeof pengaturanSchema>;
