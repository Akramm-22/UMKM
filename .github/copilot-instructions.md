# PesanLokal — Aturan Desain UI (wajib)

Desain yang **sudah ada** di `client/src` adalah acuan utama. Halaman/komponen baru harus meniru pola yang sudah ada. Jangan membuat design system baru dan jangan mengubah file UI yang sudah jadi kecuali diminta.

## Stack & struktur

- React 19 + Vite 8, React Router 7, Tailwind CSS v4 (token di `@theme` dalam `client/src/index.css`, tidak  ada `tailwind.config`).
- Animasi: `motion/react` (transisi kecil, `AnimatePresence`) dan GSAP lewat `client/src/lib/gsap.js` (jangan `registerPlugin` di tempat lain).
- Peta: `react-leaflet` + `leaflet`. HTTP: `axios` dengan `authHeader()` dari `context/AuthContext.jsx`.
- Bahasa UI: Indonesia (`<html lang="id">`).
- Folder:
  - `client/src/pages/` — halaman route (didaftarkan di `App.jsx`, dimuat `lazy`).
  - `client/src/components/` — komponen bersama; subfolder `ui/`, `map/`, `landing/`, `admin/`, `auth/`.
  - `client/src/lib/` — helper data/format (bukan UI).
  - `client/src/context/` — `AuthContext` (`useAuth`, `useBusinessStatus`, `authHeader`).

## Warna (hanya token ini)

| Peran | Token Tailwind | Hex |
|---|---|---|
| Latar utama (dominan) | `blue-50` / `blue-100` | `#F4FAFD` / `#EEF6FB` |
| Garis & border | `blue-200` / `blue-300` | `#DCEBF5` / `#B8D8EA` |
| Aksen biru muda | `blue-400` | `#8FBEDC` |
| Teks sekunder | `navy-500` | `#3A5680` |
| Teks/elemen | `navy-600` / `navy-700` | `#24406B` / `#16294F` |
| Teks utama, tombol utama, sidebar | `navy-800` | `#0F1E3D` |
| Latar gelap terdalam | `navy-900` | `#0A1428` |
| Aksen (CTA kedua, sorotan aktif) | `yellow-500` (hover `yellow-400`) | `#FFC914` / `#FFD23F` |
| Aksen teks kuning di latar terang | `yellow-600` | `#E6B000` |
| Status berhasil/tayang/buka | `success` | `#2E9E6B` |
| Status gagal/hapus/tutup | `danger` | `#E05252` |
| Info/tautan sekunder | `info` | `#4A90D9` |

- Kartu dan permukaan: `bg-white`. Badge status: `bg-success/10 text-success`, `bg-yellow-500/15 text-yellow-600`, `bg-danger/10 text-danger`.
- Teks di atas kuning selalu `text-navy-800`/`text-navy-900`; di atas navy pakai `text-blue-50` (judul) dan `text-blue-300` (sekunder).
- Hex langsung hanya boleh di tempat yang tidak bisa memakai class (ikon Leaflet `divIcon`, SVG chart) dan harus memakai hex dari tabel di atas.

## Tipografi

- `font-heading` = Plus Jakarta Sans (400/600/700/800): judul, tombol, angka besar.
- `font-body` = Inter (400/500): teks biasa (default `body`).
- `font-mono` / `.font-data` = JetBrains Mono: kode, angka tabular, eyebrow mono.
- Pola ukuran:
  - Judul halaman: `font-heading font-extrabold text-xl sm:text-2xl` (dashboard) atau `text-3xl sm:text-[2.15rem] leading-tight tracking-tight` (auth).
  - Judul section landing: `font-heading font-extrabold text-2xl sm:text-3xl` / `text-3xl lg:text-5xl`.
  - Judul kartu: `font-heading font-bold text-sm`–`text-lg`.
  - Body: `text-sm text-navy-500`/`text-navy-700`; keterangan kecil `text-xs`/`text-[11px] text-navy-500`.
  - Label field: `text-xs font-bold text-navy-700`; wajib ditandai `<span className="text-danger"> *</span>`.
  - Eyebrow: `text-[11px]`/`text-xs font-bold uppercase tracking-widest text-navy-500` (atau `text-yellow-500` di latar navy).

## Spacing, radius, shadow, border

- Container: `max-w-6xl mx-auto px-5` (landing), `mx-auto px-4 sm:px-6 py-6 max-w-6xl` (dashboard). Section landing `py-16`.
- Jarak: `gap-2`–`gap-4`, `space-y-3.5`/`space-y-4`, padding kartu `p-4 sm:p-5` atau `p-6`.
- Radius: input & tombol `rounded-xl`; kartu `rounded-2xl`; panel besar/sidebar `rounded-3xl`; chip & badge `rounded-full`; panel khas `rounded-pin` (token `--radius-pin`).
- Shadow (hanya ini): `shadow-plate` (kartu), `shadow-key` (tombol bertekstur), `shadow`/`shadow-md`/`shadow-lg`/`shadow-xl`/`shadow-2xl` bawaan Tailwind dengan warna `shadow-navy-900/20`–`/30`.
- Border: `border border-blue-200` atau `ring-1 ring-blue-200`; pemisah `divide-y divide-blue-100` / `border-t border-blue-100`.

## Pola komponen

- **Tombol utama:** `bg-navy-800 hover:bg-navy-700 text-blue-50 font-heading font-bold rounded-xl px-4 py-2.5 text-sm transition-colors`.
- **Tombol aksen:** `bg-yellow-500 hover:bg-yellow-400 text-navy-800`.
- **Tombol sekunder:** `bg-white ring-1 ring-blue-200 hover:ring-navy-500 text-navy-700` atau `bg-blue-100 hover:bg-blue-200 text-navy-700`.
- **Tombol bahaya:** `text-danger ring-1 ring-danger/30 hover:bg-danger/10`.
- **Komponen tombol:** pakai `Button` dari `components/ui/Kit.jsx` (varian `primary | accent | ghost | danger`, state `idle | loading | success`) bila cocok.
- **Input form:**
  - Pola dashboard/form usaha (`pages/BusinessRegister.jsx`):
    - Pembungkus `w-full flex items-center gap-3 border rounded-xl px-4 py-3 text-sm bg-blue-50 border-transparent focus-within:border-navy-600 focus-within:bg-white`.
    - Saat error: `bg-danger/5 border-danger`.
    - Pesan error: `text-[11px] font-semibold text-danger` dengan `role="alert"`.
  - Pola auth: `FloatField` dari `pages/Login.jsx` (label mengambang, `rounded-2xl`, `h-[3.75rem]`).
- **Chip pilihan:** `text-xs font-semibold px-3 py-2 rounded-full border`; aktif `bg-navy-800 text-blue-50 border-navy-800`, tidak aktif `bg-white text-navy-700 border-blue-300 hover:border-navy-600`; pakai `aria-pressed`.
- **Kartu:** `bg-white rounded-2xl border border-blue-200` (+ `shadow-plate` bila menonjol). Kartu sorotan: `bg-navy-800 text-blue-50`. Panel khas: `Plate` dari `ui/Kit.jsx`.
- **Badge status:** `inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full` + warna status (lihat `StatusBadge` di `pages/BusinessDashboard.jsx`).
- **Daftar data (pengganti tabel):** project tidak memakai `<table>`; pakai daftar baris di dalam kartu `divide-y divide-blue-100 border border-blue-100 rounded-xl`, tiap baris `flex justify-between px-3.5 py-2.5 text-xs`.
- **Navbar landing:** pill `bg-navy-800 text-blue-50 h-16 rounded-[32px]` yang menjadi penuh saat scroll (`pages/Landing.jsx`).
- **Sidebar dashboard:**
  - Wadah `aside hidden lg:flex flex-col w-64 bg-navy-800 text-blue-300 m-3 rounded-3xl p-5`.
  - Item `px-3.5 py-2.5 rounded-xl text-sm font-semibold`, item aktif berlatar `bg-yellow-500 text-navy-800`.
  - Bagian bawah berisi `ProfileMenu`.
  - Acuan: `pages/BusinessDashboard.jsx`, `pages/AdminDashboard.jsx`.
- **Modal:**
  - Overlay `fixed inset-0 z-[1400] bg-navy-900/50 flex items-center justify-center p-5`.
  - Kotak `bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl`.
  - Atribut `role="dialog"`/`"alertdialog"` + `aria-modal="true"`.
  - Animasi `motion` skala 0.95→1.
- **Drawer detail:** `aside` kanan `max-w-md h-full bg-white shadow-2xl`, masuk dengan spring dari `x: '100%'` (`DetailDrawer` di `pages/BusinessDashboard.jsx`).
- **Empty state:** ikon dalam kotak `w-14 h-14 rounded-2xl bg-blue-100 text-navy-500`, judul `font-heading font-bold`, teks `text-xs text-navy-500`, satu aksi (lihat `Empty` di `pages/BusinessDashboard.jsx`).
- **Loading:** kerangka `rounded-2xl bg-white border border-blue-200 animate-pulse`; spinner `Loader2` + `animate-spin`.
- **Notifikasi:** toast `role="status"` di bawah layar (lihat `pages/BusinessDashboard.jsx`).

## Pola layout halaman

- **Dashboard:** `flex` dengan sidebar navy di kiri (desktop) dan `main flex-1 overflow-y-auto`. Di atas konten:
  - breadcrumb kecil `text-[11px] text-navy-500`;
  - `h1`;
  - deskripsi `text-xs text-navy-500`;
  - aksi utama di kanan (`flex flex-wrap items-end gap-3`).
- **Statistik:** grid `grid grid-cols-2 lg:grid-cols-4 gap-3`; konten dua kolom `grid lg:grid-cols-12`.
- **Auth:** `AuthShell` (`components/auth/AuthShell.jsx`) dengan eyebrow, `h1`, deskripsi, form.
- **Peta full-screen:** `FloatingHeader` + kolom kiri `w-[25rem]` (desktop) / bottom sheet (HP) (`components/ExploreMap.jsx`).
- **Responsif:** mobile-first; titik ubah utama `sm`, `md`, `lg`. Sidebar dashboard hanya `lg:`, HP memakai navigasi atas/bawah.

## Ikon

- **Utama:** `lucide-react` (ukuran 12–18, ikut warna teks).
- `@phosphor-icons/react` hanya di area admin dan `ui/Kit.jsx` (`weight="duotone"`/`"bold"`); jangan dicampur di halaman non-admin.
- Ikon hanya untuk aksi atau penanda yang berfungsi. Tombol ikon tanpa teks wajib `aria-label`.

## Gaya bahasa UI

- Bahasa Indonesia santai-sopan, menyapa pengguna dengan "kamu/-mu" (mis. "Kelola usahamu", "Tandai titik lokasi usahamu di peta.").
- **Istilah baku:**
  - Pengguna dan peran: `Usaha`, `Pelaku Usaha`, `Konsumen`, `Tetangga`, `Admin`.
  - Status usaha: `Tayang`, `Menunggu verifikasi`, `Perlu perbaikan`, `Ditinjau ulang`, `Buka`/`Tutup`.
  - Fitur: `Peta Usaha`, `Rute`, `Promo`, `Ulasan`, `Daftarkan Usaha`, `Masuk`/`Daftar`/`Keluar`.
- Kalimat pendek dan konkret. Error menyebut penyebab + langkah: "Data usaha gagal dimuat. Periksa koneksi server."
- Angka dan tanggal format Indonesia: `formatRupiah` (`lib/place.js`), `toLocaleString('id-ID')`.

## Komponen & helper yang wajib dipakai ulang

| Kebutuhan | Pakai |
|---|---|
| Tombol kembali | `components/BackButton.jsx` (varian `light`/`dark`/`ghost`) |
| Header halaman peta | `components/FloatingHeader.jsx` |
| Menu profil/akun | `components/ProfileMenu.jsx` |
| Tombol, papan judul, panel, titik status | `components/ui/Kit.jsx` (`Button`, `Signpost`, `Plate`, `StatusDot`) |
| Label section bernomor (landing) | `components/landing/SectionTag.jsx` |
| Kerangka halaman masuk/daftar | `components/auth/AuthShell.jsx`, `FloatField` dari `pages/Login.jsx` |
| Kotak cari + saran | `components/map/SearchBox.jsx` |
| Kontrol & layer peta | `components/map/MapUI.jsx`, `components/map/MapLayers.jsx` |
| Detail usaha | `components/BusinessDetailPanel.jsx` |
| Grafik admin | `components/admin/Charts.jsx` |
| Opsi kategori/layanan/pembayaran/fasilitas | `lib/businessForm.js` (`CATEGORY_OPTIONS`, `PAYMENT_OPTIONS`, `labelOf`, …) |
| Jam buka, jarak, rupiah | `lib/place.js` (`openStatus`, `weeklyHours`, `distanceKm`, `formatRupiah`) |
| Kategori usaha (label/warna) | `catMeta` dari `lib/myBusinesses.js` |
| Animasi | `lib/gsap.js` (`prefersReducedMotion`, `useMagnetic`, `useTilt`, `useCountTo`, `useStaggerIn`, `splitLines`), `lib/scrollReveal.js` |
| Auth & header API | `useAuth`, `authHeader` dari `context/AuthContext.jsx` |

## Aturan wajib

1. Desain existing adalah acuan utama; tiru halaman/komponen yang paling mirip sebelum menulis markup baru.
2. Pakai ulang komponen dan helper di atas. Buat komponen baru hanya bila memang belum ada, letakkan di subfolder `components/` yang sesuai.
3. Dilarang menambah warna, font, shadow, radius, atau token baru di luar yang tercantum di sini / `@theme`.
4. Dilarang menambah dekorasi yang bukan bagian pola existing pada UI baru: gradient, glassmorphism, glow, blob, emoji sebagai ikon, animasi berlebihan.
5. Dilarang copy generik ("Welcome to…", "Unlock the power of…", "Seamless", "Elevate"). Tulis teks realistis tentang usaha lokal, peta, rute, ulasan, dan promo sesuai gaya bahasa di atas.
6. Tanpa inline `style` (kecuali nilai dinamis yang tidak bisa dibuat dengan class, mis. posisi/progres hasil hitungan).
7. Responsif mobile-first; cek tampilan HP dan desktop.
8. Setiap input punya `<label>` (boleh `sr-only`); focus terlihat (`:focus-visible` kuning global, atau `focus-within:border-navy-600` pada pembungkus input).
9. Hormati `prefers-reduced-motion` lewat `prefersReducedMotion()` untuk animasi GSAP.
10. Jangan menambah dependency baru tanpa bertanya terlebih dahulu.
