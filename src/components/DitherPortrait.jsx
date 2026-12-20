import { useEffect, useRef } from 'react';

// Classic 4×4 ordered Bayer dithering threshold matrix (0..15 / 16)
const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

/**
 * Renders the profile image through a real ordered Bayer dithering + pixelation + analog noise pipeline.
 * Hovering smoothly resolves the pixel block size from retro 5px pixel art to finer 2px noisy halftone.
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
    img.crossOrigin = 'anonymous';
    img.src = src;

    let loaded = false;
    let inView = false;
    let hovering = false;
    let targetCell = 5;
    let curCell = 5;
    let raf = 0;
    let frameCount = 0;

    const io = new IntersectionObserver(
      ([entry]) => { inView = entry.isIntersecting; },
      { rootMargin: '120px 0px', threshold: 0.01 }
    );
    io.observe(wrap);

    const onEnter = () => { hovering = true; targetCell = 2; };
    const onLeave = () => { hovering = false; targetCell = 5; };
    wrap.addEventListener('pointerenter', onEnter);
    wrap.addEventListener('pointerleave', onLeave);

    // Pre-size quantized obsidian -> cobalt -> cyan -> ice palette
    const ramp = (level) => {
      if (level <= 0.16) return [7, 7, 11];       // deep obsidian
      if (level <= 0.42) return [28, 66, 178];    // cobalt
      if (level <= 0.72) return [36, 214, 255];   // electric cyan
      return [238, 248, 255];                     // crisp ice white
    };

    const drawFrame = () => {
      if (!loaded) return;
      const rect = wrap.getBoundingClientRect();
      const size = Math.max(120, Math.round(rect.width));
      const cell = Math.max(2, Math.round(curCell));
      const gw = Math.max(24, Math.floor(size / cell));
      const gh = gw;

      if (srcCanvas.width !== gw || srcCanvas.height !== gh) {
        srcCanvas.width = gw;
        srcCanvas.height = gh;
      }
      if (canvas.width !== gw || canvas.height !== gh) {
        canvas.width = gw;
        canvas.height = gh;
      }

      srcCtx.drawImage(img, 0, 0, gw, gh);
      const srcData = srcCtx.getImageData(0, 0, gw, gh).data;
      const out = ctx.createImageData(gw, gh);
      const d = out.data;

      // Subtle living analog noise shimmer every few frames
      const seed = (frameCount >> 2) * 17;

      for (let y = 0; y < gh; y += 1) {
        for (let x = 0; x < gw; x += 1) {
          const i = (y * gw + x) * 4;
          // Perceptual luminance with boosted contrast for crisp silhouette
          const lumRaw = (0.299 * srcData[i] + 0.587 * srcData[i + 1] + 0.114 * srcData[i + 2]) / 255;
          const contrasted = Math.min(1, Math.max(0, (lumRaw - 0.08) * 1.42));

          // Ordered 4x4 Bayer threshold + subtle live analog film grain
          const bayer = BAYER_4X4[(y & 3) * 4 + (x & 3)] / 16 - 0.5;
          const hash = (((x * 374761393 + y * 668265263 + seed) ^ 1274126177) & 255) / 255 - 0.5;
          const val = contrasted + bayer * 0.34 + hash * (hovering ? 0.08 : 0.13);

          const [r, g, b] = ramp(val);
          d[i] = r;
          d[i + 1] = g;
          d[i + 2] = b;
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
        if (Math.abs(diff) > 0.05) curCell += diff * 0.16;
        // Animate subtle grain at ~15 fps (calm analog feel, ultra-low CPU)
        if (frameCount % 4 === 0 || Math.abs(diff) > 0.05) {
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
    };
  }, [src]);

  return (
    <div ref={wrapRef} className="dither-frame" role="img" aria-label={alt}>
      <canvas ref={canvasRef} className="dither-canvas" />
      <span className="dither-badge mono">BAYER · 4×4</span>
    </div>
  );
}
