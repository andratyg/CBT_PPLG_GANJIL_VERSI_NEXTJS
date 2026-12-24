# CBT PPLG versi Next.js

Aplikasi ujian dan kuis untuk sekolah. Ditulis ulang dari versi Laravel dengan Next.js, Firebase, dan Vercel.

## Sampai mana

Yang sudah bisa dipakai:

- **Guru:** login tanpa halaman daftar akun, kelola kelas dan siswa, impor siswa dari Excel, buka aktivasi kode per kelas, dan reset kode yang lupa.
- **Siswa:** pertama masuk pakai NIS selama aktivasi kelasnya dibuka, lalu wajib bikin kode sendiri sebelum bisa membuka halaman lain.

Berikutnya: bikin ujian, hari ujian, lalu nilai.

**Repo ini publik.** Data siswa, kunci Firebase, dan password jangan pernah masuk ke sini.

## Coba di laptop, tanpa akun Firebase

Butuh [Bun](https://bun.sh), Node.js 22 ke atas, dan Java 21 ke atas buat Firebase Emulator.

```bash
bun install
bun run coba
```

Buka http://localhost:3000.

- **Siswa:** NIS `10000001`, kode `10000001`.
- **Guru:** klik "Masuk sebagai guru", lalu `guru@contoh.test` dengan password `contoh-emulator`.

Datanya palsu dan hilang begitu dimatikan. Kalau muncul pesan port 8080, 9099, atau 3000 sedang dipakai, tutup dulu aplikasi yang memakainya.

## Browser yang didukung

Chrome dan Edge 111 ke atas, Firefox 111 ke atas, dan Safari 16.4 ke atas. Itu batas dari Next.js. Komputer lab dengan Windows 7 atau 8 mentok di Chrome 109, jadi cek versinya jauh sebelum hari ujian.

## Pasang ke Firebase

1. Buat proyek di [Firebase Console](https://console.firebase.google.com), paket Spark (gratis).
2. Buka **Firestore Database**, buat database dengan lokasi **asia-southeast2 (Jakarta)** dan mode **production**. Lokasinya tidak bisa diganti lagi.
3. Buka **Authentication**, nyalakan **Email/Password** saja. Lalu di **Settings > User actions**, matikan **Enable create (sign-up)**. Orang yang daftar sendiri memang tidak bisa masuk portal guru, tapi lebih bersih kalau tidak bisa daftar sama sekali.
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

## Mengisi siswa

1. Masuk sebagai guru, buka **Kelas dan siswa**, lalu **Impor dari Excel**. Kolomnya sama dengan aplikasi lama: NIS, NAMA, ROMBEL, RAYON. Kalau NIS-nya diawali nol, format kolomnya harus Teks, karena Excel membuang nol di depan angka.
2. Cek pratinjaunya, baru simpan. Impor ulang aman: yang sama dilewati, dan kode siswa tidak berubah.
3. Buka kelasnya, lalu buka aktivasi selama siswa mengganti kode. Selama ditutup, NIS tidak bisa dipakai masuk.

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
| `bun run test:emulator` | aturan Firestore, login, kelas, impor, dan alur lengkap lewat hasil build, ke Firebase Emulator |
