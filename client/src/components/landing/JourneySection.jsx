import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../../lib/gsap.js';
import { useAuth } from '../../context/AuthContext.jsx';
import SectionTag from './SectionTag.jsx';
import { time } from 'motion/react';

// diadaptasi dari section "8x ausgezeichnet" sxlvx.de: angka relief raksasa, nama tahap melintas di belakang goresannya
const STEPS = [
  { title: 'Buat akun', when: 'Hari 1', time: '± 2 menit', desc: 'Daftar dengan nama, nomor, dan email aktif.' },
  { title: 'Cek email', when: 'Hari 1', time: '± 1 menit', desc: 'Masukkan kode verifikasi yang dikirim ke emailmu untuk mengaktifkan akun.' },
  { title: 'Isi profil', when: 'Hari 1', time: '± 5 menit', desc: 'Dari beranda, pilih “Daftarkan Usaha”: nama, kategori, kontak, dan jam buka.' },
  { title: 'Pasang pin', when: 'Hari 1', time: '± 3 menit', desc: 'Tandai lokasi di peta, lalu tambahkan foto dan menu andalanmu.' },
  { title: 'Diverifikasi', when: 'Hari 1–2', time: '≤ 24 jam', desc: 'Admin mencocokkan foto, lokasi, dan kontak supaya peta tetap terpercaya.' },
  { title: 'Tayang', when: 'Hari 2', time: 'Langsung', desc: 'Pin usahamu muncul untuk tetangga sekitar, lengkap dengan rute & WhatsApp.' },
  { title: 'Dapat ulasan', when: 'Minggu 1', time: 'Tiap hari', desc: 'Pembeli dengan akun asli memberi bintang dan cerita pengalaman mereka.' },
  { title: 'Tumbuh', when: 'Minggu 2 dst.', time: 'Berkelanjutan', desc: 'Pasang promo, perbarui menu, dan pantau kunjungan ke usahamu.' },
];
// pusat vertikal dua lubang angka 8 (proporsi tinggi viewBox 600×900)
const ROWS = [230 / 900, 650 / 900];
const WINDOW = 0.26;
const pad = (n) => String(n).padStart(2, '0');
const digitBox = (H, W) => (W >= 1024 ? { h: 0.76 * H, dy: 0.08 * H } : { h: Math.min(0.88 * H, 1.2 * W), dy: 0 });
// dua lobus searah jarum jam, lubang lonjong berlawanan arah → terpotong dengan aturan nonzero
const EIGHT = 'M90 225A210 200 0 1 1 510 225A210 200 0 1 1 90 225Z'
  + 'M50 640A250 245 0 1 1 550 640A250 245 0 1 1 50 640Z'
  + 'M205 230A95 120 0 1 0 395 230A95 120 0 1 0 205 230Z'
  + 'M185 650A115 150 0 1 0 415 650A115 150 0 1 0 185 650Z';

function Eight({ className }) {
  return (
    <svg data-relief viewBox="0 0 600 900" className={className}>
      <path d={EIGHT} fill="currentColor" />
    </svg>
  );
}

function Heading({ className = '' }) {
  return (
    <div className={className}>
      <SectionTag n="04" label="Untuk Pemilik Usaha" />
      <h2 className="font-heading font-extrabold text-3xl lg:text-5xl leading-[1.02] mt-4 tracking-tight">
        8 tahap,<br /><span className="italic text-yellow-600">dari daftar sampai ramai.</span>
      </h2>
    </div>
  );
}

function Cta({ to }) {
  return (
    <Link to={to} data-magnetic className="group inline-flex items-center gap-3 bg-navy-800 hover:bg-navy-700 text-blue-50 text-sm font-heading font-bold pl-5 pr-2 py-2 rounded-full shadow-lg shadow-navy-800/20 transition-colors">
      Mulai sekarang
      <span className="w-8 h-8 rounded-full bg-yellow-500 text-navy-900 flex items-center justify-center transition-transform group-hover:-rotate-45"><ArrowRight size={15} /></span>
    </Link>
  );
}

export default function JourneySection() {
  const { user } = useAuth();
  const ctaTo = !user ? '/register' : user.role === 'admin' ? '/admin' : '/daftar-usaha';
  const [still] = useState(prefersReducedMotion);
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const stage = useRef(null);

  useGSAP(() => {
    if (still) return undefined;
    const q = gsap.utils.selector(stage);
    const plates = q('[data-plate]');
    const reliefs = q('[data-relief]');
    const digit = reliefs[0];
    let W = window.innerWidth;
    let H = window.innerHeight;
    let P = 0;
    let vel = 0;
    let lastY = window.scrollY;
    let lastActive = 0;
    let pointerX = null;

    const measure = () => {
      W = stage.current.clientWidth;
      H = stage.current.clientHeight;
      const { h, dy } = digitBox(H, window.innerWidth);
      plates.forEach((p, i) => { p._w = p.offsetWidth; p.style.setProperty('--y', `${(H - h) / 2 + dy + ROWS[i % 2] * h}px`); });
    };

    const render = () => {
      const n = plates.length;
      let best = { c: -1, i: lastActive };
      plates.forEach((p, i) => {
        const t = (P - (i * (1 - WINDOW)) / (n - 1)) / WINDOW;
        if (t < 0 || t > 1) { p.style.visibility = 'hidden'; return; }
        p.style.visibility = 'visible';
        const u = t - 0.5;
        const w = p._w || W;
        const dir = i % 2 ? -1 : 1;
        // pangkat tiga: cepat di tepi, melambat saat lewat tengah agar sempat terbaca
        const x = (W - w) / 2 + dir * 8 * u * u * u * ((W + w) / 2 + 60);
        const c = Math.max(0, 1 - Math.abs(u) * 4);
        p.style.setProperty('--x', `${x.toFixed(1)}px`);
        p.style.setProperty('--c', c.toFixed(2));
        if (c > best.c) best = { c, i };
      });
      if (best.i !== lastActive) { lastActive = best.i; setActive(best.i); }

      // cahaya bergerak mengikuti scroll (dan kursor bila ada), bayangan relief berlawanan arah
      const r = digit.getBoundingClientRect();
      const lx = pointerX ?? W * (0.5 + 0.4 * Math.sin(window.scrollY / (H * 0.85)));
      const dx = r.left + r.width / 2 - lx;
      const dy = r.top + r.height / 2 - H * 0.2;
      const d = Math.hypot(dx, dy) || 1;
      reliefs.forEach((el) => {
        el.style.setProperty('--ox', `${((dx / d) * 18).toFixed(1)}px`);
        el.style.setProperty('--oy', `${((dy / d) * 18).toFixed(1)}px`);
      });
    };

    measure();
    ScrollTrigger.create({
      trigger: root.current, start: 'top top', end: 'bottom bottom',
      onUpdate: (self) => { P = self.progress; render(); },
      onRefresh: (self) => { measure(); P = self.progress; render(); },
    });

    // kemiringan dari kecepatan scroll, dihaluskan per frame
    const tick = () => {
      const y = window.scrollY;
      vel += (y - lastY - vel) * 0.25;
      lastY = y;
      if (Math.abs(vel) < 0.01) vel = 0;
      const sk = gsap.utils.clamp(-14, 14, -vel * 0.35);
      plates.forEach((p) => p.style.setProperty('--sk', `${sk.toFixed(1)}deg`));
    };
    gsap.ticker.add(tick);

    gsap.from(q('[data-digit-wrap]'), {
      scale: 0.82, autoAlpha: 0, duration: 1.4, ease: 'expo.out',
      scrollTrigger: { trigger: root.current, start: 'top 70%', once: true },
    });

    const el = stage.current;
    const onMove = (e) => { pointerX = e.clientX - el.getBoundingClientRect().left; render(); };
    const onLeave = () => { pointerX = null; render(); };
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerleave', onLeave);
    }
    return () => {
      gsap.ticker.remove(tick);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, { scope: root, dependencies: [still] });

  if (still) {
    return (
      <section id="daftar" className="relative py-16 bg-blue-50">
        <div className="max-w-6xl mx-auto px-5">
          <Heading />
          <ol className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="bg-white border border-blue-200 rounded-2xl p-4">
                <p className="font-mono text-[11px] text-navy-500">TAHAP {pad(i + 1)} · {s.when}</p>
                <p className="font-heading font-extrabold text-lg mt-1">{s.title}</p>
                <p className="text-xs text-navy-500 mt-1">{s.desc}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6"><Cta to={ctaTo} /></div>
        </div>
      </section>
    );
  }

  const digit = 'journey-eight select-none';
  return (
    <section id="daftar" ref={root} className="relative h-[700svh] bg-blue-50">
      <div ref={stage} className="sticky top-0 h-svh overflow-hidden bg-dots">
        {/* angka relief: lapisan bawah berbayang, plat melintas, lapisan atas menutup plat di bagian goresan */}
        <div data-digit-wrap className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-hidden="true">
          <Eight className={`journey-relief ${digit}`} />
        </div>

        <ul className="absolute inset-0 pointer-events-none" aria-hidden="true">
          {STEPS.map((s, i) => (
            <li key={s.title} data-plate className="journey-plate">
              <p className="journey-plate-meta absolute left-1 bottom-full mb-3 font-mono text-[11px] font-bold tracking-widest text-navy-500 whitespace-nowrap">TAHAP {pad(i + 1)} · {s.when.toUpperCase()} · {s.time.toUpperCase()}</p>
              <p className="journey-plate-title font-heading font-extrabold leading-[0.9] tracking-tight whitespace-nowrap text-[min(16svh,15vw)]">{s.title}</p>
            </li>
          ))}
        </ul>

        <div className="absolute inset-0 flex items-center justify-center pointer-events-none" aria-hidden="true">
          <Eight className={`journey-relief-top ${digit}`} />
        </div>

        {/* lapisan antarmuka */}
        <div className="relative z-10 h-full max-w-6xl mx-auto px-5 pt-24 pb-8 flex flex-col justify-between pointer-events-none">
          <Heading className="pointer-events-auto max-w-md" />
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="pointer-events-auto">
              <p className="font-mono text-xs text-navy-500"><span className="text-navy-800 font-bold text-base">{pad(active + 1)}</span> / {pad(STEPS.length)}</p>
              <div className="flex gap-1.5 mt-2" aria-hidden="true">
                {STEPS.map((s, i) => <span key={s.title} className={`h-1.5 rounded-full transition-all duration-500 ${i === active ? 'w-8 bg-navy-800' : i < active ? 'w-3 bg-navy-500' : 'w-3 bg-blue-300'}`} />)}
              </div>
              <p key={active} aria-hidden="true" className="animate-page-in mt-3 max-w-xs text-sm text-navy-600 bg-blue-50/80 backdrop-blur-sm rounded-lg">{STEPS[active].desc}</p>
              <div className="mt-5"><Cta to={ctaTo} /></div>
            </div>
          </div>
        </div>

        <ol className="sr-only">
          {STEPS.map((s, i) => <li key={s.title}>Tahap {i + 1}: {s.title} — {s.when}, {s.time}. {s.desc}</li>)}
        </ol>
      </div>
    </section>
  );
}
