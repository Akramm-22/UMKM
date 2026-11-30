# PesanLokal

Direktori dan promosi UMKM berbasis peta. React/Vite ada di `client/` dan API Express/PostgreSQL ada di `server/`. Lihat [PRD PesanLokal](PRD-PesanLokal.md) untuk ruang lingkup produk.

## Menjalankan lokal

1. Siapkan Node.js 22.12+ dan database PostgreSQL kosong bernama `pesanlokal`.
2. Salin `server/.env.example` ke `server/.env`. Isi koneksi PostgreSQL dan `JWT_SECRET` acak minimal 32 karakter.
3. Instal dependensi dan jalankan kedua aplikasi dari root repo.

```sh
npm ci
npm ci --prefix server
npm ci --prefix client
npm run dev
```

Frontend berjalan di `http://localhost:5173` dan meneruskan `/api` ke Express di port 5000. Saat startup, API menjalankan skema dan penambahan kolom PostgreSQL dalam transaksi sebelum menerima request. Akun yang dibuat lewat formulir selalu mulai sebagai pengguna biasa. Operator database dapat memberi role `admin` pada akun admin yang sudah dibuat.

```sql
UPDATE users SET role = 'admin' WHERE phone = '08…';
```

## Verifikasi lokal

Jalankan tes dengan database PostgreSQL khusus pengujian. Tes membuat skema sementara dan menghapusnya setelah selesai.

```sh
TEST_DATABASE_URL=postgresql://postgres:change-me@localhost:5432/pesanlokal_test npm test --prefix server
npm run build --prefix client
```

Mode demo memakai data perangkat. Akun biasa mengirim data ke API, termasuk pengajuan yang memerlukan tinjauan admin. Di produksi, arahkan `/api` ke Express dan gunakan origin frontend yang sesuai. Password tetap mengikuti alur UI saat ini. OTP dan pengelolaan kategori dinamis tercatat di PRD, tetapi belum tersedia di alur ini.
