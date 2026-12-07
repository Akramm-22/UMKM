# PRD — PesanLokal

**Platform Direktori & Promosi Usaha Lokal Berbasis Peta**

| | |
|---|---|
| **Versi** | 2.1 (Draft) |
| **Tanggal** | 3 Desember 2026 |
| **Konteks** | Techcomfest 2027 — Kompetisi Teknologi |
| **Status** | Draft untuk review tim — sistem akun mengikuti implementasi produksi (tanpa akun demo) |

---

## 1. Ringkasan Eksekutif

**PesanLokal** adalah platform berbasis peta yang membantu **pelaku usaha lokal mempromosikan usahanya** dan membantu **konsumen menemukan usaha di sekitarnya** dengan informasi yang akurat dan selalu diperbarui.

Mirip Google Maps, tetapi dengan perbedaan fundamental: seluruh usaha **didaftarkan dan dikelola langsung oleh pelaku usahanya sendiri**, sehingga informasi (jam buka, menu/produk, promo, kontak) dijamin akurat karena berasal dari sumber pertama — bukan dari crawling atau kontribusi pihak ketiga yang sering usang. Platform ini sekaligus menjadi media promosi gratis bagi UMKM yang selama ini bingung bagaimana cara memasarkan usahanya secara digital.

> **One-liner:** "Etalase digital usaha lokal — pelaku usaha yang mengisi, konsumen yang menemukan."

---

## 2. Latar Belakang & Masalah

### 2.1 Konteks

- Indonesia memiliki **±65 juta UMKM**, namun sebagian besar tidak punya kehadiran digital yang layak — tidak terdaftar di peta, atau terdaftar dengan informasi yang salah/usang.
- Di Google Maps, usaha kecil sering **tidak muncul**, jam bukanya salah, fotonya tidak ada, atau lokasinya meleset — karena datanya bergantung pada kontribusi pihak ketiga, bukan pemilik usahanya.
- **Kejadian nyata yang melatarbelakangi ide ini:** seorang pengguna mencari warung dan diarahkan ke tempat yang jauh, padahal ada warung serupa yang lebih dekat — hanya saja warung itu tidak terdata di platform mana pun.
- Di sisi lain, pelaku usaha **ingin promosi tapi bingung caranya**: tidak paham iklan digital, tidak punya website, dan media sosial terasa rumit untuk dikelola.

### 2.2 Pernyataan Masalah

> **Bagi konsumen:** "Saya ingin mencari usaha/warung di dekat saya, tapi informasi yang ada tidak akurat — yang dekat tidak terdaftar, yang terdaftar informasinya salah."
>
> **Bagi pelaku usaha:** "Saya ingin usaha saya dikenal orang, tapi saya tidak tahu harus promosi lewat mana dan bagaimana caranya."

### 2.3 Akar Masalah

| Masalah | Akar penyebab |
|---------|---------------|
| Informasi usaha lokal tidak akurat | Data diisi pihak ketiga, bukan pemilik usaha; tidak ada insentif memperbarui |
| Usaha kecil tidak ditemukan | Tidak terdaftar di platform peta; pemilik tidak tahu cara mendaftar |
| Promosi UMKM lemah | Tidak ada kanal promosi yang murah, mudah, dan tepat sasaran (audiens sekitar) |

---

## 3. Tujuan & Sasaran (Goals)

### 3.1 Tujuan Produk

| # | Tujuan | Ukuran Keberhasilan |
|---|--------|---------------------|
| G1 | Pelaku usaha dapat mendaftarkan & mempromosikan usahanya sendiri dengan mudah | Waktu median pendaftaran usaha ≤ 10 menit |
| G2 | Konsumen menemukan usaha terdekat yang relevan dengan informasi akurat | ≥ 90% pencarian menghasilkan usaha dalam radius yang diinginkan |
| G3 | Informasi di platform selalu akurat & terpercaya | ≥ 95% usaha terverifikasi admin; laporan info salah ≤ 5% |
| G4 | Menjadi kanal promosi digital pertama bagi UMKM yang belum terdigitalisasi | ≥ 50% usaha terdaftar belum pernah terdaftar di platform peta lain |

### 3.2 Non-Goals (Di Luar Cakupan v1)

- ❌ Transaksi/pemesanan & pembayaran di dalam aplikasi
- ❌ Logistik atau pengantaran
- ❌ Navigasi turn-by-turn sendiri (cukup integrasi/deep-link ke aplikasi peta)
- ❌ Iklan berbayar & monetisasi kompleks
- ❌ Fitur sosial media penuh (feed, follow antar pengguna)

---

## 4. Role & Persona

### 4.1 Struktur Role

```mermaid
flowchart TD
    A[Pengunjung Platform] --> B[Guest<br/>tanpa akun]
    A --> C[Pelaku Usaha<br/>registrasi mandiri + OTP email]
    A --> D[Admin<br/>satu akun, dibuat seeder]
```

| Role | Cara mendapatkan akun | Hak Akses Utama | Batasan |
|------|-----------------------|-----------------|---------|
| **Guest** | Tidak perlu akun | Melihat peta, mencari, melihat detail usaha & ulasan, rute (read-only) | Tidak dapat mengulas, menyimpan favorit, melapor, atau mendaftarkan usaha |
| **Pelaku Usaha** (role DB `user`) | Registrasi mandiri di `/register`, aktif setelah email diverifikasi OTP | Mendaftarkan & mengelola banyak usaha miliknya, promo & status buka, statistik, ulasan/favorit/laporan pada usaha lain | Tidak dapat mengakses endpoint/halaman admin; tidak dapat mengubah role sendiri |
| **Admin** (role DB `admin`) | **Tepat satu akun**, dibuat oleh seeder dari variabel lingkungan `ADMIN_*` — tidak bisa dibuat lewat registrasi publik | Verifikasi usaha, moderasi ulasan & laporan, kelola pengguna (tangguhkan/pulihkan), pengaturan platform, dashboard & Command Map | Tidak mendaftarkan usaha; tidak dapat ditangguhkan lewat panel |

Tidak ada akun demo, akun contoh, atau login simulasi. Seluruh akun dan data usaha berasal dari database. Akun lama berjenis "konsumen" dari versi sebelumnya tetap dapat login dan diperlakukan sebagai pelaku usaha yang belum memiliki usaha.

### 4.2 Persona

Persona di bawah adalah gambaran kebutuhan pengguna untuk riset produk, **bukan akun yang tersedia di aplikasi**.

**Persona 1 — Bu Siti, 48 th** *(Pelaku Usaha)*
- Punya warung makan rumahan; pelanggannya hanya orang yang kebetulan lewat.
- Ingin usahanya dikenal lebih luas, tapi tidak paham cara promosi digital.
- **Kebutuhan:** cara daftar yang gampang (cukup dari HP), halaman usaha yang bisa dibagikan ke WhatsApp, cara pasang info promo.

**Persona 2 — Rafi, 24 th** *(Guest / konsumen)*
- Anak kos yang sering cari makan/jasa di sekitar tempat tinggalnya.
- Frustrasi karena Google Maps sering menunjukkan tempat jauh atau sudah tutup permanen.
- **Kebutuhan:** peta usaha terdekat yang akurat, filter kategori, jam buka yang benar, ulasan jujur.

**Persona 3 — Andi, 27 th** *(Admin)*
- Pengelola platform; bertanggung jawab atas kualitas & kepercayaan data.
- **Kebutuhan:** antrian verifikasi usaha yang efisien, alat moderasi ulasan/laporan, statistik pertumbuhan platform.

---

## 5. Solusi & Proposisi Nilai

### 5.1 Proposisi Nilai

| Untuk | PesanLokal memberikan | Berbeda dari Google Maps karena |
|-------|----------------------|--------------------------------|
| Pelaku usaha | Etalase digital gratis + kanal promosi ke audiens sekitar | Dirancang untuk UMKM: pendaftaran mandiri super mudah, fitur promo, tanpa biaya iklan |
| Konsumen | Penemuan usaha terdekat dengan info akurat dari sumber pertama | Semua data diisi & diperbarui pemilik usaha, diverifikasi admin |
| Ekosistem lokal | Pemetaan lengkap usaha mikro yang selama ini "tak terlihat" | Fokus hyperlocal & UMKM, bukan tempat besar/komersial |

### 5.2 Prinsip Desain

1. **Source-of-truth dari pemilik** — informasi usaha hanya diubah oleh pemiliknya; konsumen bisa melapor jika salah.
2. **Verifikasi sebelum tayang** — usaha baru ditinjau admin agar platform tetap terpercaya.
3. **Sederhana untuk non-teknis** — jika bisa pakai WhatsApp, bisa mendaftarkan usaha.
4. **Peta sebagai antarmuka utama** — penemuan berbasis lokasi, bukan daftar teks.
5. **Satu peta, tiga wajah** — peta hadir di setiap role, tetapi tampilannya disesuaikan dengan kebutuhan masing-masing role (lihat §5.3).

### 5.3 Peta sebagai Fitur Utama di Setiap Role

Peta adalah layar utama (home) untuk **semua** role — bukan fitur tambahan. Setiap role mendapat varian tampilan peta yang berbeda, dengan standar UI premium (spesifikasi visual lengkap di [design.md](design.md)):

| Role | Nama Varian | Fokus Tampilan | Pembeda Visual Utama |
|------|-------------|----------------|----------------------|
| **Guest** | *Explore Map* | Penemuan cepat tanpa friksi | Peta terang & bersih, pin berwarna per kategori, kartu preview usaha muncul dari bawah (bottom sheet), CTA lembut "Masuk untuk menyimpan" |
| **Pelaku Usaha** | *Explore Map* + *Business Map* | Penemuan sekitar + performa usaha sendiri | Favorit tersimpan di akun, pin usaha sendiri menonjol, lingkaran radius jangkauan, panel statistik |
| **Admin** | *Command Map* | Pengawasan & moderasi | Tema gelap (midnight navy), pin berwarna status (kuning = menunggu verifikasi, biru = tayang, merah = dilaporkan), klik pin → panel aksi verifikasi |

**Acceptance criteria:** semua varian menggunakan basemap & komponen yang sama (satu codebase peta), dibedakan lewat layer, tema, dan pin — bukan implementasi terpisah. Data peta selalu berasal dari API/database; tidak ada data usaha contoh.

---

## 6. Fitur & Kebutuhan Fungsional

### 6.1 MVP (Fase 1) — *Must Have*

#### A. Guest

| ID | Fitur | Deskripsi |
|----|-------|-----------|
| F1 | Peta usaha sekitar | Peta interaktif menampilkan usaha dalam radius tertentu dari lokasi pengguna |
| F2 | Pencarian & filter | Cari berdasarkan nama/kategori (kuliner, jasa, toko, dll.) + filter jarak & status buka |
| F3 | Detail usaha | Halaman usaha: foto, deskripsi, kategori, jam buka, alamat + pin peta, kontak (WA/telepon), ulasan |
| F4 | Rute ke lokasi | Deep-link ke Google Maps/aplikasi peta untuk navigasi |
| F5 | Ajakan daftar | Guest diarahkan membuat akun saat ingin mengulas/menyimpan/mendaftarkan usaha |

**Acceptance criteria:** Guest dapat menemukan dan melihat detail usaha terdekat **tanpa login**, ≤ 3 tap dari layar awal.

#### B. Pengguna Masuk — interaksi dengan usaha lain

| ID | Fitur | Deskripsi |
|----|-------|-----------|
| F6 | Registrasi & login | Registrasi mandiri pelaku usaha (nama, nomor HP, email, password) + verifikasi OTP email; login dengan nomor HP atau email + password (detail di §7) |
| F7 | Ulasan & rating | Rating 1–5 + komentar pada usaha; satu ulasan per pengguna per usaha |
| F8 | Favorit | Simpan usaha ke daftar favorit (tersimpan di database, terikat ke akun) |
| F9 | Lapor informasi salah | Laporkan usaha tutup permanen / lokasi salah / info usang → masuk antrian admin |

#### C. Pelaku Usaha

| ID | Fitur | Deskripsi |
|----|-------|-----------|
| F10 | Pendaftaran usaha | Wizard: nama usaha → kategori → pin lokasi di peta → foto → jam buka → kontak. Status awal: *Menunggu Verifikasi*. Satu akun dapat memiliki lebih dari satu usaha |
| F11 | Kelola halaman usaha | Edit semua informasi usaha kapan saja (perubahan besar dapat memicu re-review) |
| F12 | Katalog produk/layanan | Daftar produk/menu/jasa dengan foto & harga (opsional, tanpa transaksi) |
| F13 | Promo & pengumuman | Pasang banner promo/diskon/pengumuman berbatas waktu di halaman usaha |
| F14 | Statistik sederhana | Jumlah kunjungan halaman, pencarian yang menampilkan usaha, klik kontak |
| F15 | Bagikan halaman usaha | Link publik usaha yang bisa disebarkan via WA/status/medsos |

**Acceptance criteria:** pelaku usaha non-teknis menyelesaikan F10 ≤ 10 menit (uji moderated, 8/10 peserta lolos).

#### D. Admin

| ID | Fitur | Deskripsi |
|----|-------|-----------|
| F16 | Verifikasi usaha | Antrian usaha baru: tinjau → setujui / tolak (dengan alasan) |
| F17 | Moderasi konten | Tinjau ulasan & laporan konsumen; takedown konten melanggar |
| F18 | Kelola kategori | CRUD kategori usaha |
| F19 | Kelola pengguna | Tangguhkan/pulihkan akun pelaku usaha yang melanggar; penangguhan langsung mencabut sesi aktif |
| F20 | Dashboard statistik | Jumlah usaha (per status/kategori/wilayah), pengguna aktif, tren pendaftaran |
| F21 | Command Map | Peta moderasi bertema gelap: pin berwarna status (menunggu/tayang/dilaporkan), clustering, aksi verifikasi langsung dari pin (lihat §5.3) |

**Acceptance criteria:** admin dapat memproses verifikasi 1 usaha ≤ 2 menit; SLA verifikasi ≤ 24 jam.

### 6.2 Fase 2 — *Should Have*

| Fitur | Deskripsi |
|-------|-----------|
| Verifikasi berjenjang | Badge "Terverifikasi" dengan bukti kepemilikan (foto tempat usaha + KTP) |
| Notifikasi promo sekitar | Konsumen dapat notifikasi promo dari usaha favorit/terdekat (opt-in) |
| Pencarian produk lintas usaha | Cari "sate ayam" → semua usaha terdekat yang menjualnya |
| Balasan ulasan | Pelaku usaha dapat membalas ulasan konsumen |
| Multi-foto & jam buka kompleks | Galeri foto, jam buka berbeda per hari/libur |

### 6.3 Fase 3 — *Could Have*

- Event & bazar lokal di peta (kolaborasi komunitas/pemda).
- Fitur pemesanan/reservasi sederhana (evolusi ke transaksi).
- Rekomendasi personalisasi berdasarkan riwayat pencarian.
- API publik untuk pemerintah daerah / peneliti UMKM.

---

## 7. Akun, Autentikasi & Keamanan

Bagian ini menjadi acuan tunggal untuk sistem akun. Implementasi: `server/src/routes/auth.routes.js`, `server/src/middlewares/auth.middleware.js`, `server/src/services/adminAccount.js`, `server/src/validators/account.js`, `client/src/context/AuthContext.jsx`, `client/src/pages/Login.jsx`, `client/src/pages/Register.jsx`.

### 7.1 User Roles

| Role | Pembuatan akun | Akses | Tidak boleh |
|------|----------------|-------|-------------|
| Admin | Seeder `npm run db:seed-admin` (juga otomatis setelah `db:migrate` bila `ADMIN_EMAIL` diisi) dari `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD` | `/admin`, `/admin/peta`, semua endpoint `/api/admin/*` | Dibuat lewat registrasi publik; lebih dari satu akun admin; mendaftarkan usaha |
| Pelaku usaha | Registrasi publik `/register` | `/usaha`, `/dashboard`, `/daftar-usaha`, endpoint usaha milik sendiri, ulasan, favorit, laporan | Akses halaman/endpoint admin; mengubah role; mengelola usaha milik orang lain |
| Guest | — | Landing, `/explore`, endpoint publik usaha tayang | Endpoint yang membutuhkan login |

### 7.2 Authentication Requirements

**Registrasi** (`POST /api/auth/register`)
- Input: nama (1–100 karakter), nomor HP Indonesia (`08…`, `628…`, atau `+628…`, 10–13 digit), email valid (dinormalisasi huruf kecil), password.
- Password minimal 8 karakter, memuat huruf dan angka, maksimal 72 byte. Validasi yang sama dijalankan di frontend dan backend.
- Akun baru selalu `role = user` dan `account_type = pelaku`. Field `role`/`account_type` dari klien diabaikan.
- Nomor HP dan email unik; duplikat ditolak HTTP 409.
- Registrasi **tidak** membuat sesi. Backend membuat OTP dan mengirimkannya lewat SMTP; respons hanya berisi email, masa berlaku, dan jeda kirim ulang.

**Verifikasi OTP** (`POST /api/auth/verify-otp`)
- OTP 6 digit acak dari backend, disimpan sebagai HMAC (bukan teks asli), berlaku 10 menit (`OTP_TTL_SECONDS`).
- Terikat ke akun, email, dan tujuan (`signup` atau `email_change`); tidak dapat dipakai untuk tujuan lain.
- Sekali pakai: challenge dihapus setelah berhasil; pemakaian ulang ditolak.
- Maksimal 5 percobaan salah (`OTP_MAX_ATTEMPTS`), setelah itu wajib kirim ulang.
- Respons kesalahan: `OTP_INVALID`, `OTP_EXPIRED`, `OTP_ATTEMPTS_EXCEEDED`.
- Berhasil → `email_verified_at` diisi di database dan token sesi diterbitkan.

**Kirim ulang OTP** (`POST /api/auth/resend-otp`): jeda minimal 60 detik (`OTP_RESEND_SECONDS`, respons `OTP_COOLDOWN` + `retry_after`), kode lama diganti. Bila SMTP gagal, respons `EMAIL_DELIVERY_FAILED` (HTTP 503) — tidak pernah dianggap terkirim.

**Login** (`POST /api/auth/login`): nomor HP atau email + password, diverifikasi dengan bcrypt terhadap database. Kredensial salah → HTTP 401 "Nomor HP, email, atau password salah". Email belum terverifikasi → HTTP 403 `EMAIL_NOT_VERIFIED` dan pengguna diarahkan ke layar OTP. Akun ditangguhkan → HTTP 403. Setelah login, frontend mengarahkan sesuai `landing` dari server: admin → `/admin`, pelaku dengan usaha → `/dashboard`, pelaku tanpa usaha → `/usaha`.

**Logout** (`POST /api/auth/logout`): menaikkan `token_version` sehingga semua token akun tersebut langsung tidak berlaku; frontend menghapus sesi lokal.

**Session & token**: JWT HS256 berlaku 7 hari, memuat `id` dan `token_version`. Setiap request terproteksi membaca ulang role, status penangguhan, versi token, dan status verifikasi email dari database — klaim role di token tidak dipercaya. Ganti password/email, logout, atau penangguhan mencabut token lama. Saat aplikasi dibuka, frontend memvalidasi sesi ke `GET /api/auth/me` dan menghapus sesi yang ditolak server.

**Ganti password / email** tersedia untuk pengguna yang login (`PATCH /api/auth/password`, `POST /api/auth/change-email` + OTP). **Lupa password belum tersedia** di v1; tautan tidak ditampilkan di halaman login sampai alur reset berbasis OTP diimplementasikan.

### 7.3 Database Requirements

| Tabel | Isi penting | Constraint |
|-------|-------------|-----------|
| `users` | `name`, `phone`, `email`, `password` (hash bcrypt), `role` (`user`/`admin`), `account_type`, `email_verified_at`, `token_version`, `suspended_at` | `users_phone_key` & `users_email_key` unik; `users_single_admin` = indeks unik parsial `WHERE role = 'admin'` → database menolak admin kedua |
| `email_verifications` | Challenge OTP aktif per akun: `code_hash`, `purpose`, `expires_at`, `resend_available_at`, `attempts` | PK `user_id` (satu challenge per akun), `email` unik, FK ke `users` `ON DELETE CASCADE`, check `purpose`/`attempts` |
| `businesses` | Data usaha, `owner_id`, `status` verifikasi | FK `owner_id` → `users.id` `ON DELETE CASCADE`; `reviewed_by` → admin |
| `reviews`, `favorites`, `reports` | Interaksi pengguna dengan usaha | FK ke `users` & `businesses`; satu ulasan per pengguna per usaha |

Migrasi dikelola Drizzle (`server/drizzle/*.sql`) dan dijalankan dengan `npm run db:migrate` tanpa reset data. Migrasi `0002_single_admin` berhenti dengan pesan jelas bila database sudah berisi lebih dari satu admin, sehingga operator memilih admin yang dipertahankan secara sadar. Seeder admin idempoten: bila admin sudah ada, tidak membuat akun baru dan tidak menimpa password.

### 7.4 Security Requirements

| Aspek | Ketentuan |
|-------|-----------|
| Password | bcrypt (cost 10 untuk pengguna, 12 untuk admin); password admin minimal 12 karakter; tidak ada password bawaan di source code |
| Kredensial admin | Hanya dari environment (`server/.env` / secret deployment); tidak pernah dikirim ke frontend |
| Proteksi endpoint | `requireAuth` di semua endpoint privat, `requireAdmin` di `/api/admin/*`; guard rute frontend hanya untuk navigasi |
| Validasi input | Validasi frontend + backend dengan aturan yang sama; body JSON maksimal 12 MB; nilai di luar daftar putih ditolak |
| Manipulasi role | Registrasi mengabaikan `role`; `PATCH /auth/me` menolak field `role`/`email`/`password`; `account_type` hanya dapat menjadi `pelaku`; indeks unik mencegah admin kedua |
| Rate limiting | Registrasi/login 20 permintaan/15 menit, verifikasi OTP 40, kirim ulang 10, profil 30 |
| Perlindungan OTP | HMAC dengan `OTP_SECRET`, kedaluwarsa, sekali pakai, batas percobaan, cooldown kirim ulang, terikat tujuan |
| Sesi | `token_version` untuk pencabutan, role & status dibaca ulang dari database setiap request |
| Transport | Helmet, CORS sesuai `CLIENT_ORIGIN`, SMTP dengan TLS/STARTTLS |

### 7.5 User Flow — Akun

```mermaid
flowchart TD
    A[Pelaku usaha buka /register] --> B[Isi nama, nomor HP, email]
    B --> C[Isi password + konfirmasi, setujui S&K]
    C --> D[POST /auth/register]
    D -->|409 duplikat / 400 validasi| B
    D -->|201| E[Server kirim OTP via SMTP]
    E --> F[Layar Verifikasi Email: masukkan 6 digit]
    F -->|salah / kedaluwarsa| G[Pesan kesalahan → coba lagi / kirim ulang setelah 60 dtk]
    G --> F
    F -->|benar| H[email_verified_at terisi + token sesi]
    H --> I[/usaha — beranda pelaku usaha/]
    I --> J[Daftarkan usaha → menunggu verifikasi admin]
    J --> K[/dashboard/]
    L[Login HP/email + password] -->|EMAIL_NOT_VERIFIED| F
    L -->|admin| M[/admin/]
    L -->|pelaku| I
    K --> N[Keluar → token dicabut]
```

---

## 8. Kebutuhan Non-Fungsional

| Kategori | Kebutuhan |
|----------|-----------|
| **Performa** | Peta & daftar usaha termuat ≤ 3 detik pada jaringan 3G/perangkat low-end; pencarian ≤ 1 detik |
| **Ketersediaan** | Uptime ≥ 99% |
| **Keamanan** | Lihat §7.4: password bcrypt, OTP email rate-limited & sekali pakai, RBAC dua role terautentikasi (Pelaku Usaha/Admin) + Guest, satu admin; data pribadi sesuai UU PDP; sanitasi input (anti-XSS/injeksi) |
| **Akurasi lokasi** | Pin lokasi presisi ≤ 20 m; geocoding dua arah (alamat ↔ koordinat) |
| **Aksesibilitas** | Bahasa sederhana, target sentuh besar, kontras WCAG AA |
| **Konsistensi UI** | Seluruh tampilan mengikuti design system di [design.md](design.md): palet 60-30-10 (powder blue / midnight navy / sunflower yellow), komponen & varian peta per role |
| **Skalabilitas** | Mendukung 10.000 usaha & 100.000 MAU; query geospasial terindeks (geohash/PostGIS) |

---

## 9. Alur Pengguna Utama

### 9.1 Alur Konsumen Menemukan Usaha

```mermaid
flowchart LR
    A[Buka app / web] --> B[Peta menampilkan usaha sekitar]
    B --> C[Cari / filter kategori]
    C --> D[Lihat detail usaha:<br/>jam buka, foto, ulasan, kontak]
    D --> E[Hubungi via WA / rute ke lokasi]
    E --> F[Kunjungi usaha]
    F --> G[Login dengan akun terdaftar → beri ulasan]
```

### 9.2 Alur Pelaku Usaha Mendaftarkan Usaha

```mermaid
flowchart LR
    A[Registrasi + verifikasi OTP email] --> B[Pilih 'Daftarkan Usaha']
    B --> C[Wizard: info, lokasi,<br/>foto, jam buka, kontak]
    C --> D[Status: Menunggu Verifikasi]
    D --> E{Review Admin ≤ 24 jam}
    E -->|Disetujui| F[Usaha tayang di peta]
    E -->|Ditolak| G[Notifikasi + alasan → perbaiki & ajukan ulang]
    F --> H[Kelola halaman, pasang promo,<br/>pantau statistik]
```

---

## 10. Metrik Keberhasilan (North Star & KPI)

**North Star Metric:** jumlah **koneksi konsumen→usaha per minggu** (klik kontak WA/telepon + klik rute).

| KPI | Target 3 Bulan | Target 6 Bulan |
|-----|---------------|----------------|
| Usaha terdaftar & terverifikasi | 150 | 750 |
| Koneksi konsumen→usaha / minggu | 500 | 3.000 |
| MAU konsumen | 2.000 | 10.000 |
| Median waktu pendaftaran usaha | ≤ 10 mnt | ≤ 7 mnt |
| SLA verifikasi admin | ≤ 24 jam | ≤ 12 jam |
| Laporan info salah per usaha aktif | ≤ 5% | ≤ 3% |

**Metrik pengaman (guardrail):** rasio usaha ditolak verifikasi ≤ 20%; rasio ulasan dimoderasi ≤ 5%.

---

## 11. Analisis Kompetitif

| Aspek | Google Maps | Instagram/medsos | **PesanLokal** |
|-------|-------------|------------------|----------------|
| Sumber data usaha | Crawling + kontribusi pihak ketiga | Pemilik (tapi tak terstruktur) | **Pemilik usaha, terstruktur & terverifikasi** |
| Akurasi info UMKM mikro | ⚠️ sering salah/tidak ada | ⚠️ tidak ada lokasi/jam baku | ✅ |
| Kemudahan daftar bagi UMKM | ⚠️ rumit (Business Profile, verifikasi lama) | ✅ mudah tapi bukan untuk discovery lokal | ✅ wizard ≤ 10 menit |
| Penemuan berbasis lokasi | ✅ | ❌ | ✅ fokus hyperlocal |
| Fitur promosi gratis tepat sasaran | ❌ (berbayar/terbatas) | ⚠️ tergantung follower | ✅ promo tampil ke pengguna sekitar |

**Positioning:** PesanLokal tidak melawan Google Maps sebagai alat navigasi — ia mengisi celah **direktori UMKM mikro yang akurat dan dikelola pemiliknya sendiri**, segmen yang paling buruk terlayani di platform besar.

---

## 12. Asumsi, Risiko & Mitigasi

### Asumsi Kunci (perlu divalidasi)
1. Pelaku usaha mau meluangkan waktu mendaftar & memperbarui informasi jika prosesnya mudah dan manfaatnya terlihat (statistik kunjungan).
2. Konsumen mau membuka aplikasi baru selain Google Maps untuk pencarian usaha lokal.
3. Verifikasi admin manual masih feasible di skala awal.

### Risiko & Mitigasi

| Risiko | Dampak | Kemungkinan | Mitigasi |
|--------|--------|-------------|----------|
| Cold start dua sisi (sedikit usaha → sedikit konsumen) | Tinggi | Tinggi | Luncurkan per-wilayah (density-first); onboarding kolektif via komunitas/kelurahan; tim mendampingi pemilik usaha mendaftar dengan akun & data asli |
| Data menjadi usang (pemilik malas update) | Tinggi | Sedang | Fitur lapor info salah; pengingat berkala; badge "diperbarui X hari lalu" |
| Usaha fiktif / spam | Sedang | Sedang | Registrasi wajib verifikasi email OTP; verifikasi admin wajib sebelum tayang; verifikasi berjenjang di Fase 2 |
| Penyalahgunaan akun / pengambilalihan admin | Tinggi | Rendah | Satu admin dari seeder berbasis environment, tidak ada registrasi admin, password admin ≥ 12 karakter, pencabutan sesi via `token_version` |
| Bottleneck verifikasi admin saat skala naik | Sedang | Sedang | Checklist verifikasi efisien, auto-flag duplikat, rekrut moderator wilayah |
| Konsumen tetap memakai Google Maps | Tinggi | Sedang | Fokus pada usaha yang *tidak ada* di Google Maps; SEO halaman publik usaha agar ditemukan dari pencarian web |

---

## 13. Rencana Rilis

| Fase | Lingkup | Timeline (indikatif) |
|------|---------|---------------------|
| **Alpha** | F1–F5 (Guest) + F6, F10, F16 (akun, daftar & verifikasi), onboarding 20 usaha nyata di 1 wilayah pilot | Minggu 1–6 |
| **Beta** | Semua fitur MVP (F1–F20), 1 kecamatan, feedback loop mingguan | Minggu 7–12 |
| **v1.0 (Demo Techcomfest)** | MVP stabil + data pilot nyata (usaha & pengguna aktual) sebagai bukti traction | Minggu 13–16 |
| **v1.x** | Fitur Fase 2 berdasarkan prioritas feedback | Pasca-kompetisi |

---

## 14. Pertanyaan Terbuka

1. Bentuk produk: web app (PWA) dulu, aplikasi Android native, atau keduanya? (Kecenderungan: **PWA-first** agar Guest bisa akses tanpa install dan halaman usaha bisa di-SEO.)
2. Penyedia peta: Google Maps API (akurat, berbayar) vs OpenStreetMap/Leaflet (gratis, perlu effort)? *(v1 memakai Leaflet + OpenStreetMap/Stadia.)*
3. ~~Apakah satu akun boleh mendaftarkan lebih dari satu usaha?~~ **Terjawab:** ya, satu akun pelaku usaha dapat mengelola banyak usaha.
4. Verifikasi admin v1: cukup review data, atau wajib bukti foto tempat usaha?
5. Radius default penemuan: 1 km, 2 km, atau bisa diatur pengguna?
6. Strategi onboarding wilayah pilot pertama — di mana dan bekerja sama dengan siapa (RW/kelurahan/komunitas UMKM)?
7. Penyedia SMTP produksi untuk OTP (mis. layanan email transaksional dengan domain pengirim terverifikasi) dan alur **lupa password** berbasis OTP untuk v1.x.

---

## 15. Lampiran

- **Glossarium:** UMKM = Usaha Mikro, Kecil & Menengah; RBAC = Role-Based Access Control; PWA = Progressive Web App; MAU = Monthly Active Users; SLA = Service Level Agreement; OTP = One-Time Password; HMAC = Hash-based Message Authentication Code.
- **Referensi:** evidence board Figma "PesanLokal — Product Planning" (Techcomfest 2027).
- **Design system:** [design.md](design.md) — palet warna, tipografi, komponen, dan spesifikasi varian peta per role.

---

*Dokumen ini adalah living document — perbarui setelah setiap siklus validasi dengan pengguna.*
