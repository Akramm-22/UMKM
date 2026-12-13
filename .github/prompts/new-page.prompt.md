---
mode: agent
description: "Buat halaman baru PesanLokal yang konsisten dengan desain existing."
---

Buat halaman baru: **${input:nama_halaman}**.

1. Baca [copilot-instructions.md](../copilot-instructions.md) dan ikuti seluruh aturannya.
2. Cari halaman existing di `client/src/pages/` yang paling mirip fungsinya (dashboard → `BusinessDashboard.jsx`/`AdminDashboard.jsx`, form → `BusinessRegister.jsx`, auth → `Login.jsx`/`Register.jsx`, peta → `components/ExploreMap.jsx`, publik → `Landing.jsx`/`NotFound.jsx`) dan tiru struktur, layout, kelas, serta gaya teksnya.
3. Pakai ulang komponen dan helper yang sudah ada (`BackButton`, `FloatingHeader`, `ProfileMenu`, `ui/Kit.jsx`, `SectionTag`, `AuthShell`, `map/SearchBox`, `lib/*`, `useAuth`). Buat komponen baru hanya bila belum ada.
4. Daftarkan route di `client/src/App.jsx` dengan `lazy()` dan guard `Protected` bila halaman butuh login.
5. Jangan menambah warna, font, shadow, dekorasi, atau dependency baru, dan jangan mengubah file UI lain kecuali untuk mendaftarkan route.
6. Teks UI berbahasa Indonesia sesuai domain PesanLokal; responsif mobile-first; setiap input berlabel; focus terlihat.
7. Jalankan `npm run build` di `client` untuk memastikan tidak ada error.
