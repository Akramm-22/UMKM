# Backend PesanLokal

API Express menggunakan PostgreSQL Supabase melalui Drizzle. Akun disimpan di tabel aplikasi, password menggunakan bcrypt, sesi menggunakan JWT Express, dan OTP email dikirim melalui SMTP. Tidak memakai Supabase Auth atau Data API untuk request aplikasi.

Panduan dari clone sampai berjalan: [SETUP.md](../SETUP.md). Daftar request/response: **[API.md](API.md)**.

## Instalasi dan startup

Gunakan Node.js 22.12+. Dari root repo:

```powershell
npm ci --prefix server
npm run env:init --prefix server
# Isi server/.env dengan database dan SMTP.
npm run db:push --prefix server
npm run email:check --prefix server
npm run dev --prefix server
```

`npm run env:init` di root dapat membuat environment backend dan frontend sekaligus. Kedua perintah mempertahankan `.env` yang sudah ada; secret JWT acak dibuat hanya ketika file backend pertama kali dibuat. Jika `.env` lama sudah ada, salin variabel tambahan dari `.env.example` secara manual.

API default: http://localhost:5000/api. `GET /api/health` memeriksa koneksi database dan mengembalikan waktu database. `npm start --prefix server` menjalankan server tanpa nodemon.

## Environment backend

Simpan konfigurasi di **`server/.env`** atau environment host. Jangan commit kredensial.

| Variabel | Isi / bawaan |
|---|---|
| `NODE_ENV` | `development` lokal, `production` saat deployment |
| `PORT` | `5000` |
| `CLIENT_ORIGIN` | Origin frontend; default `http://localhost:5173`; beberapa origin dipisah koma |
| `DATABASE_URL` | URI PostgreSQL dari Supabase Connect → Session pooler |
| `MIGRATION_DATABASE_URL` | Opsional; direct connection atau Session pooler 5432 untuk migrasi |
| `DATABASE_SSL_CA_FILE` | Opsional; path CA Supabase jika tidak dipercaya trust store sistem |
| `JWT_SECRET` | Secret acak minimal 32 karakter; dibuat `env:init` |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD` | Data satu-satunya admin untuk `npm run db:seed-admin`; password minimal 12 karakter berisi huruf & angka; boleh dihapus setelah admin dibuat |
| `SMTP_HOST` | Host SMTP penyedia email |
| `SMTP_PORT` | `587`; sesuaikan penyedia |
| `SMTP_SECURE` | `false` untuk STARTTLS 587, `true` untuk TLS langsung 465 |
| `SMTP_USER`, `SMTP_PASS` | Kredensial SMTP, diisi berpasangan |
| `SMTP_FROM` | Alamat pengirim yang diizinkan penyedia |
| `OTP_TTL_SECONDS` | `600`; rentang 60–3600 |
| `OTP_RESEND_SECONDS` | `60`; rentang 30–600 |
| `OTP_MAX_ATTEMPTS` | `5`; rentang 3–10 |
| `OTP_SECRET` | Opsional minimal 32 karakter; fallback ke `JWT_SECRET` |
| `ADMIN_DIGEST_ENABLED` | `false`; aktifkan untuk pengiriman ringkasan email harian |
| `ADMIN_DIGEST_HOUR` | `8`; jam pengiriman menurut timezone |
| `ADMIN_DIGEST_TIMEZONE` | `Asia/Jakarta` |
| `TEST_DATABASE_URL` | Koneksi database khusus tes; set sebagai environment terminal saat menjalankan tes |

Supabase API key tidak dibutuhkan. `DATABASE_URL`, JWT, dan kredensial SMTP tidak boleh ditempatkan di frontend. Environment contoh lengkap ada di [.env.example](.env.example).

## Database Supabase dan migrasi

Gunakan URI **Connect → Session pooler**, termasuk username dan password database yang benar. Password perlu URL-encoding bila mengandung karakter khusus URI. Jika memakai Supabase hosted, tidak perlu memasang server PostgreSQL lokal.

Koneksi remote memverifikasi sertifikat TLS. Bila diperlukan, unduh CA project dan isi `DATABASE_SSL_CA_FILE`. Migrasi memakai `MIGRATION_DATABASE_URL` bila tersedia, atau `DATABASE_URL`. Transaction pooler Supabase port 6543 ditolak oleh script migrasi; gunakan direct connection atau Session pooler 5432.

```powershell
npm run db:push --prefix server
```

`db:push` adalah alias untuk menjalankan file migrasi versioned, bukan perintah yang menghapus dan menyusun ulang data. Baseline dapat digunakan pada database kosong atau schema PesanLokal sebelumnya; migrasi berikutnya menambah dukungan OTP dan fitur backend. Jangan membuat ulang tabel lewat panduan lama.

Tabel aplikasi memakai RLS dan tidak diberikan akses melalui role Data API `anon`, `authenticated`, atau `service_role`. Backend mengakses PostgreSQL memakai koneksi server. Data peserta/akun, data bisnis, dan otorisasi berada di backend; browser tidak diberi koneksi database.

Untuk perubahan schema berikutnya, ubah `src/db/schema.js`, lalu:

```powershell
npm run db:generate --prefix server -- --name=nama_perubahan
npm run db:push --prefix server
```

Simpan SQL dan metadata yang dihasilkan di `server/drizzle/`. Review file migrasi sebelum diterapkan pada data nyata.

## Alur email dan OTP

1. `POST /api/auth/register` membuat akun pending dan mengirim OTP. Response berisi `verification_required`, `email`, `expires_in`, dan `resend_after`; belum berisi JWT.
2. `POST /api/auth/verify-otp` menerima `{email,otp}`. Kode yang cocok dan masih berlaku memverifikasi akun serta mengembalikan `{token,user}`.
3. `POST /api/auth/resend-otp` menerima `{email}`. Berlaku cooldown dan batas request. Kode lama tidak berlaku setelah kode baru berhasil dikirim.
4. Login akun beremail yang belum terverifikasi ditolak dengan `EMAIL_NOT_VERIFIED`; frontend dapat melanjutkan halaman OTP.
5. SMTP gagal mengembalikan `EMAIL_DELIVERY_FAILED`. Akun pending dipertahankan agar pengiriman dapat dicoba ulang; kegagalan SMTP tidak melewati verifikasi.

Kode 6 digit dihasilkan secara kriptografis dan disimpan sebagai HMAC/hash. Kode tidak dicantumkan pada JSON response atau log aplikasi. Verifikasi memakai transaksi dan kunci baris agar kode tidak dapat dipakai dua kali dalam permintaan bersamaan. Batas percobaan, kedaluwarsa, dan cooldown disimpan di database.

```powershell
npm run email:check --prefix server
```

Perintah ini hanya memeriksa koneksi, TLS, dan autentikasi SMTP. Pengiriman nyata tetap perlu diuji dengan alamat tujuan yang kamu kuasai. Mode development dapat menggunakan SMTP lokal untuk menangkap email; itu tidak membuktikan pengiriman ke inbox eksternal.

### Akun lama dan profil

Akun lama tanpa email tetap dapat login memakai nomor HP agar migrasi tidak mengunci akun yang sudah ada. Pengguna tersebut dapat mendaftarkan email melalui `POST /api/auth/change-email` dengan email baru dan `current_password`, lalu memverifikasi OTP. Pendaftaran akun baru tetap wajib email.

Profil dapat dibaca/diubah melalui API; password baru atau pergantian email mencabut sesi sebelumnya melalui `token_version`. Logout di UI memanggil `POST /api/auth/logout` sehingga token lama langsung tidak berlaku. Detail payload ada di [API.md](API.md).

## Admin, pengaturan, dan notifikasi

Akun publik selalu dibuat sebagai pelaku usaha dengan role `user`. Satu-satunya admin dibuat oleh `npm run db:seed-admin` dari `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD` (lihat [SETUP.md](../SETUP.md#9-membuat-admin-satu-akun)); seeder idempoten dan indeks `users_single_admin` menolak admin kedua. Tidak ada password admin bawaan di kode.

Pengaturan disimpan lewat `GET/PATCH /api/admin/settings`. Aturan seperti kewajiban foto/nomor telepon, auto-publikasi pemilik yang sebelumnya ditinjau admin, moderasi ulasan, dan sembunyikan usaha setelah laporan unik diterapkan server. Nomor telepon divalidasi formatnya; OTP yang tersedia adalah **email**, bukan SMS/WhatsApp.

Notifikasi tersedia di `GET /api/admin/notifications` dan audit tindakan di `GET /api/admin/activity`. API ini dapat dipakai oleh frontend berikutnya. Pengaturan dan log lokal yang sudah ada pada UI tidak otomatis tersinkron ke API.

### Ringkasan email harian

Pengiriman harian bersifat opt-in:

```dotenv
ADMIN_DIGEST_ENABLED=true
ADMIN_DIGEST_HOUR=8
ADMIN_DIGEST_TIMEZONE=Asia/Jakarta
```

Backend yang sedang berjalan memproses ringkasan setelah jam tersebut untuk **admin aktif dengan email terverifikasi**, dan menghormati pengaturan `email` pada `/api/admin/settings`. Jurnal database mencegah pengiriman berulang normal untuk hari yang sama. Ada kemungkinan email terduplikasi jika SMTP sudah menerima pesan tetapi proses berhenti sebelum jurnal berhasil diperbarui; pengiriman bukan jaminan exactly-once. Server yang tidak berjalan tidak dapat mengeksekusi jadwal pada jam tersebut.

Operator juga dapat menjalankan pengiriman melalui:

```powershell
npm run email:digest --prefix server
```

Perintah ini dapat mengirim email sungguhan sesuai konfigurasi dan penerima, sehingga gunakan saat memang ingin mengirim ringkasan. Untuk sekadar memeriksa kredensial gunakan `email:check`.

## Pengujian

```powershell
$env:TEST_DATABASE_URL = 'postgresql://postgres:password@localhost:5432/pesanlokal_test'
npm test --prefix server
```

Gunakan database khusus pengujian. Tes integrasi memakai schema sementara dan membersihkannya setelah selesai. Hasil pengujian perlu diperiksa dari output perintah pada environment yang digunakan; ketersediaan SMTP produksi dan koneksi Supabase milikmu tetap perlu diverifikasi saat setup.

## Deployment

Atur environment server, jalankan migrasi, kemudian `npm start --prefix server`. Host frontend harus meneruskan `/api` ke Express dan melayani `client/dist` sebagai SPA. `CLIENT_ORIGIN` mengatur CORS; ia tidak menggantikan reverse proxy. `API_PROXY_TARGET` milik frontend hanya dipakai Vite saat development.

Referensi: [Supabase PostgreSQL connections](https://supabase.com/docs/guides/database/connecting-to-postgres), [Nodemailer SMTP](https://nodemailer.com/smtp).
