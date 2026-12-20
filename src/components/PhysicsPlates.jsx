import { useEffect, useRef, useState } from 'react';

// Shared physical constants for 01 PINN Cold-Chain (2D Heat Diffusion + Arrhenius Kinetics)
const THERMAL_A = 0.25;          // m (box half-width: 50 cm total)
const THERMAL_B = 0.18;          // m (box half-height: 36 cm total)
const THERMAL_ALPHA_H = 7.2e-4;  // m²/h (≈ 2.0e-7 m²/s effective insulated payload diffusivity)
const THERMAL_T0_C = 2.0;        // °C (275.15 K initial uniform core temperature)
const THERMAL_TAMB_C = 30.0;     // °C (303.15 K ambient boundary temperature)
const THERMAL_MAX_H = 48.0;      // h (simulated unpowered transit excursion window)
const THERMAL_SWEEP_S = 20.0;    // s (wall-clock duration per monotonic 0→48 h cycle)
const GAS_R = 8.31446;           // J/(mol·K)
const ARRHENIUS_EA = 80000.0;    // J/mol (typical vaccine thermal inactivation barrier)
const ARRHENIUS_K0_H = 6.5e11;   // h⁻¹ (pre-exponential factor; ~98% @ 2 °C over 48 h)

// Stationary physical ESP32 waterproof probe coordinates inside [-a, a] × [-b, b]
const PROBE_WALL = { x: -0.82 * THERMAL_A, y: 0.0 };
const PROBE_MID = { x: 0.45 * THERMAL_A, y: -0.4 * THERMAL_B };
const PROBE_CORE = { x: 0.0, y: 0.0 };

function theta1D(pos, halfLen, tHours) {
  let sum = 0.0;
  for (let n = 0; n < 10; n++) {
    const m = 2 * n + 1;
    const kn = (m * Math.PI) / (2.0 * halfLen);
    const sign = n % 2 === 0 ? 1.0 : -1.0;
    sum += (sign / m) * Math.cos(kn * pos) * Math.exp(-THERMAL_ALPHA_H * kn * kn * tHours);
  }
  return Math.min(1.0, Math.max(0.0, (4.0 / Math.PI) * sum));
}

function thermalAt(x, y, tHours) {
  const th = theta1D(x, THERMAL_A, tHours) * theta1D(y, THERMAL_B, tHours);
  return THERMAL_TAMB_C - (THERMAL_TAMB_C - THERMAL_T0_C) * th;
}

// Precompute integrated Arrhenius dose ∫₀ᵗ k₀ exp(−Eₐ / (R · T_core(τ))) dτ at 0.1 h resolution
const THERMAL_STEPS = 480;
const THERMAL_DT_H = THERMAL_MAX_H / THERMAL_STEPS;
const ARRHENIUS_DOSE = new Float64Array(THERMAL_STEPS + 1);
(() => {
  let dose = 0.0;
  let prevRate = ARRHENIUS_K0_H * Math.exp(-ARRHENIUS_EA / (GAS_R * (thermalAt(0, 0, 0) + 273.15)));
  ARRHENIUS_DOSE[0] = 0.0;
  for (let i = 1; i <= THERMAL_STEPS; i++) {
    const t = i * THERMAL_DT_H;
    const tk = thermalAt(0, 0, t) + 273.15;
    const rate = ARRHENIUS_K0_H * Math.exp(-ARRHENIUS_EA / (GAS_R * tk));
    dose += 0.5 * (prevRate + rate) * THERMAL_DT_H;
    ARRHENIUS_DOSE[i] = dose;
    prevRate = rate;
  }
})();

function potencyFraction(tHours) {
  const clamped = Math.min(THERMAL_MAX_H, Math.max(0.0, tHours));
  const f = clamped / THERMAL_DT_H;
  const i0 = Math.min(THERMAL_STEPS, Math.floor(f));
  const i1 = Math.min(THERMAL_STEPS, i0 + 1);
  const w = f - i0;
  const dose = ARRHENIUS_DOSE[i0] * (1.0 - w) + ARRHENIUS_DOSE[i1] * w;
  return Math.exp(-dose);
}

// Shared compact HUD style (kept non-interactive & crisp over dark canvases)
const HUD_BASE = {
  position: 'absolute',
  pointerEvents: 'none',
  maxWidth: 'calc(100% - 20px)',
  fontFamily: '"JetBrains Mono", monospace',
  fontSize: '10px',
  lineHeight: 1.35,
  letterSpacing: '0.02em',
  fontVariantNumeric: 'tabular-nums',
  color: 'rgba(244, 243, 239, 0.9)',
  background: 'rgba(6, 8, 14, 0.88)',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  borderRadius: '6px',
  padding: '4px 8px',
};

const WRAP_STYLE = {
  position: 'relative',
  width: '100%',
  height: '100%',
};

// Scientific temperature colormap mapped cleanly across [2 °C, 30 °C]
function thermalRgb(normT) {
  let r, g, b;
  if (normT < 0.214) {
    const t = normT / 0.214;
    r = 0.05 + (0.07 - 0.05) * t;
    g = 0.15 + (0.56 - 0.15) * t;
    b = 0.52 + (0.92 - 0.52) * t;
  } else if (normT < 0.500) {
    const t = (normT - 0.214) / 0.286;
    r = 0.07 + (0.16 - 0.07) * t;
    g = 0.56 + (0.84 - 0.56) * t;
    b = 0.92 + (0.68 - 0.92) * t;
  } else if (normT < 0.750) {
    const t = (normT - 0.500) / 0.250;
    r = 0.16 + (0.98 - 0.16) * t;
    g = 0.84 + (0.60 - 0.84) * t;
    b = 0.68 + (0.16 - 0.68) * t;
  } else {
    const t = Math.min(1, Math.max(0, (normT - 0.750) / 0.250));
    r = 0.98 + (0.92 - 0.98) * t;
    g = 0.60 + (0.22 - 0.60) * t;
    b = 0.16 + (0.20 - 0.16) * t;
  }
  return [r, g, b];
}

// 01: Flagship PINN Cold-Chain — Pure 2D Canvas (zero WebGL context risk!)
// Exact separable 2D Fourier cosine series for ∂T/∂t = α∇²T, T₀ = 2 °C → T_amb = 30 °C
function ThermalPlate() {
  const canvasRef = useRef(null);
  const hudTopRef = useRef(null);
  const hudBotRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const off = document.createElement('canvas');
    const offCtx = off.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let elapsed = (10.0 / THERMAL_MAX_H) * THERMAL_SWEEP_S;
    let pulseT = 0;
    let last = performance.now();
    let raf = 0;
    let lastHudUpdate = 0;
    let offImg = null;
    let thXArr = new Float32Array(0);
    let thYArr = new Float32Array(0);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.0 : 1.5);
      const r = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const updateHud = (tH) => {
      const tWall = thermalAt(PROBE_WALL.x, PROBE_WALL.y, tH);
      const tMid = thermalAt(PROBE_MID.x, PROBE_MID.y, tH);
      const tCore = thermalAt(PROBE_CORE.x, PROBE_CORE.y, tH);
      const pot = potencyFraction(tH) * 100.0;
      const compact = canvas.getBoundingClientRect().width < 460;
      if (hudTopRef.current) {
        hudTopRef.current.textContent = compact
          ? `2D Heat PDE · 2→30 °C · t=${tH.toFixed(1)} h`
          : `2D Fourier PDE · T₀=2 °C → T_amb=30 °C · t = ${tH.toFixed(1)} h`;
      }
      if (hudBotRef.current) {
        hudBotRef.current.textContent = compact
          ? `P1 ${tWall.toFixed(1)}° · P2 ${tMid.toFixed(1)}° · P3 ${tCore.toFixed(1)}° · ${pot.toFixed(1)}%`
          : `P1 wall ${tWall.toFixed(1)}°C · P2 mid ${tMid.toFixed(1)}°C · P3 core ${tCore.toFixed(1)}°C · P/P₀ ${pot.toFixed(1)}%`;
      }
    };

    const drawField = (tH, nowPulse) => {
      const r = canvas.getBoundingClientRect();
      const w = Math.max(10, r.width);
      const h = Math.max(10, r.height);

      // Background + calibration grid
      ctx.fillStyle = '#05060b';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(153, 217, 255, 0.045)';
      ctx.lineWidth = 1;
      const gxStep = w / 22;
      const gyStep = h / 10;
      ctx.beginPath();
      for (let i = 1; i < 22; i++) {
        ctx.moveTo(i * gxStep, 0);
        ctx.lineTo(i * gxStep, h);
      }
      for (let j = 1; j < 10; j++) {
        ctx.moveTo(0, j * gyStep);
        ctx.lineTo(w, j * gyStep);
      }
      ctx.stroke();

      // Physical box dimensions preserving a:b = 0.25:0.18 with breathing room for single-line HUD
      const aspect = w / Math.max(h, 1);
      const scale = Math.min((aspect * 0.44) / THERMAL_A, 0.36 / THERMAL_B) * h;
      const boxW = 2 * THERMAL_A * scale;
      const boxH = 2 * THERMAL_B * scale;
      const bx = (w - boxW) * 0.5;
      const by = (h - boxH) * 0.5;

      // Soft warm ambient halo around insulated box
      const halo = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(boxW, boxH) * 0.3, w * 0.5, h * 0.5, Math.max(boxW, boxH) * 0.78);
      halo.addColorStop(0, 'rgba(160, 44, 48, 0.30)');
      halo.addColorStop(1, 'rgba(5, 6, 11, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Separable exact 2D Fourier series on crisp offscreen bitmap (160×115 -> instant!)
      const iw = 160;
      const ih = 115;
      if (off.width !== iw || off.height !== ih || !offImg) {
        off.width = iw;
        off.height = ih;
        offImg = offCtx.createImageData(iw, ih);
        thXArr = new Float32Array(iw);
        thYArr = new Float32Array(ih);
      }
      for (let i = 0; i < iw; i++) {
        const px = ((i + 0.5) / iw - 0.5) * 2 * THERMAL_A;
        thXArr[i] = theta1D(px, THERMAL_A, tH);
      }
      for (let j = 0; j < ih; j++) {
        const py = (0.5 - (j + 0.5) / ih) * 2 * THERMAL_B;
        thYArr[j] = theta1D(py, THERMAL_B, tH);
      }

      const data = offImg.data;
      const span = THERMAL_TAMB_C - THERMAL_T0_C;
      for (let j = 0; j < ih; j++) {
        const ty = thYArr[j];
        const row = j * iw * 4;
        for (let i = 0; i < iw; i++) {
          const tempC = THERMAL_TAMB_C - span * thXArr[i] * ty;
          const normT = Math.min(1, Math.max(0, (tempC - THERMAL_T0_C) / span));
          const [cr, cg, cb] = thermalRgb(normT);
          const isoRaw = ((tempC - THERMAL_T0_C) / 4.0) % 1;
          const isoFrac = Math.abs((isoRaw < 0 ? isoRaw + 1 : isoRaw) - 0.5);
          const contour = Math.exp(-isoFrac * 34.0) * 0.58;
          const safeBand = Math.exp(-Math.abs(tempC - 8.0) * 5.2);

          const idx = row + i * 4;
          data[idx] = Math.min(255, Math.round((cr * 0.78 + 0.95 * contour * 0.36 + 0.35 * safeBand * 0.35) * 255));
          data[idx + 1] = Math.min(255, Math.round((cg * 0.78 + 0.95 * contour * 0.36 + 0.96 * safeBand * 0.35) * 255));
          data[idx + 2] = Math.min(255, Math.round((cb * 0.78 + 0.95 * contour * 0.36 + 1.0 * safeBand * 0.35) * 255));
          data[idx + 3] = 255;
        }
      }
      offCtx.putImageData(offImg, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, bx, by, boxW, boxH);

      // Crisp luminous box wall outline
      ctx.strokeStyle = 'rgba(153, 224, 255, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.shadowColor = 'rgba(120, 210, 255, 0.55)';
      ctx.shadowBlur = 10;
      ctx.strokeRect(bx, by, boxW, boxH);
      ctx.shadowBlur = 0;

      // 3 strictly stationary ESP32 waterproof probe sensors: P1 wall, P2 mid, P3 core
      const probes = [
        { p: PROBE_WALL, rgb: '255, 158, 66' },
        { p: PROBE_MID, rgb: '89, 242, 219' },
        { p: PROBE_CORE, rgb: '107, 219, 255' },
      ];
      probes.forEach(({ p, rgb }, idx) => {
        const sx = w * 0.5 + p.x * scale;
        const sy = h * 0.5 - p.y * scale;
        const phase = (nowPulse * 0.42 + idx * 0.33) % 1;
        const ringR = 5 + phase * 15;

        ctx.beginPath();
        ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb}, ${(1 - phase) * 0.78})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 12);
        glow.addColorStop(0, `rgba(${rgb}, 0.62)`);
        glow.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sx, sy, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff9ec';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.1, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const initialT = 1.0 + (elapsed / THERMAL_SWEEP_S) * (THERMAL_MAX_H - 1.0);
    updateHud(initialT);
    drawField(initialT, pulseT);

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.hidden) {
        if (!reduced) {
          elapsed = (elapsed + dt) % THERMAL_SWEEP_S;
          pulseT += dt;
        }
        const tH = 1.0 + (elapsed / THERMAL_SWEEP_S) * (THERMAL_MAX_H - 1.0);
        drawField(tH, pulseT);
        if (now - lastHudUpdate > 90) {
          updateHud(tH);
          lastHudUpdate = now;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div style={WRAP_STYLE}>
      <canvas ref={canvasRef} aria-hidden="true" />
      <div ref={hudTopRef} style={{ ...HUD_BASE, top: 10, left: 10 }} />
      <div ref={hudBotRef} style={{ ...HUD_BASE, bottom: 10, right: 10 }} />
    </div>
  );
}

// 02: Michelson Interferometer — Pure 2D Canvas (zero WebGL context risk!)
// Exact Haidinger fringes (He–Ne 632.8 nm): δ = (4πd/λ) cos θ, I = ½ I₀ (1 + cos δ)
function MichelsonPlate() {
  const canvasRef = useRef(null);
  const hudRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const off = document.createElement('canvas');
    const offCtx = off.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const D_START = 42.0;
    const D_END = 10.0;
    const SPEED = 0.85;
    const SPAN = D_START - D_END;
    const F_EFF = 0.85;

    let dOverL = 28.0;
    let last = performance.now();
    let raf = 0;
    let lastHud = 0;

    const iw = 200;
    const ih = 150;
    off.width = iw;
    off.height = ih;
    const img = offCtx.createImageData(iw, ih);
    const data = img.data;
    // Precompute radial cosTheta & aperture envelope once (super fast!)
    const cosGrid = new Float32Array(iw * ih);
    const envGrid = new Float32Array(iw * ih);
    const asp = iw / ih;
    for (let j = 0; j < ih; j++) {
      const y = (j + 0.5) / ih - 0.5;
      for (let i = 0; i < iw; i++) {
        const x = ((i + 0.5) / iw - 0.5) * asp;
        const r = Math.hypot(x, y);
        const tt = r / F_EFF;
        const idx = j * iw + i;
        cosGrid[idx] = 1 / Math.sqrt(1 + tt * tt);
        const t = Math.min(1, Math.max(0, (r - 0.45) / 0.5));
        const ss = t * t * (3 - 2 * t);
        envGrid[idx] = 0.20 + 1.05 * Math.exp(-r * r * 2.6) * (1 - ss);
      }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.0 : 1.5);
      const r = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const updateHud = (dL) => {
      if (!hudRef.current) return;
      const dUm = (dL * 0.6328).toFixed(1);
      hudRef.current.textContent = `He–Ne 632.8 nm · d = ${dL.toFixed(1)}λ (${dUm} µm) · ↓ collapsing`;
    };

    const draw = (dL) => {
      const k = 4.0 * Math.PI * dL;
      const len = iw * ih;
      for (let idx = 0; idx < len; idx++) {
        const intensity = 0.5 * (1 + Math.cos(k * cosGrid[idx]));
        const mixCore = intensity * intensity * intensity * 0.34;
        const env = envGrid[idx] * intensity;
        const p = idx * 4;
        data[p] = Math.min(255, Math.round((0.022 + 1.0 * env) * 255));
        data[p + 1] = Math.min(255, Math.round((0.012 + (0.14 + 0.48 * mixCore) * env) * 255));
        data[p + 2] = Math.min(255, Math.round((0.016 + (0.08 + 0.42 * mixCore) * env) * 255));
        data[p + 3] = 255;
      }
      offCtx.putImageData(img, 0, 0);
      const r = canvas.getBoundingClientRect();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, 0, Math.max(1, r.width), Math.max(1, r.height));
    };

    updateHud(dOverL);
    draw(dOverL);

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.hidden) {
        if (!reduced) {
          dOverL -= SPEED * dt;
          if (dOverL < D_END) dOverL += SPAN;
        }
        draw(dOverL);
        if (now - lastHud > 80) {
          updateHud(dOverL);
          lastHud = now;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div style={WRAP_STYLE}>
      <canvas ref={canvasRef} aria-hidden="true" />
      <div ref={hudRef} style={{ ...HUD_BASE, bottom: 10, left: 10 }} />
    </div>
  );
}

// 03: Exact 2D Coherent Two-Source Cylindrical Wave Superposition — Pure 2D Canvas (zero WebGL risk!)
// ψ = sin(k r₁ − ωt)/√(k r₁ + 1.5) + sin(k r₂ − ωt)/√(k r₂ + 1.5),  I = |ψ|²
function SuperpositionPlate() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const off = document.createElement('canvas');
    const offCtx = off.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const LAMBDA = 0.12;
    const D_SEP = 4.0 * LAMBDA;
    const K = (2 * Math.PI) / LAMBDA;
    const OMEGA = 3.4;

    const iw = 180;
    const ih = 135;
    off.width = iw;
    off.height = ih;
    const img = offCtx.createImageData(iw, ih);
    const data = img.data;
    const asp = iw / ih;
    const len = iw * ih;
    const kr1 = new Float32Array(len);
    const kr2 = new Float32Array(len);
    const a1 = new Float32Array(len);
    const a2 = new Float32Array(len);
    const env = new Float32Array(len);

    for (let j = 0; j < ih; j++) {
      const y = (j + 0.5) / ih - 0.5;
      for (let i = 0; i < iw; i++) {
        const x = ((i + 0.5) / iw - 0.5) * asp;
        const r1 = Math.hypot(x + 0.5 * D_SEP, y);
        const r2 = Math.hypot(x - 0.5 * D_SEP, y);
        const idx = j * iw + i;
        kr1[idx] = K * r1;
        kr2[idx] = K * r2;
        a1[idx] = 1 / Math.sqrt(K * r1 + 1.5);
        a2[idx] = 1 / Math.sqrt(K * r2 + 1.5);
        const rr = Math.hypot(x, y);
        const t = Math.min(1, Math.max(0, (rr - 0.15) / 1.2));
        env[idx] = 0.45 + 0.95 * (1 - t * t * (3 - 2 * t));
      }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.0 : 1.5);
      const r = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const draw = (t) => {
      const wt = OMEGA * t;
      for (let idx = 0; idx < len; idx++) {
        const psi = Math.sin(kr1[idx] - wt) * a1[idx] + Math.sin(kr2[idx] - wt) * a2[idx];
        const dispI = Math.min(1, psi * psi * 2.9);
        const e = env[idx] * dispI;
        const mix = Math.min(1, Math.max(0, (psi + 0.08) / 0.16));
        const s = mix * mix * (3 - 2 * mix);

        const posR = 0.08 + 0.16 * dispI;
        const posG = 0.36 + 0.58 * dispI;
        const posB = 0.98 + 0.02 * dispI;
        const negR = 0.46 + 0.54 * dispI;
        const negG = 0.18 + 0.40 * dispI;
        const negB = 0.96 - 0.72 * dispI;

        const p = idx * 4;
        data[p] = Math.min(255, Math.round((0.016 + (negR + (posR - negR) * s) * e) * 255));
        data[p + 1] = Math.min(255, Math.round((0.022 + (negG + (posG - negG) * s) * e) * 255));
        data[p + 2] = Math.min(255, Math.round((0.040 + (negB + (posB - negB) * s) * e) * 255));
        data[p + 3] = 255;
      }
      offCtx.putImageData(img, 0, 0);
      const r = canvas.getBoundingClientRect();
      const w = Math.max(1, r.width);
      const h = Math.max(1, r.height);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, 0, w, h);

      // Coherent point-source markers
      const sxOff = (0.5 * D_SEP) * h;
      [-sxOff, sxOff].forEach((dx) => {
        const cx = w * 0.5 + dx;
        const cy = h * 0.5;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 12);
        g.addColorStop(0, 'rgba(235, 250, 255, 0.95)');
        g.addColorStop(1, 'rgba(120, 220, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    let t = 1.4;
    let last = performance.now();
    let raf = 0;
    draw(t);

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.hidden) {
        if (!reduced) t += dt;
        draw(t);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div style={WRAP_STYLE}>
      <canvas ref={canvasRef} aria-hidden="true" />
      <div style={{ ...HUD_BASE, bottom: 10, left: 10 }}>
        d = 4.0λ · I = |ψ₁ + ψ₂|² · nodes: |r₁−r₂| = (m+½)λ
      </div>
    </div>
  );
}

// 04: Analytical Chemistry — Separated Flame Emission Spectrum (380–800 nm)
//     + Exact Ilkovič–Nernst Reversible Polarogram (0.00 → −1.20 V vs SCE, 298.15 K)
function PolarogramPlate() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 1;
    let h = 1;
    let scanPos = 0.45; // start near Pb²⁺ E½ = −0.54 V
    let last = performance.now();
    let raf = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    // True ascending wavelength order (380 → 800 nm) & accurate spectral colors
    const L_MIN = 380;
    const L_MAX = 800;
    const emissions = [
      { nm: 422.7, col: '126, 66, 255', label: 'Ca 422.7' },       // violet
      { nm: 589.3, col: '255, 200, 56', label: 'Na 589.3' },       // golden yellow
      { nm: 670.8, col: '255, 52, 48', label: 'Li 670.8' },        // crimson red
      { nm: 766.5, col: '175, 24, 34', label: 'K 766.5 NIR' },     // deep near-IR red
    ];

    // Exact Ilkovič–Nernst parameters at T = 298.15 K (RT/F = 0.025693 V)
    const RT_OVER_F = 0.025693;
    const E_MIN = 0.0;   // left edge (V vs SCE)
    const E_MAX = -1.2;  // right edge (V vs SCE — cathodic scan more negative left→right)
    const I_MAX = 10.0;  // µA full scale

    const species = [
      { name: 'Cu²⁺', eHalf: -0.18, id: 2.6, n: 2, col: '36, 214, 255' },
      { name: 'Pb²⁺', eHalf: -0.54, id: 3.6, n: 2, col: '155, 114, 255' },
      { name: 'Zn²⁺', eHalf: -1.00, id: 2.8, n: 2, col: '255, 166, 72' },
    ];

    // Cathodic reduction current: I(E) = I_d / (1 + exp[(nF/RT)(E − E½)])
    const waveCurrent = (sp, E) => {
      const arg = (sp.n / RT_OVER_F) * (E - sp.eHalf);
      if (arg > 60) return 0;
      if (arg < -60) return sp.id;
      return sp.id / (1 + Math.exp(arg));
    };

    const totalCurrent = (E) => species.reduce((acc, sp) => acc + waveCurrent(sp, E), 0);

    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!reduced) {
        scanPos = (scanPos + dt * 0.11) % 1.0;
      }

      ctx.fillStyle = '#06080d';
      ctx.fillRect(0, 0, w, h);

      const padL = Math.max(40, w * 0.10);
      const padR = Math.max(20, w * 0.06);
      const gw = w - padL - padR;

      // ---- TOP BAND: Flame Photometry Emission Strip (380–800 nm) ----
      const stripTop = h * 0.10;
      const stripH = Math.max(24, h * 0.15);

      ctx.fillStyle = 'rgba(244, 243, 239, 0.56)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('Flame Emission · λ (nm)', padL, stripTop - 6);

      // Subtle continuous visible-to-NIR backdrop
      const specBg = ctx.createLinearGradient(padL, 0, padL + gw, 0);
      specBg.addColorStop(0.0, 'rgba(92, 42, 180, 0.16)');
      specBg.addColorStop(0.24, 'rgba(30, 120, 220, 0.12)');
      specBg.addColorStop(0.42, 'rgba(40, 200, 120, 0.12)');
      specBg.addColorStop(0.55, 'rgba(240, 200, 40, 0.14)');
      specBg.addColorStop(0.75, 'rgba(220, 50, 40, 0.14)');
      specBg.addColorStop(1.0, 'rgba(110, 14, 24, 0.14)');
      ctx.fillStyle = specBg;
      ctx.fillRect(padL, stripTop, gw, stripH);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(padL, stripTop, gw, stripH);

      // Wavelength emission lines (exact ascending λ positions)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      emissions.forEach((em) => {
        const u = (em.nm - L_MIN) / (L_MAX - L_MIN);
        const x = padL + u * gw;
        const glow = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
        glow.addColorStop(0, `rgba(${em.col}, 0)`);
        glow.addColorStop(0.5, `rgba(${em.col}, 0.65)`);
        glow.addColorStop(1, `rgba(${em.col}, 0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(x - 16, stripTop, 32, stripH);

        ctx.fillStyle = `rgb(${em.col})`;
        ctx.fillRect(x - 1.25, stripTop, 2.5, stripH);
      });
      ctx.restore();

      // Wavelength labels below strip
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      emissions.forEach((em) => {
        const u = (em.nm - L_MIN) / (L_MAX - L_MIN);
        const x = padL + u * gw;
        ctx.fillStyle = `rgba(${em.col}, 0.92)`;
        ctx.fillText(em.label, x, stripTop + stripH + 11);
      });

      // ---- MAIN PANEL: Reversible Polarogram (I µA vs E V vs SCE) ----
      const plotTop = stripTop + stripH + Math.max(30, h * 0.13);
      const plotBot = h - Math.max(30, h * 0.13);
      const gh = Math.max(40, plotBot - plotTop);

      const xOfE = (E) => padL + ((E - E_MIN) / (E_MAX - E_MIN)) * gw;
      const yOfI = (I) => plotBot - (I / I_MAX) * gh;

      // Grid lines & axes
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let eTick = 0; eTick <= 4; eTick++) {
        const E = E_MIN + (eTick / 4) * (E_MAX - E_MIN);
        const x = xOfE(E);
        ctx.beginPath();
        ctx.moveTo(x, plotTop);
        ctx.lineTo(x, plotBot);
        ctx.stroke();

        ctx.fillStyle = 'rgba(244, 243, 239, 0.48)';
        ctx.textAlign = 'center';
        ctx.font = '9.5px "JetBrains Mono", monospace';
        ctx.fillText(E.toFixed(1), x, plotBot + 13);
      }

      for (let iTick = 0; iTick <= 5; iTick++) {
        const I = iTick * 2;
        const y = yOfI(I);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + gw, y);
        ctx.stroke();

        ctx.fillStyle = 'rgba(244, 243, 239, 0.48)';
        ctx.textAlign = 'right';
        ctx.fillText(`${I}`, padL - 6, y + 3);
      }

      // Axis border lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(padL, plotTop);
      ctx.lineTo(padL, plotBot);
      ctx.lineTo(padL + gw, plotBot);
      ctx.stroke();

      // Panel title & axis labels
      ctx.fillStyle = 'rgba(244, 243, 239, 0.62)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('Polarogram (n=2, 298 K)', padL, plotTop - 8);
      ctx.textAlign = 'center';
      ctx.fillText('E (V vs SCE)', padL + gw * 0.5, h - 5);

      ctx.save();
      ctx.translate(12, plotTop + gh * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = 'rgba(244, 243, 239, 0.52)';
      ctx.fillText('I (µA)', 0, 0);
      ctx.restore();

      // Individual species reduction wave guides (dashed, subtle)
      const SAMPLES = 240;
      let cumBase = 0;
      ctx.save();
      ctx.setLineDash([3, 3]);
      species.forEach((sp) => {
        ctx.beginPath();
        for (let s = 0; s <= SAMPLES; s++) {
          const E = E_MIN + (s / SAMPLES) * (E_MAX - E_MIN);
          const x = xOfE(E);
          const y = yOfI(cumBase + waveCurrent(sp, E));
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${sp.col}, 0.42)`;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // E½ midpoint marker on cumulative curve
        const mx = xOfE(sp.eHalf);
        const my = yOfI(totalCurrent(sp.eHalf));
        ctx.setLineDash([]);
        const dot = ctx.createRadialGradient(mx, my, 0, mx, my, 12);
        dot.addColorStop(0, `rgba(${sp.col}, 0.95)`);
        dot.addColorStop(0.45, `rgba(${sp.col}, 0.35)`);
        dot.addColorStop(1, `rgba(${sp.col}, 0)`);
        ctx.fillStyle = dot;
        ctx.beginPath();
        ctx.arc(mx, my, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(${sp.col}, 0.95)`;
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(sp.name, mx, my - 10);
        ctx.setLineDash([3, 3]);

        cumBase += sp.id;
      });
      ctx.restore();

      // Exact cumulative total polarographic current I_total(E) — ZERO jitter!
      ctx.beginPath();
      for (let s = 0; s <= SAMPLES; s++) {
        const E = E_MIN + (s / SAMPLES) * (E_MAX - E_MIN);
        const x = xOfE(E);
        const y = yOfI(totalCurrent(E));
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(244, 248, 255, 0.95)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Smooth cathodic potential scan indicator
      const eScan = E_MIN + scanPos * (E_MAX - E_MIN);
      const iScan = totalCurrent(eScan);
      const sx = xOfE(eScan);
      const sy = yOfI(iScan);

      ctx.strokeStyle = 'rgba(36, 214, 255, 0.42)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, plotTop);
      ctx.lineTo(sx, plotBot);
      ctx.stroke();

      ctx.fillStyle = '#24d6ff';
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();

      // Live readout at top-right of polarogram
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(36, 214, 255, 0.92)';
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillText(`E=${eScan.toFixed(2)} V · I=${iScan.toFixed(2)} µA`, padL + gw, plotTop - 8);

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" />;
}

// 05: Molecular Biology — UV-Transilluminator 1% Agarose DNA Gel Electrophoresis
// Uniform SYBR Green emission, exact semi-log mobility vs log10(bp), strictly monotonic − → + migration
function GelElectrophoresisPlate() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 1;
    let h = 1;
    // Run duration: 45 min electrophoresis, displayed over 14 s + 4 s hold at final resolved state
    const RUN_S = 14.0;
    const HOLD_S = 4.0;
    const CYCLE_S = RUN_S + HOLD_S;
    // Start mid-run so bands are immediately visibly separated and migrating strictly downward
    let elapsed = reduced ? RUN_S : RUN_S * 0.58;
    let shimmerT = 0;
    let last = performance.now();
    let raf = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    // Real 1 kb DNA ladder & fragment sizes in base pairs (bp)
    const BP_MAX = 10000;
    const BP_MIN = 250;
    const logMax = Math.log10(BP_MAX);
    const logMin = Math.log10(BP_MIN);
    const fracOfBp = (bp) => (logMax - Math.log10(bp)) / (logMax - logMin);

    const LADDER_BP = [
      { bp: 10000, mass: 0.72, lbl: '10k' },
      { bp: 6000, mass: 0.70, lbl: '6k' },
      { bp: 3000, mass: 1.00, lbl: '3k' }, // brighter reference band
      { bp: 2000, mass: 0.70, lbl: '2k' },
      { bp: 1000, mass: 1.00, lbl: '1k' }, // brighter reference band
      { bp: 500, mass: 0.68, lbl: '500' },
      { bp: 250, mass: 0.56, lbl: '250' },
    ];

    const lanes = [
      { label: 'L', bands: LADDER_BP },
      { label: 'S1', bands: [{ bp: 5000, mass: 0.78 }, { bp: 1600, mass: 0.92 }, { bp: 650, mass: 0.66 }] },
      { label: 'S2', bands: [{ bp: 3200, mass: 0.85 }, { bp: 1100, mass: 0.95 }, { bp: 400, mass: 0.62 }] },
      { label: 'S3', bands: [{ bp: 8000, mass: 0.72 }, { bp: 2600, mass: 0.90 }, { bp: 850, mass: 0.75 }] },
      { label: 'S4', bands: [{ bp: 4000, mass: 0.82 }, { bp: 1500, mass: 0.88 }, { bp: 500, mass: 0.74 }] },
      { label: 'Ctrl', bands: [{ bp: 2000, mass: 0.96 }] },
    ];

    // Uniform single-stain SYBR Green fluorescence emission
    const STAIN_RGB = '68, 240, 168';

    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!reduced) {
        elapsed = (elapsed + dt) % CYCLE_S;
        shimmerT += dt;
      }

      // Strictly monotonic migration progress p ∈ [0, 1] (NEVER reverses backward!)
      const progress = Math.min(1.0, elapsed / RUN_S);
      const runMin = Math.round(progress * 45);

      ctx.fillStyle = '#05070c';
      ctx.fillRect(0, 0, w, h);

      // UV transilluminator chamber illumination
      const chamber = ctx.createRadialGradient(w * 0.52, h * 0.52, 0, w * 0.52, h * 0.52, w * 0.6);
      chamber.addColorStop(0, 'rgba(22, 92, 86, 0.22)');
      chamber.addColorStop(1, 'rgba(5, 7, 12, 0)');
      ctx.fillStyle = chamber;
      ctx.fillRect(0, 0, w, h);

      const padL = Math.max(46, w * 0.14);
      const padR = Math.max(16, w * 0.06);
      const topY = h * 0.21;
      const gelH = h * 0.64;
      const yMin = topY + gelH * 0.08;
      const yMax = topY + gelH * 0.92;
      const laneW = (w - padL - padR) / lanes.length;

      // Subtle gel slab edge
      ctx.fillStyle = 'rgba(24, 48, 52, 0.16)';
      ctx.fillRect(padL - 4, topY - 4, w - padL - padR + 8, gelH + 8);
      ctx.strokeStyle = 'rgba(68, 240, 168, 0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(padL - 4, topY - 4, w - padL - padR + 8, gelH + 8);

      // Polarity header: − Cathode at wells (top)
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(244, 243, 239, 0.72)';
      ctx.textAlign = 'left';
      ctx.fillText('− Cathode (wells)', padL - 4, topY - 26);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(68, 240, 168, 0.85)';
      ctx.fillText(`t = ${runMin} min`, w - padR + 4, topY - 26);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      lanes.forEach((lane, i) => {
        const cx = padL + (i + 0.5) * laneW;
        const bw = laneW * 0.58;

        // Well slot at cathode top
        ctx.fillStyle = 'rgba(244, 243, 239, 0.16)';
        ctx.fillRect(cx - bw * 0.5, topY - 8, bw, 5);

        // Very faint trailing DNA smear from wells downward to migration front
        const frontY = topY + (yMax - topY) * progress;
        const smear = ctx.createLinearGradient(0, topY, 0, Math.max(topY + 4, frontY));
        smear.addColorStop(0, `rgba(${STAIN_RGB}, 0.06)`);
        smear.addColorStop(1, `rgba(${STAIN_RGB}, 0.0)`);
        ctx.fillStyle = smear;
        ctx.fillRect(cx - bw * 0.48, topY, bw * 0.96, Math.max(4, frontY - topY));

        lane.bands.forEach((band, bi) => {
          const targetY = yMin + fracOfBp(band.bp) * (yMax - yMin);
          // Monotonic migration from well (topY - 4) to semi-log targetY
          const y = topY - 2 + (targetY - (topY - 2)) * progress;
          const shimmer = 0.92 + 0.08 * Math.sin(shimmerT * 2.0 + i * 0.8 + bi * 1.1);
          const alpha = band.mass * shimmer;

          // Wide SYBR Green fluorescence halo
          const glow = ctx.createRadialGradient(cx, y, 1, cx, y, bw * 0.65);
          glow.addColorStop(0, `rgba(${STAIN_RGB}, ${(0.58 * alpha).toFixed(3)})`);
          glow.addColorStop(0.5, `rgba(${STAIN_RGB}, ${(0.18 * alpha).toFixed(3)})`);
          glow.addColorStop(1, `rgba(${STAIN_RGB}, 0)`);
          ctx.fillStyle = glow;
          ctx.fillRect(cx - bw * 0.82, y - 14, bw * 1.64, 28);

          // Crisp fluorescent DNA band core
          ctx.fillStyle = `rgba(232, 255, 246, ${(0.90 * alpha).toFixed(3)})`;
          ctx.beginPath();
          ctx.roundRect(cx - bw * 0.44, y - 2.1, bw * 0.88, 4.2, 2.0);
          ctx.fill();
        });
      });
      ctx.restore();

      // Ladder bp reference labels on the left of lane L (follows live band position)
      ctx.font = '8.5px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(244, 243, 239, 0.50)';
      ctx.textAlign = 'right';
      LADDER_BP.forEach((band) => {
        const targetY = yMin + fracOfBp(band.bp) * (yMax - yMin);
        const y = topY - 2 + (targetY - (topY - 2)) * progress;
        if (progress > 0.25) {
          ctx.fillText(band.lbl, padL - 10, y + 3);
        }
      });

      // Lane headers
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(244, 243, 239, 0.56)';
      ctx.textAlign = 'center';
      lanes.forEach((lane, i) => {
        ctx.fillText(lane.label, padL + (i + 0.5) * laneW, topY - 12);
      });

      // Polarity footer: + Anode at bottom
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(244, 243, 239, 0.72)';
      ctx.fillText('+ Anode  ↓  SYBR Green · 1% Agarose · 100 V', padL - 4, h - 10);

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" />;
}

// 06: Mathematics — Exact Odd-Harmonic Fourier Square-Wave Epicycles
// f(t) = Σ_{k=0}^{4} (4/(nπ)) sin(nt),  n = 2k+1 ∈ {1,3,5,7,9}
// Canvas +y up fixed via y -= r*sin(nt), normalized history safe under resize, Gibbs ~9% visible
function FourierPlate() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const DT = 0.032; // unified timestep for live and reduced-motion modes
    const HARMONICS = 5;
    const MAX_SAMPLES = 260;

    let w = 1;
    let h = 1;
    let t = 0.9; // start showing a sharp rising edge & Gibbs peak immediately
    let raf = 0;

    // Store normalized wave values f(τ) and corresponding phases τ (resize-safe!)
    const evalNorm = (tau) => {
      let s = 0;
      for (let i = 0; i < HARMONICS; i++) {
        const n = i * 2 + 1;
        s += (4 / (n * Math.PI)) * Math.sin(n * tau);
      }
      return s;
    };

    const history = [];
    const initOffset = reduced ? 0 : 1;
    for (let k = initOffset; k < MAX_SAMPLES + initOffset; k++) {
      const tau = t - k * DT;
      history.push({ val: evalNorm(tau), tau });
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const draw = () => {
      ctx.fillStyle = '#07080c';
      ctx.fillRect(0, 0, w, h);

      // Overlap-free geometry: max epicycle sum = 2.276 * baseR
      // 0.22 + 2.276 * 0.105 = 0.459 < 0.50 guaranteed at every aspect ratio!
      const x0 = w * 0.22;
      const cy = h * 0.50;
      const baseR = Math.min(w * 0.105, h * 0.24);
      const startX = w * 0.50;
      const waveW = w * 0.44;
      const stepX = waveW / MAX_SAMPLES;

      // Subtle centerline & ideal ±1 amplitude guide lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX, cy);
      ctx.lineTo(startX + waveW, cy);
      ctx.stroke();

      // Exact epicycle chain (counter-clockwise, +y up via y -= r*sin(nt))
      let x = x0;
      let y = cy;
      for (let i = 0; i < HARMONICS; i++) {
        const n = i * 2 + 1;
        const r = baseR * (4 / (n * Math.PI));
        const px = x;
        const py = y;
        x += r * Math.cos(n * t);
        y -= r * Math.sin(n * t);

        ctx.strokeStyle = `rgba(140, 99, 255, ${(0.22 + (1 - i / HARMONICS) * 0.30).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(244, 243, 239, 0.62)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
      }

      if (!reduced) {
        const normY = (cy - y) / baseR;
        history.unshift({ val: normY, tau: t });
        if (history.length > MAX_SAMPLES) history.pop();
      }

      // Ideal target square wave (±1) dashed reference so ~9% Gibbs overshoot stands out clearly
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255, 168, 76, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const wx = startX + i * stepX;
        const ideal = Math.sin(history[i].tau) >= 0 ? 1 : -1;
        const wy = cy - ideal * baseR;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      ctx.restore();

      // Horizontal dashed projection line connecting epicycle tip to current waveform head
      const headY = cy - history[0].val * baseR;
      ctx.strokeStyle = 'rgba(36, 214, 255, 0.40)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(startX, headY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Reconstructed glowing Fourier waveform
      ctx.strokeStyle = '#24d6ff';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const wx = startX + i * stepX;
        const wy = cy - history[i].val * baseR;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      // Epicycle tip glow
      const halo = ctx.createRadialGradient(x, y, 0, x, y, 14);
      halo.addColorStop(0, 'rgba(255, 168, 76, 0.96)');
      halo.addColorStop(1, 'rgba(255, 168, 76, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();

      // Footer equation & ideal/Gibbs legend
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(244, 243, 239, 0.50)';
      ctx.fillText('Σ (4/nπ)sin(nt) · n=1,3..9', 14, h - 12);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255, 168, 76, 0.72)';
      ctx.fillText('--- ideal ±1 (Gibbs ≈9% of jump)', startX + waveW, h - 12);

      if (!reduced) t += DT;
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" />;
}

// Lazy-mount each plate only when near viewport so we never exhaust WebGL contexts or stall off-screen GPUs.
export function LivePhysicsPlate({ visual }) {
  const hostRef = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: '160px 0px', threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={hostRef} style={{ width: '100%', height: '100%', background: '#0c0d12' }}>
      {inView && (
        <>
          {visual === 'thermal' && <ThermalPlate />}
          {visual === 'slit' && <SuperpositionPlate />}
          {visual === 'polarogram' && <PolarogramPlate />}
          {visual === 'gel' && <GelElectrophoresisPlate />}
          {visual === 'fourier' && <FourierPlate />}
          {visual !== 'thermal' &&
            visual !== 'slit' &&
            visual !== 'polarogram' &&
            visual !== 'gel' &&
            visual !== 'fourier' && <MichelsonPlate />}
        </>
      )}
    </div>
  );
}
