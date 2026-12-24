<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Aturan proyek ini

- Tulisan buat pengguna, komentar, dan nama di kode memakai bahasa Indonesia.
- Susunan: `app/` cuma routing, `features/<nama>/` berisi `.schema.ts` (Zod), `.service.ts` (Firebase Admin), dan `.actions.ts`, `lib/` buat yang dipakai bersama.
- Alur tulis data: form, action (cek peran lalu Zod), service, Firestore. Browser tidak pernah menulis langsung ke Firestore.
- Setiap halaman, action, dan route handler guru memanggil `wajibGuru()` atau `wajibAdmin()`. `proxy.ts` bukan pengaman.
- Halaman dan action siswa memanggil `wajibSiswa()`, yang juga memaksa ganti kode selama kodenya masih NIS.
- Formulir memakai `components/form-aksi.tsx`, dan action menjawab `HasilAksi`. Kesalahan yang boleh dibaca pengguna dilempar sebagai `PesanPengguna`.
- Di tes emulator jangan memalsukan `Date.now` selama ada panggilan ke Firestore, karena transaksinya jadi menggantung.
- Kunci jawaban dan bobot soal tidak boleh sampai ke browser siswa.
- Waktu ujian dihitung server dari `batasPada` di dokumen sesi. Browser cuma diberi sisa detiknya.
- Selama ujian, satu siswa cuma boleh menulis sekali tiap menit lewat `/api/ujian/[id]`. Jangan tambah kiriman per jawaban.
- Pelanggaran dan jawaban ditutup server dalam satu transaksi di `simpanJawaban`. Laporan dari browser cuma petunjuk, bukan bukti. Batasnya cuma dibaca waktu ada laporan, supaya simpan tiap menit tetap satu bacaan, jadi perubahan batas ditangani `hentikanYangMencapaiBatas`.
- Halaman pantau membaca Firestore langsung dari browser guru, dibatasi `firestore.rules`. Halaman lain tidak boleh memuat `lib/firestore-client.ts`.
- Koleksi baru harus ditambahkan ke daftar di `features/cadangan/cadangan.service.ts`, kalau tidak, isinya tidak ikut dicadangkan.
- Jatah gratis Firestore cuma 20 ribu tulisan dan 50 ribu bacaan per hari. Hitung dulu sebelum menambah bacaan atau tulisan yang berulang.
- Jangan menulis nama sekolah, password, atau kunci di kode. Nama sekolah ada di `pengaturan/umum`.
- Repo ini publik. Jangan commit nama siswa atau guru asli, NIS, email asli, berkas Excel sekolah, kunci, atau password. Contoh dan tes pakai data karangan.
- Sebelum commit: `bun run typecheck`, `bun run lint`, `bun run test`, dan `bun run test:emulator`.
