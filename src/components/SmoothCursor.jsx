import { useEffect, useRef } from 'react';

/**
 * Minimal Awwwards-style inertial ring cursor.
 * Automatically disabled on touch devices and prefers-reduced-motion.
 */
export function SmoothCursor() {
  const ref = useRef(null);

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduced) return;

    const el = ref.current;
    if (!el) return;

    let tx = -100;
    let ty = -100;
    let x = -100;
    let y = -100;
    let raf = 0;

    const tick = () => {
      x += (tx - x) * 0.16;
      y += (ty - y) * 0.16;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      raf = requestAnimationFrame(tick);
    };

    const onMove = (e) => {
      tx = e.clientX;
      ty = e.clientY;
      el.classList.add('visible');

      const target = e.target;
      const interactive = target?.closest?.('a, button, [role="button"]');
      el.classList.toggle('hovering', Boolean(interactive));

      const overDark = Boolean(target?.closest?.('.instrument-section, .study-plate.void'));
      el.classList.toggle('on-dark', overDark);
    };

    const onLeave = () => el.classList.remove('visible');

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <div ref={ref} className="cursor-ring" aria-hidden="true" />;
}
