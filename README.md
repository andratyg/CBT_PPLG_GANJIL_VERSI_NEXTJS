# CBT PPLG versi Next.js

Aplikasi ujian dan kuis untuk sekolah. Ditulis ulang dari versi Laravel dengan Next.js, Firebase, dan Vercel.

## Sampai mana

Yang sudah ada baru kerangkanya:

- halaman beranda, dengan nama sekolah yang diambil dari pengaturan
- login guru dan admin, tanpa halaman daftar akun
- portal guru yang masih kosong
- aturan akses Firestore

Berikutnya: data kelas dan siswa, bikin ujian, hari ujian, lalu nilai. Siswa belum bisa masuk.

**Repo ini publik.** Data siswa, kunci Firebase, dan password jangan pernah masuk ke sini.

## Coba di laptop, tanpa akun Firebase

Butuh [Bun](https://bun.sh), Node.js 22 ke atas, dan Java 21 ke atas buat Firebase Emulator.

```bash
bun install
bun run coba
```

Buka http://localhost:3000, lalu masuk sebagai `guru@contoh.test` dengan password `contoh-emulator`. Datanya palsu dan hilang begitu dimatikan.

## Pasang ke Firebase

1. Buat proyek di [Firebase Console](https://console.firebase.google.com), paket Spark (gratis).
2. Buka **Firestore Database**, buat database dengan lokasi **asia-southeast2 (Jakarta)** dan mode **production**. Lokasinya tidak bisa diganti lagi.
3. Buka **Authentication**, nyalakan **Email/Password** saja.
4. Di **Project settings > General**, tambahkan aplikasi web. Salin isinya ke `.env.local` sesuai `.env.example`.
5. Di **Project settings > Service accounts**, buat private key. Salin `client_email` dan `private_key` dari berkasnya ke `.env.local`, lalu simpan berkas itu di luar folder proyek. Siapa pun yang memegangnya bisa membuka semua data.
6. Pasang aturan aksesnya:

   ```bash
   bunx firebase-tools@15.40.0 login
   bun run rules:deploy --project ID_PROYEK
   ```

7. Buat akun admin pertama. Passwordnya ditanya, jangan ditulis di perintah:

   ```bash
   bun run buat-pengguna --email=EMAIL --nama="NAMA" --peran=admin
   ```

8. Di Firestore, buat dokumen `umum` di koleksi `pengaturan`, dengan isian teks `namaAplikasi` dan `namaSekolah`.

Sebaiknya buat dua proyek Firebase: satu buat latihan, satu buat data asli.

## Pasang ke Vercel

1. Import repo ini di [Vercel](https://vercel.com/new).
2. Isi semua nama yang ada di `.env.example` di **Settings > Environment Variables**. Proyek Firebase asli cuma buat **Production**. **Preview** pakai yang latihan.
3. Deploy, lalu coba masuk sebagai admin.

Paket gratis Vercel cuma boleh buat pemakaian pribadi yang tidak menghasilkan uang.

## Tes

| Perintah | Yang diperiksa |
| --- | --- |
| `bun run typecheck` | tipe TypeScript |
| `bun run lint` | gaya kode |
| `bun run test` | fungsi kecil, tanpa Firebase |
| `bun run test:emulator` | aturan Firestore, login, dan hasil build, ke Firebase Emulator |
