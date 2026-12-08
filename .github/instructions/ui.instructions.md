---
description: "Aturan UI PesanLokal: ikuti design system existing dan pakai ulang komponen yang sudah ada."
applyTo: "client/src/**/*.{jsx,js,css}"
---

# UI PesanLokal

- Ikuti design system di [copilot-instructions.md](../copilot-instructions.md): token warna `@theme` (`blue-*`, `navy-*`, `yellow-*`, `success`, `danger`, `info`), font `font-heading`/`font-body`/`font-mono`, radius `rounded-xl`/`rounded-2xl`/`rounded-3xl`, shadow `shadow-plate`/`shadow-key`.
- Tiru halaman/komponen existing yang paling mirip sebelum menulis markup baru.
- Pakai ulang komponen dan helper yang ada: `BackButton`, `FloatingHeader`, `ProfileMenu`, `ui/Kit.jsx`, `SectionTag`, `AuthShell`/`FloatField`, `map/SearchBox`, `lib/businessForm.js`, `lib/place.js`, `lib/gsap.js`.
- Jangan menambah warna, font, shadow, dekorasi (gradient, glow, blob, glassmorphism, emoji sebagai ikon), atau dependency baru.
- Teks UI berbahasa Indonesia santai-sopan ("kamu/-mu"), istilah sesuai domain (Usaha, Tayang, Rute, Promo, Ulasan); tanpa copy generik.
- Tanpa inline style, mobile-first, setiap input berlabel, focus terlihat, hormati `prefersReducedMotion()`.
