import { useEffect, useRef } from 'react';

// Classic 4×4 ordered Bayer dithering matrix (0..15)
const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

/**
 * Color-preserving ordered 4×4 Bayer dithering + stylized pixelation + subtle analog noise
 * tailored to the dark obsidian / iris / cyan / amber palette of the portfolio.
 * Hover (desktop) or tap (mobile) toggles between chunky stylized pixel-dither and crisper detail.
 */
export function DitherPortrait({ src, alt }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    const srcCanvas = document.createElement('canvas');
    const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });

    const img = new Image();
    img.src = src;

    let loaded = false;
    let inView = false;
    let sharp = false;
    let targetCell = 5;
    let curCell = 5;
    let raf = 0;
    let frameCount = 0;

    const io = new IntersectionObserver(
      ([entry]) => { inView = entry.isIntersecting; },
      { rootMargin: '120px 0px', threshold: 0.01 }
    );
    io.observe(wrap);

    const setSharp = (val) => {
      sharp = val;
      targetCell = val ? 2.5 : 5;
    };
    const onEnter = () => setSharp(true);
    const onLeave = () => setSharp(false);
    const onClick = () => setSharp(!sharp);

    wrap.addEventListener('pointerenter', onEnter);
    wrap.addEventListener('pointerleave', onLeave);
    wrap.addEventListener('click', onClick);

    const drawFrame = () => {
      if (!loaded) return;
      const rect = wrap.getBoundingClientRect();
      const size = Math.max(120, Math.round(rect.width));
      const cell = Math.max(2, Math.round(curCell));
      const gw = Math.max(28, Math.floor(size / cell));
      const gh = gw;

      if (srcCanvas.width !== gw || srcCanvas.height !== gh) {
        srcCanvas.width = gw;
        srcCanvas.height = gh;
      }
      if (canvas.width !== gw || canvas.height !== gh) {
        canvas.width = gw;
        canvas.height = gh;
      }

      srcCtx.imageSmoothingEnabled = false;
      srcCtx.drawImage(img, 0, 0, gw, gh);
      const srcData = srcCtx.getImageData(0, 0, gw, gh).data;
      const out = ctx.createImageData(gw, gh);
      const d = out.data;

      const seed = (frameCount >> 2) * 31;
      const levels = sharp ? 6 : 4; // quantized retro posterization preserving iris/cyan/amber hues
      const step = 255 / (levels - 1);
      const spread = sharp ? 36 : 56;
      const noiseAmt = sharp ? 14 : 24;

      for (let y = 0; y < gh; y += 1) {
        // Subtle CRT scanline dimming on every alternate pixel row
        const scan = (y & 1) === 0 ? 1.0 : sharp ? 0.94 : 0.88;
        for (let x = 0; x < gw; x += 1) {
          const i = (y * gw + x) * 4;
          const bayer = BAYER_4X4[(y & 3) * 4 + (x & 3)] / 16 - 0.5;
          const hash = (((x * 374761393 + y * 668265263 + seed) ^ 1274126177) & 255) / 255 - 0.5;
          const dither = bayer * spread + hash * noiseAmt;

          let r = Math.round((srcData[i] + dither) / step) * step * scan;
          let g = Math.round((srcData[i + 1] + dither) / step) * step * scan;
          let b = Math.round((srcData[i + 2] + dither) / step) * step * scan;

          // Keep dark background pure obsidian matching #070709
          if (r < 22 && g < 22 && b < 32) {
            r = 7;
            g = 7;
            b = 11;
          }

          d[i] = Math.max(0, Math.min(255, r));
          d[i + 1] = Math.max(0, Math.min(255, g));
          d[i + 2] = Math.max(0, Math.min(255, b));
          d[i + 3] = 255;
        }
      }
      ctx.putImageData(out, 0, 0);
    };

    img.onload = () => {
      loaded = true;
      drawFrame();
    };

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = () => {
      frameCount += 1;
      if (loaded && inView && !reduced) {
        const diff = targetCell - curCell;
        if (Math.abs(diff) > 0.05) curCell += diff * 0.18;
        // Subtle living analog noise shimmer (~12 fps, ultra-low CPU)
        if (frameCount % 5 === 0 || Math.abs(diff) > 0.05) {
          drawFrame();
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      wrap.removeEventListener('pointerenter', onEnter);
      wrap.removeEventListener('pointerleave', onLeave);
      wrap.removeEventListener('click', onClick);
    };
  }, [src]);

  return (
    <div
      ref={wrapRef}
      className="dither-frame"
      role="img"
      aria-label={alt}
      title="Hover or tap to shift pixel dither"
    >
      <canvas ref={canvasRef} className="dither-canvas" />
      <span className="dither-badge mono">PIXEL · DITHER</span>
    </div>
  );
}
