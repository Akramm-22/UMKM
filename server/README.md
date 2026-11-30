# Backend PesanLokal

API Express menggunakan Drizzle ORM dan PostgreSQL di Supabase. Akun pengguna tetap disimpan di tabel PesanLokal dan login tetap memakai JWT milik Express. Aplikasi mengakses PostgreSQL lewat backend, sehingga tidak memerlukan Supabase API key.

## Setup Supabase

Dari root repo:

```sh
npm ci --prefix server
npm run env:init --prefix server
```

Buka project PesanLokal di Supabase dan pilih **Connect → Session pooler**. Isi `DATABASE_URL` di `server/.env` dengan URI PostgreSQL dari dashboard. Ganti placeholder password di URI dengan password database yang sudah di-URL-encode. Gunakan project khusus PesanLokal. Jika migrasi memakai koneksi berbeda, isi `MIGRATION_DATABASE_URL` dengan URI direct connection atau Session pooler (port 5432). Koneksi remote memverifikasi sertifikat TLS. Bila perlu CA tambahan, unduh sertifikat CA dari project Supabase dan isi `DATABASE_SSL_CA_FILE` dengan path absolutnya.

`env:init` hanya membuat file jika belum ada. Secret JWT acak dibuat di file itu. Untuk deployment, atur `DATABASE_URL`, `JWT_SECRET`, dan `CLIENT_ORIGIN` di environment server. Pertahankan nilai JWT yang sama antar-restart dan gunakan nilai terpisah untuk setiap environment.

## Push schema dan jalankan API

```sh
npm run db:push --prefix server
npm run dev --prefix server
```

`db:push` menjalankan migrasi SQL yang sudah tersimpan di Git dan mencatatnya di database. Baseline bisa dipakai pada database kosong atau database PesanLokal lama. Data lama yang ada di database lain perlu dipindahkan terpisah jika ingin dibawa ke Supabase. Tabel aplikasi memakai RLS dan akses Data API dicabut dari role `anon`, `authenticated`, dan `service_role`. Workspace tetap memakai koneksi PostgreSQL dari backend.

Untuk setiap perubahan schema, ubah `src/db/schema.js`, lalu jalankan dari root:

```sh
npm run db:generate --prefix server -- --name=nama_perubahan
npm run db:push --prefix server
```

Simpan file SQL dan metadata yang dihasilkan di `server/drizzle/` ke Git. Untuk verifikasi, isi `TEST_DATABASE_URL` di environment dengan koneksi PostgreSQL khusus tes, lalu jalankan `npm test --prefix server`.
