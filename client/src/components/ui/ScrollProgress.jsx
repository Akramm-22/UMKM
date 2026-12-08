import { useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../../lib/gsap.js';

// rel kemajuan baca: bilah tipis di atas (semua layar) + rel bertanda bab di kanan (layar lebar)
export default function ScrollProgress() {
  const root = useRef(null);
  const rail = useRef(null);
  const [chapters, setChapters] = useState([]);
  const [active, setActive] = useState(0);

  useGSAP(() => {
    // bab ada di luar komponen ini, jadi dicari di seluruh dokumen (bukan di scope useGSAP)
    const els = [...document.querySelectorAll('[data-chapter]')];
    setChapters(els.map((el) => el.dataset.chapter));
    gsap.set('[data-progress="x"]', { scaleX: 0 });
    gsap.set('[data-progress="y"]', { scaleY: 0 });
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (self) => {
        gsap.to('[data-progress="x"]', { scaleX: self.progress, duration: 0.2, ease: 'none', overwrite: true });
        gsap.to('[data-progress="y"]', { scaleY: self.progress, duration: 0.2, ease: 'none', overwrite: true });
      },
    });
    els.forEach((el, i) => ScrollTrigger.create({
      trigger: el, start: 'top 55%', end: 'bottom 55%',
      onToggle: (self) => self.isActive && setActive(i),
    }));
    // section dengan navigasi kanan sendiri: rel bab disembunyikan agar tidak bertumpuk
    const covering = new Set();
    document.querySelectorAll('[data-hide-rail]').forEach((el) => ScrollTrigger.create({
      trigger: el, start: 'top 80%', end: 'bottom 20%',
      onToggle: (self) => {
        if (self.isActive) covering.add(el); else covering.delete(el);
        gsap.to(rail.current, { autoAlpha: covering.size ? 0 : 1, x: covering.size ? 16 : 0, duration: 0.35, ease: 'power2.out', overwrite: true });
      },
    }));
  }, { scope: root });

  const go = (i) => {
    const el = document.querySelectorAll('[data-chapter]')[i];
    if (!el) return;
    if (prefersReducedMotion()) el.scrollIntoView();
    else gsap.to(window, { duration: 1, ease: 'power3.inOut', scrollTo: { y: el, offsetY: 72 } });
  };

  return (
    <div ref={root}>
      <div className="fixed top-0 inset-x-0 h-[3px] z-[60] pointer-events-none" aria-hidden="true">
        <div data-progress="x" className="h-full bg-yellow-500 origin-left" />
      </div>
      <nav ref={rail} aria-label="Bagian halaman" className="hidden xl:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col items-end gap-3">
        <div className="absolute left-[5px] top-1 bottom-1 w-px bg-navy-500/20" aria-hidden="true">
          <div data-progress="y" className="w-full h-full bg-yellow-500 origin-top" />
        </div>
        {chapters.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => go(i)}
            aria-current={active === i ? 'true' : undefined}
            className="group relative flex items-center justify-center w-[11px] h-[11px]"
          >
            <span className={`pointer-events-none absolute right-6 whitespace-nowrap font-mono text-[10px] font-bold tracking-widest uppercase px-2 py-1 rounded-md shadow transition-all duration-300 opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 ${active === i
              ? 'bg-navy-800 text-yellow-400'
              : 'bg-white text-navy-700'}`}>
              {String(i + 1).padStart(2, '0')} {label}
            </span>
            <span className={`relative w-[11px] h-[11px] rounded-full border-2 transition-all duration-300 ${active === i ? 'bg-yellow-500 border-navy-800 scale-125' : 'bg-white border-navy-500/40 group-hover:border-navy-800'}`} />
          </button>
        ))}
      </nav>
    </div>
  );
}
