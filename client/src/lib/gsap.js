// Satu titik registrasi GSAP agar plugin tidak didaftarkan berulang di setiap komponen.
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin, DrawSVGPlugin, ScrollToPlugin, useGSAP);

export { gsap, ScrollTrigger, SplitText, useGSAP };

export const EASE_OUT = 'expo.out';
export const EASE_IN_OUT = 'power3.inOut';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const finePointer = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// teks dipecah per baris dengan masker lalu naik; aria-label menjaga pembaca layar membaca kalimat utuh
export function splitLines(el, { type = 'lines', delay = 0, stagger = 0.08, duration = 1.1, scroll = false } = {}) {
  if (!el || prefersReducedMotion()) return null;
  const split = SplitText.create(el, { type, mask: 'lines', autoSplit: true, aria: 'auto',
    onSplit: (self) => gsap.from(type === 'lines' ? self.lines : self.words, {
      yPercent: 110, duration, stagger, delay, ease: EASE_OUT,
      ...(scroll ? { scrollTrigger: { trigger: el, start: 'top 85%', once: true } } : {}),
    }),
  });
  return split;
}

// tombol "magnetis": mengikuti kursor sedikit, kembali dengan elastis saat kursor pergi
export function useMagnetic(strength = 0.35) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || !finePointer()) return undefined;
    const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
    const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
    const move = (e) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - (r.left + r.width / 2)) * strength);
      y((e.clientY - (r.top + r.height / 2)) * strength);
    };
    const leave = () => gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' });
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      // hanya x/y milik efek ini; tween lain (mis. animasi masuk) jangan ikut dihentikan
      gsap.killTweensOf(el, 'x,y');
    };
  }, [strength]);
  return ref;
}

// kartu sedikit miring mengikuti kursor (perspektif), hanya untuk pointer presisi
export function useTilt(max = 5) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || !finePointer()) return undefined;
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3.out' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3.out' });
    // perspektif dipasang saat kursor masuk karena animasi masuk bisa menghapus properti transform
    const enter = () => gsap.set(el, { transformPerspective: 900 });
    const move = (e) => {
      const r = el.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * max * 2);
      rx(-((e.clientY - r.top) / r.height - 0.5) * max * 2);
    };
    const leave = () => { rx(0); ry(0); };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      gsap.killTweensOf(el, 'rotationX,rotationY');
    };
  }, [max]);
  return ref;
}

const nf = new Intl.NumberFormat('id-ID');

// angka berhitung naik dari nilai sebelumnya ke nilai baru
export function useCountTo(value, { duration = 1.1, format = (n) => nf.format(Math.round(n)) } = {}) {
  const ref = useRef(null);
  const from = useRef(0);
  useGSAP(() => {
    const el = ref.current;
    const target = Number(value) || 0;
    if (!el) return;
    if (prefersReducedMotion()) { el.textContent = format(target); from.current = target; return; }
    const o = { n: from.current };
    gsap.to(o, { n: target, duration, ease: 'power3.out', onUpdate: () => { el.textContent = format(o.n); }, onComplete: () => { from.current = target; } });
  }, { dependencies: [value] });
  return ref;
}

// anak-anak [data-rise] di dalam root muncul berurutan; dipanggil ulang saat deps berubah
export function useStaggerIn(rootRef, deps = [], selector = '[data-rise]') {
  useGSAP(() => {
    if (prefersReducedMotion()) return;
    const items = gsap.utils.toArray(selector, rootRef.current);
    if (items.length) gsap.from(items, { y: 18, autoAlpha: 0, duration: 0.6, stagger: 0.05, ease: EASE_OUT, clearProps: 'transform,opacity,visibility' });
  }, { scope: rootRef, dependencies: deps });
}

// elemen [data-split] dan [data-parallax] di dalam root dianimasikan saat masuk layar
export function useScrollChoreography(rootRef, deps = []) {
  useGSAP(() => {
    if (prefersReducedMotion()) return;
    gsap.utils.toArray('[data-split]', rootRef.current).forEach((el) => splitLines(el, { scroll: true }));
    gsap.utils.toArray('[data-parallax]', rootRef.current).forEach((el) => {
      const speed = Number(el.dataset.parallax) || 0.2;
      gsap.fromTo(el, { yPercent: -speed * 50 }, {
        yPercent: speed * 50, ease: 'none',
        scrollTrigger: { trigger: el.closest('section') ?? el, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    });
    gsap.utils.toArray('[data-stagger]', rootRef.current).forEach((group) => {
      gsap.from(group.children, {
        y: 36, autoAlpha: 0, duration: 0.9, stagger: 0.07, ease: EASE_OUT,
        scrollTrigger: { trigger: group, start: 'top 88%', once: true },
      });
    });
  }, { scope: rootRef, dependencies: deps });
}
