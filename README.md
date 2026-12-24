# CBT PPLG versi Next.js

Aplikasi ujian dan kuis untuk sekolah. Ditulis ulang dari versi Laravel dengan Next.js, Firebase, dan Vercel.

## Sampai mana

Yang sudah bisa dipakai:

- **Guru:** login tanpa halaman daftar akun, kelola kelas dan siswa, impor siswa dari Excel, buka aktivasi kode per kelas, dan reset kode yang lupa.
- **Siswa:** pertama masuk pakai NIS selama aktivasi kelasnya dibuka, lalu wajib bikin kode sendiri sebelum bisa membuka halaman lain.
- **Ujian:** guru bikin ujian dan soalnya (diketik atau impor Excel), lalu membagikan token. Siswa mengerjakan dengan waktu yang dihitung server dan jawaban yang tersimpan otomatis. Pilihan ganda langsung dinilai.

- **Hari ujian:** guru memantau siswa secara langsung, dan pelanggaran tercatat sendiri. Guru bisa menghentikan ujian siswa, mengizinkan pindah perangkat, atau membuka lagi yang terhenti karena salah paham.
- **Sesudahnya:** guru menilai esai dan mengunduh nilai jadi Excel. Admin bisa mengunduh cadangan semua data.

Berikutnya: gladi bersih satu kelas dengan kuis yang tidak dinilai, lalu analisis butir soal.

**Repo ini publik.** Data siswa, kunci Firebase, dan password jangan pernah masuk ke sini.

## Coba di laptop, tanpa akun Firebase

Butuh [Bun](https://bun.sh), Node.js 22 ke atas, dan Java 21 ke atas buat Firebase Emulator.

```bash
bun install
bun run coba
```

Buka http://localhost:3000.

- **Siswa:** NIS `10000001`, kode `10000001`.
- **Ujian:** token ujian contohnya muncul di terminal, dan juga ada di halaman gurunya.
- **Nilai esai dan Excel:** buka ujian "UTS Contoh" sebagai guru. Di sana sudah ada satu siswa yang selesai.
- **Pantau langsung:** buka halaman pantaunya sebagai guru, lalu masuk sebagai siswa di jendela penyamaran.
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
6. Pasang aturan akses dan indeksnya:

   ```bash
   bunx firebase-tools@15.40.0 login
   bun run firestore:deploy --project ID_PROYEK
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

## Membuat ujian

1. Buka **Ujian**, lalu **Bikin ujian**. Isi judul, kelas, durasi, dan jadwalnya kalau ada.
2. Ketik soalnya, atau impor dari Excel. Kolomnya sama dengan aplikasi lama: Jenis, Pertanyaan, Pilihan A sampai D, Kunci, Bobot. Templatenya bisa diunduh di halaman itu.
3. Tekan **Buka ujian**, lalu bagikan tokennya ke siswa.

Yang perlu diketahui:

- **Sekali jalan:** jenis "Ujian" cuma bisa dikerjakan sekali. "Kuis latihan" boleh diulang sampai 10 kali.
- **Internet putus:** jawaban tersimpan di browser siswa tiap diketik, dan ke server tiap menit. Kiriman terakhir masih diterima sampai semenit setelah waktunya habis.
- **Satu perangkat:** perangkat lain ditolak selama yang pertama masih aktif. Kalau rusak, tekan **Izinkan pindah perangkat** di halaman pantau.
- **Kunci salah:** perbaiki soalnya lalu simpan. Yang sudah mengumpulkan dinilai ulang.
- **Bobot:** dipakai kalau semua soal mengisinya. Selain itu nilainya dibagi rata.

## Hari ujian

1. Buka ujiannya, lalu **Pantau langsung**. Status siswa berubah sendiri, paling lama semenit sekali. Pelanggaran muncul saat itu juga.
2. Siswa yang butuh bantuan ada di **Tindakan** di barisnya: izinkan pindah perangkat, kumpulkan sekarang, atau buka lagi.
3. Setelah selesai, buka hasilnya, nilai esainya, lalu **Unduh Excel**.
4. Admin mengunduh **Cadangan data** sekali setiap selesai hari ujian.

Yang perlu diketahui:

- **Anti-contek:** yang dicatat adalah pindah tab, keluar jendela, keluar layar penuh, salin tempel, mencetak, tombol tangkap layar, dan keluar dari halaman ujian: ditutup, dimuat ulang, tombol kembali, atau pindah ke situs lain. Semuanya langsung dihitung, tanpa toleransi waktu. Keluar lagi selagi ujiannya dijeda juga dihitung. Browser biasa tidak bisa mengunci layar atau melihat HP kedua, jadi pengawas tetap perlu.
- **Batas pelanggaran:** begitu tercapai, jawabannya langsung dikumpulkan. Isi 1 kalau mau sekali keluar langsung selesai, atau 0 kalau cuma mau dicatat. Kalau batasnya diturunkan selagi ujian jalan, siswa yang sudah mencapainya ikut dihentikan.
- **Bukan bukti:** pemberitahuan yang muncul sendiri dan laptop yang memuat ulang sendiri juga bisa tercatat. Tanya siswanya dulu, lalu tekan **Buka lagi** kalau memang tidak sengaja.
- **Layar mati:** selama ujiannya diawasi, layar HP dijaga supaya tidak mati sendiri. Kalau browsernya tidak bisa, misalnya karena mode hemat baterai, suruh siswa memanjangkan waktu mati layarnya dulu.
- **Komputer bersama:** guru dan siswa otomatis keluar waktu browsernya ditutup. Kalau browsernya tetap dibuka, tekan **Keluar** sebelum pindah orang.
- **Jatah harian:** peringatan muncul di halaman ujian kalau semua ujian di hari itu diperkirakan melewati jatah gratis Firebase.

## Memulihkan cadangan

Cuma bisa ke proyek Firebase yang masih kosong. Isi `.env.local` dengan kunci proyek itu, lalu:

```bash
bun run pulihkan --berkas=cadangan-cbt-TANGGAL.json
```

Akun guru dan kode siswa tidak ikut, jadi buat lagi akunnya dan buka aktivasi kelasnya. Coba sekali ke proyek latihan sebelum ujian pertama.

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
| `bun run test:emulator` | aturan Firestore, login, kelas, impor, ujian, pengawasan, cadangan, dan alur lengkap lewat hasil build, ke Firebase Emulator |
