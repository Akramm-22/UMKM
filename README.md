# PesanLokal / UMKM

Direktori UMKM berbasis peta: React/Vite di `client/`, API Express di `server/`, dan PostgreSQL Supabase melalui Drizzle. Fork ini berada di [ptcpkl/UMKM](https://github.com/ptcpkl/UMKM).

## Jalankan dari hasil clone

Siapkan **Node.js minimal 22.12** (Node.js 24 juga dapat digunakan), npm, Git, satu database Supabase/PostgreSQL, dan layanan SMTP untuk mengirim OTP email. PostgreSQL lokal tidak perlu diinstal jika memakai Supabase.

```powershell
git clone https://github.com/ptcpkl/UMKM.git
cd UMKM
npm run install:all
npm run env:init
```

Perintah tersebut memasang dependensi root, backend, dan frontend dari lockfile; lalu membuat **`server/.env` dan `client/.env`**. File `.env` yang sudah ada dipertahankan. Isi koneksi database, SMTP, dan data admin (`ADMIN_*`) di `server/.env` sebelum melanjutkan:

```powershell
npm run db:push --prefix server
npm run email:check --prefix server
npm run dev
```

`db:push` menjalankan migrasi lalu membuat **satu-satunya akun admin** dari `ADMIN_*` (jika belum ada). Seeder dapat dijalankan ulang dengan `npm run db:seed-admin --prefix server` tanpa membuat admin ganda.

Buka **http://localhost:5173**. API berjalan di **http://localhost:5000/api**. `email:check` memeriksa koneksi dan autentikasi SMTP; pengiriman nyata diuji lewat pendaftaran dan OTP yang diterima di kotak masuk.

Panduan lengkap: **[SETUP.md](SETUP.md)** · [Backend](server/README.md) · [Kontrak API](server/API.md) · [Frontend](client/README.md).

## Akun dan OTP

Pendaftaran publik hanya untuk **pelaku usaha** dan meminta nama, nomor HP, email, dan password (minimal 8 karakter berisi huruf dan angka). Server mengirim kode 6 digit lewat SMTP; sesi login baru dibuat setelah kode benar. Halaman daftar menyediakan verifikasi, kirim ulang, hitung mundur, dan pemulihan jika pengiriman gagal. Login menerima nomor HP atau email. Akun belum terverifikasi diarahkan kembali ke langkah OTP.

Tidak ada akun demo atau data contoh. Admin hanya satu dan dibuat oleh seeder dari environment; kredensialnya tidak ditampilkan di aplikasi. Semua data akun dan usaha berasal dari database.

Supabase dipakai sebagai **database PostgreSQL**; autentikasi, JWT, dan OTP dikelola backend Express. Proyek ini tidak membutuhkan `SUPABASE_ANON_KEY` atau `SUPABASE_SERVICE_ROLE_KEY` di frontend.

## Cakupan backend

- Pendaftaran, verifikasi/kirim ulang OTP, login, profil, perubahan password, dan sesi yang memeriksa status akun.
- Data pengguna/peserta, daftar pengguna admin, dan penangguhan/pemulihan akun.
- Tambah, ubah, hapus, dan kelola usaha; promo, jam operasional, foto, koordinat, serta antrean verifikasi.
- Peta publik, pencarian usaha, favorit, peta komando admin, dan statistik aktivitas.
- Ulasan, laporan konsumen, moderasi admin, dan dashboard statistik dari database.
- Pengaturan admin, aturan moderasi, notifikasi, dan riwayat tindakan yang dijelaskan di [API.md](server/API.md).

Perubahan antarmuka pada pekerjaan ini terbatas pada alur email/OTP daftar dan login serta konfigurasi startup. **API profil/pengaturan dan fitur backend baru lain tetap perlu dipanggil oleh frontend yang akan memakai fitur tersebut**; pengaturan admin lama pada UI masih menyimpan data perangkat. Kontrak dan batas fitur tercantum dalam dokumentasi API.

## Error `@phosphor-icons/react`

Paket ini sudah terdaftar di dependensi frontend. Hentikan Vite, lalu dari root repo jalankan:

```powershell
npm ci --prefix client
npm run dev --prefix client
```

`npm ci` di root saja hanya memasang dependensi root. Gunakan `npm run install:all` untuk memasang ketiga folder sekaligus. Tidak perlu membuat ulang project Vite atau memasang paket satu per satu.

## Verifikasi pengembangan

```powershell
npm run build
# Gunakan database khusus tes, bukan database produksi.
$env:TEST_DATABASE_URL = 'postgresql://postgres:password@localhost:5432/pesanlokal_test'
npm test
```

Tes integrasi membuat skema sementara lalu menghapusnya setelah pengujian. Perintah tes memerlukan koneksi PostgreSQL khusus pengujian. Untuk menjalankan FE dan BE di terminal terpisah, lihat [SETUP.md](SETUP.md).
