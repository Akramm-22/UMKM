import { useRef, useState } from 'react';
import {
  ShieldCheck, BadgeCheck, Flag, Star, Clock, HandCoins, Lock, Check, Camera, MapPin, Phone, UserCheck, EyeOff, FastForward,
} from 'lucide-react';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../../lib/gsap.js';
import SectionTag from './SectionTag.jsx';

// diadaptasi dari section "Ausgestellt." sxlvx.de: buku ring yang dibuka & dibalik halamannya lewat scroll atau seret
const ITEMS = [
  {
    tab: 'Verifikasi', icon: ShieldCheck, title: 'Diverifikasi admin, bukan bot',
    text: 'Setiap usaha baru ditinjau satu per satu sebelum tayang. Data yang meragukan dikembalikan ke pemilik dengan catatan perbaikan.',
    stat: '≤24 jam', quote: 'Ditinjau manusia, satu per satu.',
    visual: 'checks',
  },
  {
    tab: 'Lencana', icon: BadgeCheck, title: 'Lencana yang bisa kamu cek',
    text: 'Lencana Terverifikasi hanya muncul pada usaha yang lolos tinjauan admin. Tanpa lencana, berarti belum tayang.',
    stat: '1 lencana', quote: 'Tanpa lencana, belum tayang.',
    visual: 'badge',
  },
  {
    tab: 'Laporan', icon: Flag, title: 'Info salah? Laporkan dalam 2 ketukan',
    text: 'Usaha tutup, pindah, atau fiktif bisa langsung dilaporkan dari halaman detail. Admin menindaklanjuti dan bisa menurunkan pin sementara.',
    stat: '2 ketukan', quote: 'Info keliru tidak dibiarkan.',
    visual: 'chips',
  },
  {
    tab: 'Ulasan', icon: Star, title: 'Ulasan dari akun asli',
    text: 'Hanya pengguna yang masuk yang bisa memberi bintang — satu akun, satu ulasan per usaha.',
    stat: '1 akun', quote: 'Satu akun, satu ulasan.',
    visual: 'review',
  },
  {
    tab: 'Pemilik', icon: Clock, title: 'Langsung dari pemiliknya',
    text: 'Jam buka, harga, dan menu diisi & diperbarui sendiri oleh pemilik usaha — bukan hasil tebakan.',
    stat: '100%', quote: 'Diisi pemiliknya sendiri.',
    visual: 'hours',
  },
  {
    tab: 'Adil', icon: HandCoins, title: 'Urutan tidak bisa dibeli',
    text: 'Tidak ada iklan berbayar dan 0% komisi. Hasil pencarian diurutkan dari relevansi, jarak, dan kelengkapan info.',
    stat: '0%', quote: 'Tanpa iklan, tanpa komisi.',
    visual: 'zero',
  },
  {
    tab: 'Privasi', icon: Lock, title: 'Data pribadi pemilik tetap privat',
    text: 'Foto KTP hanya dipakai admin untuk verifikasi dan tidak pernah ditampilkan ke publik.',
    stat: 'KTP', quote: 'Hanya dilihat admin.',
    visual: 'privacy',
  },
];
const N = ITEMS.length + 1;
// setelah lembar terakhir: jeda di halaman indeks, lalu sampul belakang menutup buku
const DWELL = 0.6;
const EX = 1.4;
const STEPS = N + 1 + DWELL + EX + 0.2;
const RINGS = [0.0833, 0.1994, 0.3155, 0.6845, 0.8006, 0.9167];
const pad = (n) => String(n).padStart(2, '0');
const ez = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const cl = (v) => Math.min(1, Math.max(0, v));

function Visual({ kind }) {
  const box = 'mt-[5cqw] rounded-[3cqw] bg-white ring-1 ring-black/5 p-[4cqw] text-[3.4cqw]';
  if (kind === 'checks') return (
    <ul className={`${box} space-y-[2.4cqw]`}>
      {[[Camera, 'Foto tampak depan cocok'], [MapPin, 'Pin sesuai alamat'], [Phone, 'WhatsApp aktif'], [UserCheck, 'Identitas pemilik dicek']].map(([I, t]) => (
        <li key={t} className="flex items-center gap-[2cqw]"><span className="w-[5cqw] h-[5cqw] rounded-full bg-success text-white flex items-center justify-center"><Check className="w-[3cqw] h-[3cqw]" /></span><I className="w-[3.4cqw] h-[3.4cqw] text-navy-500" />{t}</li>
      ))}
    </ul>
  );
  if (kind === 'badge') return (
    <div className={`${box} flex items-center gap-[4cqw]`}>
      <span className="w-[20cqw] h-[20cqw] rounded-full bg-gradient-to-br from-yellow-400 to-yellow-600 text-navy-800 flex flex-col items-center justify-center shadow-[0_0_0_2cqw_rgba(255,201,20,.18)]"><BadgeCheck className="w-[8cqw] h-[8cqw]" /><span className="text-[2.2cqw] font-extrabold">TERVERIFIKASI</span></span>
      <p className="text-navy-600 leading-snug">Cari lencana ini di setiap profil usaha.</p>
    </div>
  );
  if (kind === 'chips') return (
    <div className={`${box} flex flex-wrap gap-[1.6cqw]`}>
      {['Tidak ditemukan', 'Sudah tutup', 'Lokasi salah', 'Info tidak sesuai'].map((r, i) => <span key={r} className={`px-[2.4cqw] py-[1cqw] rounded-full font-semibold ${i === 1 ? 'bg-danger/15 text-danger' : 'bg-blue-100 text-navy-600'}`}>{r}</span>)}
    </div>
  );
  if (kind === 'review') return (
    <div className={box}>
      <div className="flex items-center gap-[2cqw]"><span className="w-[6cqw] h-[6cqw] rounded-full bg-yellow-500 text-navy-800 font-extrabold flex items-center justify-center">R</span><b>Rafi</b><span className="ml-auto flex">{[0, 1, 2, 3, 4].map((i) => <Star key={i} className="w-[3cqw] h-[3cqw] text-yellow-500 fill-yellow-500" />)}</span></div>
      <p className="text-navy-600 mt-[2cqw]">“Lauknya rumahan banget, porsi pas buat sarapan.”</p>
    </div>
  );
  if (kind === 'hours') return (
    <div className={`${box} space-y-[1.4cqw]`}>
      {[['Sen–Kam', '06.00–14.00'], ['Jumat', '06.00–11.30'], ['Minggu', 'Tutup']].map(([d, h]) => <div key={d} className="flex justify-between"><span className="text-navy-500">{d}</span><b className={h === 'Tutup' ? 'text-danger' : ''}>{h}</b></div>)}
    </div>
  );
  if (kind === 'zero') return (
    <div className={`${box} flex items-baseline gap-[2cqw]`}><b className="font-heading text-[12cqw] leading-none text-yellow-600">0%</b><span className="text-navy-600">komisi · selamanya untuk UMKM mikro</span></div>
  );
  return (
    <div className={`${box} flex flex-wrap gap-[1.6cqw]`}>
      <span className="flex items-center gap-[1cqw] px-[2.4cqw] py-[1cqw] rounded-full bg-success/15 text-success font-semibold"><Check className="w-[3cqw] h-[3cqw]" /> Info usaha publik</span>
      <span className="flex items-center gap-[1cqw] px-[2.4cqw] py-[1cqw] rounded-full bg-blue-100 text-navy-600 font-semibold"><EyeOff className="w-[3cqw] h-[3cqw]" /> KTP hanya admin</span>
    </div>
  );
}

function Holes({ side }) {
  return RINGS.map((y) => <span key={y} className={`tb-hole ${side === 'left' ? 'left-[3.2cqw]' : 'right-[3.2cqw]'}`} style={{ top: `${y * 100}%` }} aria-hidden="true" />);
}

// isi halaman kanan (depan lembar) untuk butir ke-k
function FrontPage({ item, k }) {
  const Icon = item.icon;
  return (
    <div className="tb-paper h-full flex flex-col pl-[12cqw] pr-[7cqw] py-[8cqw] text-navy-800">
      <Holes side="left" />
      <div className="flex items-center justify-between">
        <span className="w-[10cqw] h-[10cqw] rounded-[3cqw] bg-navy-800 text-yellow-400 flex items-center justify-center"><Icon className="w-[5cqw] h-[5cqw]" /></span>
        <span className="font-mono text-[2.8cqw] tracking-widest text-navy-500">JAMINAN {pad(k + 1)}</span>
      </div>
      <h3 className="font-heading font-extrabold text-[7.6cqw] leading-[1.02] tracking-tight mt-[6cqw]">{item.title}</h3>
      <p className="text-[3.6cqw] text-navy-600 leading-relaxed mt-[3cqw]">{item.text}</p>
      <Visual kind={item.visual} />
      <div className="mt-auto pt-[4cqw] flex items-center justify-between font-mono text-[2.8cqw] text-navy-500">
        <span>PesanLokal · Buku Jaminan</span><span>{pad(k * 2 + 3)}</span>
      </div>
    </div>
  );
}

// halaman kiri (belakang lembar sebelumnya) — angka kunci butir ke-k
function BackPage({ item, k }) {
  return (
    <div className="tb-paper h-full flex flex-col pr-[12cqw] pl-[8cqw] py-[8cqw] text-navy-800">
      <Holes side="right" />
      <p className="font-mono text-[2.8cqw] tracking-widest text-navy-500">({item.tab})</p>
      <p className="font-heading font-extrabold text-[19cqw] leading-[0.85] tracking-tighter mt-auto">{item.stat}</p>
      <p className="font-heading font-bold text-[6cqw] leading-tight mt-[4cqw] text-navy-600">{item.quote}</p>
      <div className="mt-[8cqw] flex items-center justify-between font-mono text-[2.8cqw] text-navy-500">
        <span>{pad(k * 2 + 2)}</span><span>PesanLokal</span>
      </div>
    </div>
  );
}

function StillList() {
  return (
    <ol className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {ITEMS.map((it) => (
        <li key={it.tab} className="rounded-3xl bg-navy-900/70 ring-1 ring-white/10 p-6">
          <it.icon size={20} className="text-yellow-500" />
          <h3 className="font-heading font-extrabold text-lg mt-3">{it.title}</h3>
          <p className="text-sm text-blue-300 mt-1.5">{it.text}</p>
        </li>
      ))}
    </ol>
  );
}

export default function TrustSection() {
  const [still] = useState(prefersReducedMotion);
  const [num, setNum] = useState(1);
  const root = useRef(null);
  const stage = useRef(null);
  const frame = useRef(null);
  const back = useRef(null);
  const fill = useRef(null);
  const api = useRef({});

  useGSAP(() => {
    if (still) return undefined;
    const sheets = gsap.utils.toArray('[data-sheet]', frame.current);
    const desk = window.matchMedia('(min-width: 768px)');
    let cur = 0;
    let tgt = 0;
    let last = 1;
    let drag = null;

    const yAt = (x) => {
      const st = api.current.st;
      return st.start + (st.end - st.start) * (x / STEPS);
    };
    const go = (x, smooth = true) => {
      const y = yAt(Math.min(STEPS, Math.max(0, x))) + 1;
      if (!smooth || prefersReducedMotion()) window.scrollTo(0, y);
      else gsap.to(window, { scrollTo: y, duration: 0.9, ease: 'power3.inOut', overwrite: true });
    };
    api.current.go = go;

    const render = () => {
      const al = ez(cl(cur));
      const opn = ez(cl(cur - 1));
      const ex = cl((cur - (N + 1) - DWELL) / EX);
      const ec = ez(cl(ex / 0.6));
      const et = ez(cl((ex - 0.4) / 0.6));
      const f = frame.current;
      f.style.setProperty('--al', al.toFixed(3));
      f.style.setProperty('--rot', `${((1 - al) * -11 + et * 9).toFixed(2)}deg`);
      f.style.setProperty('--sc', ((desk.matches ? 0.86 : 0.92) + (desk.matches ? 0.14 : 0.08) * al * (1 - et * 0.5)).toFixed(3));
      // tertutup di awal: sampul di tengah; tertutup di akhir: buku kini di sisi kiri, digeser kembali ke tengah
      const sh = desk.matches ? -25 * (1 - opn) + (1 - al) * 2 + 25 * ec : -25 + 50 * ec;
      f.style.setProperty('--sh', `${sh.toFixed(2)}%`);
      sheets.forEach((s, i) => {
        const a = ez(cl(cur - 1 - i)) * 180;
        if (s._a === a) return;
        s._a = a;
        const moving = a > 0.01 && a < 179.99;
        const sn = Math.sin((a * Math.PI) / 180);
        s.style.setProperty('--a', a.toFixed(2));
        s.style.setProperty('--s', sn.toFixed(3));
        s.style.zIndex = moving ? 300 : a >= 90 ? 100 + i : 100 - i;
      });
      const b = 180 * ec;
      const bk = back.current;
      if (bk._b !== b) {
        bk._b = b;
        const sn = Math.sin((b * Math.PI) / 180);
        bk.style.setProperty('--a', b.toFixed(2));
        bk.style.setProperty('--s', sn.toFixed(3));
        bk.style.zIndex = b > 0.01 ? (b > 90 ? 620 : 600) : '';
      }
      fill.current.style.transform = `scaleX(${cl(cur / (N + 1)).toFixed(4)})`;
      const n = Math.min(ITEMS.length, Math.max(1, Math.round(cur) - 1));
      if (n !== last) { last = n; setNum(n); }
    };

    api.current.st = ScrollTrigger.create({
      trigger: root.current, start: 'top top', end: 'bottom bottom',
      onUpdate: (self) => { if (!drag?.on) tgt = self.progress * STEPS; },
    });
    tgt = api.current.st.progress * STEPS;
    cur = tgt;
    render();

    const tick = () => {
      if (Math.abs(tgt - cur) < 0.001) { if (cur !== tgt) { cur = tgt; render(); } return; }
      cur += (tgt - cur) * 0.18;
      render();
    };
    gsap.ticker.add(tick);

    // seret halaman: ke kiri membalik maju, ke kanan mundur, lalu menempel ke halaman terdekat
    const el = stage.current;
    const down = (e) => {
      if (e.button > 0 || e.target.closest('a,button')) return;
      const c0 = Math.round(tgt);
      if (c0 < 1) return;
      drag = { x: e.clientX, y: e.clientY, c0, on: false, id: e.pointerId, w: frame.current.offsetWidth / 2 };
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.on) {
        if (Math.abs(dx) < 6) return;
        if (Math.abs(e.clientY - drag.y) > Math.abs(dx)) { drag = null; return; }
        drag.on = true;
        el.setPointerCapture?.(drag.id);
        el.classList.add('is-drag');
      }
      const v = Math.min(N + 1, Math.max(1, Math.min(drag.c0 + 1, Math.max(drag.c0 - 1, drag.c0 - dx / drag.w))));
      tgt = v;
      window.scrollTo(0, yAt(v));
    };
    const up = () => {
      if (!drag) return;
      const was = drag.on;
      drag = null;
      el.classList.remove('is-drag');
      if (was) go(Math.round(tgt));
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);

    // animasi masuk di pembungkus, bukan di frame, agar transform berbasis variabel CSS tidak tertimpa
    gsap.from(frame.current.parentElement, { y: 80, autoAlpha: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: root.current, start: 'top 75%', once: true } });

    return () => {
      gsap.ticker.remove(tick);
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, { scope: root, dependencies: [still] });

  const skip = () => {
    const y = root.current.getBoundingClientRect().bottom + window.scrollY - window.innerHeight * 0.25;
    if (prefersReducedMotion()) window.scrollTo(0, y);
    else gsap.to(window, { scrollTo: y, duration: 1.2, ease: 'power3.inOut' });
  };

  const header = (
    <div className="max-w-2xl">
      <SectionTag n="03" label="Kenapa Bisa Dipercaya" light />
      <h2 className="font-heading font-extrabold text-3xl lg:text-5xl leading-[1.02] tracking-tight mt-4">
        Buku jaminan.<br /><span className="italic text-yellow-500">Silakan dibuka.</span>
      </h2>
      <p className="text-blue-300 text-sm mt-3">Tujuh janji yang menjaga setiap pin di peta tetap jujur. Scroll atau seret halamannya.</p>
    </div>
  );

  if (still) {
    return (
      <section id="terpercaya" className="relative bg-navy-800 text-blue-50">
        <div className="max-w-6xl mx-auto px-5 py-16">{header}<StillList /></div>
      </section>
    );
  }

  return (
    <section id="terpercaya" ref={root} className="relative bg-navy-800 text-blue-50" style={{ height: `calc(100svh + ${STEPS * 62}svh)` }}>
      <div className="sticky top-0 h-svh overflow-hidden">
        <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[60rem] h-[30rem] bg-[radial-gradient(closest-side,rgba(74,144,217,.18),transparent)]" aria-hidden="true" />
        <div className="relative z-20 max-w-6xl mx-auto px-5 pt-20 sm:pt-24 flex items-start justify-between gap-6 pointer-events-none">
          <div className="pointer-events-auto">{header}</div>
          <div className="hidden sm:flex items-center gap-4 pointer-events-auto shrink-0 pt-2">
            <span className="font-mono text-xs text-blue-200">{pad(num)}</span>
            <span className="w-24 h-px bg-white/20 relative overflow-hidden"><span ref={fill} className="absolute inset-0 bg-yellow-500 origin-left scale-x-0" /></span>
            <span className="font-mono text-xs text-blue-300">{pad(ITEMS.length)}</span>
            <button type="button" onClick={skip} aria-label="Lewati buku" className="w-11 h-11 rounded-full ring-1 ring-white/25 hover:ring-yellow-500 hover:text-yellow-500 flex items-center justify-center transition-colors"><FastForward size={16} /></button>
          </div>
        </div>

        <div ref={stage} className="tb-stage absolute inset-0 top-[15rem] sm:top-[18rem] flex items-center justify-center touch-pan-y" data-cursor="Seret">
          <div className="tb-tilt">
            <div ref={frame} className="tb-frame">
              {/* sampul belakang + halaman indeks: satu kesatuan yang berayun menutup buku di akhir */}
              <div ref={back} className="tb-back">
                <div className="tb-back-face tb-back-face--front">
                  <div className="tb-board" aria-hidden="true" />
                  <div className="tb-edge" aria-hidden="true" />
                  <div className="tb-base">
                    <div className="tb-paper h-full flex flex-col pl-[12cqw] pr-[7cqw] py-[8cqw] text-navy-800">
                      <Holes side="left" />
                      <p className="font-mono text-[2.8cqw] tracking-widest text-navy-500">(Indeks)</p>
                      <h3 className="font-heading font-extrabold text-[8cqw] leading-none mt-[3cqw]">Semua jaminan.</h3>
                      <ol className="mt-[5cqw] divide-y divide-navy-800/10 text-[3.6cqw]">
                        {ITEMS.map((it, k) => (
                          <li key={it.tab}>
                            <button type="button" onClick={() => api.current.go?.(2 + k)} className="w-full flex items-center gap-[3cqw] py-[2.2cqw] text-left hover:text-yellow-600 transition-colors">
                              <span className="font-mono text-navy-500">{pad(k + 1)}</span><span className="font-semibold">{it.title}</span>
                            </button>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                  <span className="tb-shade" />
                </div>
                <div className="tb-back-face tb-back-face--back" aria-hidden="true">
                  <div className="tb-cover tb-cover--back h-full flex flex-col justify-between p-[9cqw] pr-[13cqw]">
                    <p className="font-mono text-[3cqw] tracking-[0.3em] text-navy-800/70 text-right">SAMPAI JUMPA DI PETA</p>
                    <p className="font-heading font-extrabold text-[10cqw] leading-[0.9] tracking-tight text-navy-900">Terima kasih<br />sudah membaca<span className="text-white">.</span></p>
                    <div className="flex items-end justify-between">
                      <p className="font-heading font-extrabold text-[5cqw] text-navy-900">PesanLokal<span className="text-white">.</span></p>
                      <span className="tb-barcode" />
                    </div>
                  </div>
                  <span className="tb-shade" />
                </div>
              </div>

              {/* lembar 0 = sampul; lembar k+1 = halaman butir k (depan) + angka kunci butir k+1 (belakang) */}
              {Array.from({ length: N }, (_, s) => {
                const item = ITEMS[s - 1];
                const nextItem = ITEMS[s];
                return (
                  <div key={s} data-sheet className="tb-sheet">
                    <div className="tb-face tb-face--front">
                      {s === 0 ? (
                        <div className="tb-cover h-full flex flex-col justify-between p-[9cqw] pl-[13cqw]">
                          <Holes side="left" />
                          <p className="font-mono text-[3cqw] tracking-[0.3em] text-navy-800/70">BUKU JAMINAN · 2026</p>
                          <div className="tb-window self-center" aria-hidden="true"><BadgeCheck className="w-[12cqw] h-[12cqw] text-yellow-500" /></div>
                          <p className="font-heading font-extrabold text-[13cqw] leading-[0.85] tracking-tighter text-navy-900">PesanLokal<span className="text-white">.</span></p>
                        </div>
                      ) : <FrontPage item={item} k={s - 1} />}
                      <span className="tb-shade" />
                    </div>
                    <div className="tb-face tb-face--back">
                      {nextItem ? <BackPage item={nextItem} k={s} /> : (
                        <div className="tb-paper h-full flex flex-col justify-end pr-[12cqw] pl-[8cqw] py-[8cqw] text-navy-800">
                          <Holes side="right" />
                          <p className="font-heading font-extrabold text-[11cqw] leading-[0.9] tracking-tight">Semua dicek.<br /><span className="text-yellow-600">Semua jujur.</span></p>
                        </div>
                      )}
                      <span className="tb-shade" />
                    </div>
                    {item && (
                      <button type="button" onClick={() => api.current.go?.(1 + s)} className="tb-tab" style={{ top: `${6 + (s - 1) * 12.6}%` }} aria-label={`Buka halaman ${item.tab}`}>
                        <span>{item.tab}</span>
                      </button>
                    )}
                  </div>
                );
              })}

              <div className="tb-rings" aria-hidden="true">
                {RINGS.map((y) => <span key={y} className="tb-ring" style={{ top: `${y * 100}%` }} />)}
              </div>
            </div>
          </div>
        </div>

        <ol className="sr-only">
          {ITEMS.map((it) => <li key={it.tab}>{it.title}. {it.text}</li>)}
        </ol>
      </div>
    </section>
  );
}
