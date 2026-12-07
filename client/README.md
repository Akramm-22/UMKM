# Frontend PesanLokal

Frontend React/Vite untuk peta usaha, konsumen, pelaku usaha, dan admin. Dependensi sudah tercatat di `package.json` dan `package-lock.json`.

## Install dan jalankan

Dari root repo, gunakan Node.js 22.12+:

```powershell
npm ci --prefix client
npm run env:init
npm run dev --prefix client
```

Buka http://localhost:5173. Backend harus aktif agar akun nyata dan data usaha dapat digunakan. Setup backend/database/SMTP ada di [SETUP.md](../SETUP.md).

## `client/.env`

```dotenv
API_PROXY_TARGET=http://localhost:5000
CLIENT_PORT=5173
```

- `API_PROXY_TARGET` dipakai konfigurasi Vite untuk meneruskan `/api` saat development.
- `CLIENT_PORT` menentukan port Vite. Jika port sudah dipakai, startup berhenti agar origin tidak bergeser tanpa diketahui.
- Restart Vite sesudah mengubah `.env`.
- Jika mengganti port frontend, sesuaikan `CLIENT_ORIGIN` pada `server/.env`.
- File `.env` pribadi diabaikan Git; `.env.example` disimpan sebagai contoh.

Semua request aplikasi tetap menggunakan URL `/api/...`. **Build produksi membutuhkan reverse proxy `/api` ke backend Express**. `API_PROXY_TARGET` tidak mengubah URL API dalam bundle produksi, dan `vite preview` bukan backend produksi.

Jangan simpan password database, kredensial SMTP, secret JWT, atau Supabase service role key di frontend. Variabel berawalan `VITE_` dapat dimasukkan ke bundle browser; proyek ini tidak memerlukan kunci Supabase pada frontend.

## Pendaftaran dan OTP

1. Isi data diri termasuk email aktif, lalu password.
2. Halaman verifikasi menampilkan email tujuan dan menerima OTP 6 digit.
3. Sesi login dibuat setelah server menerima kode yang benar.
4. Gunakan **Kirim ulang kode OTP** setelah jeda yang diberikan server. Kode baru menggantikan kode sebelumnya.
5. Jika tab dimuat ulang, email tujuan dan waktu verifikasi dapat dilanjutkan. Password dan kode OTP tidak disimpan dalam state verifikasi di penyimpanan browser.
6. Login akun yang belum terverifikasi membuka kembali halaman OTP.

Tidak ada akun demo atau data contoh; semua halaman memakai API. Untuk menguji, daftarkan akun pelaku usaha baru dengan email yang dapat menerima pesan.

## Perbaikan dependensi

Error `Failed to resolve import "@phosphor-icons/react"` biasanya berarti dependensi di `client/node_modules` belum lengkap. Hentikan Vite, lalu:

```powershell
npm ci --prefix client
npm run dev --prefix client
```

Jangan menjalankan `npm create vite` pada repo ini. `motion`, `@phosphor-icons/react`, Leaflet, Axios, dan library UI lain dipasang oleh perintah di atas.

## Build dan lint

```powershell
npm run build --prefix client
npm run lint --prefix client
```

Hasil build berada di `client/dist`. Halaman SPA seperti `/register` dan `/admin` memerlukan fallback ke `index.html` pada host frontend. Pastikan aturan `/api` diproses lebih dulu agar request API tidak menerima HTML.

Referensi: [Vite environment variables](https://vite.dev/guide/env-and-mode).
