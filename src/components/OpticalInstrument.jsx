import { useEffect, useRef, useState } from 'react';
import { createShaderProgram } from '../utils/webgl';
import { GlassTabs } from './GlassTabs';
import { Tex } from './Tex';

const PI = Math.PI;
const K_WAVE = 40.0;
const LAMBDA_WAVE = (2.0 * PI) / K_WAVE;
const OMEGA_WAVE = 3.2;
const Q_HALF = PI * 2.15;
const P_HALF = 3.05;

const PHASE_OPTIONS = [
  { id: 0, label: '0', rad: 0 },
  { id: 1, label: 'π/2', rad: PI * 0.5 },
  { id: 2, label: 'π', rad: PI },
];

const SYM_OPTIONS = [
  { id: 0, label: 'Anti −', theta: -PI * 0.25 },
  { id: 1, label: 'Sym +', theta: PI * 0.25 },
  { id: 2, label: 'Pure', theta: 0 },
];

const MODES = [
  {
    id: 0,
    key: 'interference',
    label: 'Interference',
    hint: 'Move or tap in X & Y to place emitters S₁, S₂ · swipe vertically to scroll',
    latex: String.raw`\psi(\mathbf{r},t) = \frac{\sin(kd_1 - \omega t)}{\sqrt{kd_1}} + \frac{\sin(kd_2 - \omega t + \Delta\phi)}{\sqrt{kd_2}} \qquad I \propto |\psi|^2`,
  },
  {
    id: 1,
    key: 'resonance',
    label: 'Resonance',
    hint: '2D Neumann eigenmode (∇²Φ + k²Φ = 0) · Sand drifts down −∇|Φ| onto Φ = 0',
    latex: String.raw`\Phi_{nm}(x,y) = \cos\theta\cos(n\pi x)\cos(m\pi y) + \sin\theta\cos(m\pi x)\cos(n\pi y) \qquad \omega_{nm} = \omega_0\sqrt{n^2+m^2}`,
  },
  {
    id: 2,
    key: 'attractor',
    label: 'Phase Flow',
    hint: 'Click or drag on the portrait to launch (q₀, p₀) — synced live with the pendulum',
    latex: String.raw`H(q,p) = \tfrac{1}{2}p^2 - \cos q \qquad \dot{q} = p,\;\; \dot{p} = -\sin q`,
  },
];

function rk4PendulumStep(q, p, h) {
  const k1q = p;
  const k1p = -Math.sin(q);
  const k2q = p + 0.5 * h * k1p;
  const k2p = -Math.sin(q + 0.5 * h * k1q);
  const k3q = p + 0.5 * h * k2p;
  const k3p = -Math.sin(q + 0.5 * h * k2q);
  const k4q = p + h * k3p;
  const k4p = -Math.sin(q + h * k3q);
  return [
    q + (h / 6) * (k1q + 2 * k2q + 2 * k3q + k4q),
    p + (h / 6) * (k1p + 2 * k2p + 2 * k3p + k4p),
  ];
}

function wrapQ(q) {
  const shift = 4 * PI;
  let w = q;
  while (w > Q_HALF) w -= shift;
  while (w < -Q_HALF) w += shift;
  return w;
}

function chladniFieldAndGrad(x, y, n, m, theta) {
  const isDiag = n === m;
  const ct = isDiag ? 1 : Math.cos(theta);
  const st = isDiag ? 0 : Math.sin(theta);
  const npx = n * PI * x;
  const mpy = m * PI * y;
  const mpx = m * PI * x;
  const npy = n * PI * y;
  const cnx = Math.cos(npx), snx = Math.sin(npx);
  const cmy = Math.cos(mpy), smy = Math.sin(mpy);
  const cmx = Math.cos(mpx), smx = Math.sin(mpx);
  const cny = Math.cos(npy), sny = Math.sin(npy);

  const phi = ct * cnx * cmy + st * cmx * cny;
  const dx = -PI * (ct * n * snx * cmy + st * m * smx * cny);
  const dy = -PI * (ct * m * cnx * smy + st * n * cmx * sny);
  return { phi, dx, dy };
}

function reflect01(v) {
  let r = v;
  if (r < 0.008) r = 0.016 - r;
  if (r > 0.992) r = 1.984 - r;
  return Math.min(0.992, Math.max(0.008, r));
}

function pointerToEmitterOffset(px, py, aspect) {
  let ox = (px - 0.5) * Math.min(aspect * 0.72, 0.92);
  let oy = (py - 0.5) * 0.68;
  const r = Math.hypot(ox, oy);
  const minR = 0.08;
  if (r < minR) {
    const scale = r > 1e-4 ? minR / r : 1.0;
    ox = r > 1e-4 ? ox * scale : minR;
    oy = r > 1e-4 ? oy * scale : 0.0;
  }
  return { ox, oy };
}

// Preserved exact Mode 0 WebGL shader for Interference (two-source Helmholtz superposition).
const INTERFERENCE_FRAG = `
  precision highp float;
  varying vec2 v_uv;
  uniform vec2 u_res;
  uniform float u_time;
  uniform vec2 u_srcOff;
  uniform float u_dphi;

  const float K_WAVE = 40.0;
  const float OMEGA_WAVE = 3.2;

  float distToSegment(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    float denom = max(dot(ab, ab), 1e-6);
    float t = clamp(dot(p - a, ab) / denom, 0.0, 1.0);
    return length(p - (a + ab * t));
  }

  void main() {
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 uv = (v_uv - 0.5) * vec2(aspect, 1.0);
    vec3 col = vec3(0.016, 0.018, 0.028);

    vec2 s1 = -u_srcOff;
    vec2 s2 =  u_srcOff;
    float d1 = length(uv - s1);
    float d2 = length(uv - s2);

    float w1 = sin(K_WAVE * d1 - OMEGA_WAVE * u_time) * inversesqrt(max(K_WAVE * d1, 1.5));
    float w2 = sin(K_WAVE * d2 - OMEGA_WAVE * u_time + u_dphi) * inversesqrt(max(K_WAVE * d2, 1.5));
    float psi = w1 + w2;

    float instI = psi * psi;
    float bright = 1.0 - exp(-instI * 4.6);

    vec3 posCol = mix(vec3(0.06, 0.38, 1.0), vec3(0.24, 0.95, 1.0), bright);
    vec3 negCol = mix(vec3(0.46, 0.16, 0.96), vec3(1.0, 0.58, 0.22), bright);
    vec3 waveCol = mix(negCol, posCol, smoothstep(-0.04, 0.04, psi));
    col += waveCol * bright * 1.32;

    float baseline = distToSegment(uv, s1, s2);
    col += vec3(0.68, 0.84, 1.0) * exp(-baseline * 360.0) * 0.2;

    float e1Core = exp(-d1 * 72.0);
    float e1Halo = exp(-d1 * 22.0) * 0.4;
    float e2Core = exp(-d2 * 72.0);
    float e2Halo = exp(-d2 * 22.0) * 0.4;
    col += vec3(0.72, 0.97, 1.0) * (e1Core * 1.7 + e1Halo);
    col += vec3(1.0, 0.80, 0.48) * (e2Core * 1.7 + e2Halo);

    float vig = 1.0 - smoothstep(0.3, 1.4, length(uv));
    col *= (0.48 + 0.52 * vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function OpticalInstrument() {
  const sectionRef = useRef(null);
  const glCanvasRef = useRef(null);
  const fallbackCanvasRef = useRef(null);
  const stageCanvasRef = useRef(null);
  const readoutRef = useRef(null);

  const [mode, setMode] = useState(0);
  const [paused, setPaused] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [symIdx, setSymIdx] = useState(0);
  const [modeN, setModeN] = useState(5);
  const [modeM, setModeM] = useState(3);
  const [glActive, setGlActive] = useState(true);

  const pointer = useRef({ tx: 0.68, ty: 0.57, x: 0.68, y: 0.57 });
  const modeRef = useRef(0);
  const pausedRef = useRef(false);
  const phaseIdxRef = useRef(0);
  const symIdxRef = useRef(0);
  const nRef = useRef(5);
  const mRef = useRef(3);
  const shakeFlag = useRef(false);
  const glActiveRef = useRef(true);
  const glDirtyRef = useRef(true);
  const simTime0Ref = useRef(2.0);

  const isSectionVisible = () => {
    const el = sectionRef.current;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.bottom > -160 && r.top < window.innerHeight + 160;
  };

  useEffect(() => { modeRef.current = mode; glDirtyRef.current = true; }, [mode]);
  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { phaseIdxRef.current = phaseIdx; glDirtyRef.current = true; }, [phaseIdx]);
  useEffect(() => { symIdxRef.current = symIdx; shakeFlag.current = true; }, [symIdx]);
  useEffect(() => { nRef.current = modeN; shakeFlag.current = true; }, [modeN]);
  useEffect(() => { mRef.current = modeM; shakeFlag.current = true; }, [modeM]);

  // Resilient WebGL rAF loop for Mode 0 (Interference) — recovers from context loss,
  // mobile resize wipes, bfcache, and automatically yields to the local 2D fallback if evicted.
  useEffect(() => {
    const canvas = glCanvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;
    const prog = createShaderProgram(canvas, INTERFERENCE_FRAG);
    if (!prog) {
      glActiveRef.current = false;
      setGlActive(false);
      return;
    }

    let uRes = prog.u('u_res');
    let uTime = prog.u('u_time');
    let uSrcOff = prog.u('u_srcOff');
    let uDphi = prog.u('u_dphi');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const getMaxDpr = () => (window.innerWidth < 768 ? 1.0 : 1.15);
    const ro = new ResizeObserver(() => {
      const info = prog.resize(getMaxDpr());
      if (info.resized) glDirtyRef.current = true;
    });
    ro.observe(canvas);
    prog.resize(getMaxDpr());

    const onMove = (e) => {
      if (modeRef.current !== 0) return;
      if (e.target?.closest?.('.instrument-top, .instrument-bottom')) return;
      // On touch screens, only reposition emitters on tap (pointerdown) so vertical swipes scroll smoothly!
      if (e.pointerType === 'touch' && e.type === 'pointermove') return;
      const r = section.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      pointer.current.tx = Math.min(0.96, Math.max(0.04, (e.clientX - r.left) / r.width));
      pointer.current.ty = Math.min(0.96, Math.max(0.04, 1 - (e.clientY - r.top) / r.height));
      if (pausedRef.current) {
        pointer.current.x = pointer.current.tx;
        pointer.current.y = pointer.current.ty;
        glDirtyRef.current = true;
      }
    };
    section.addEventListener('pointermove', onMove, { passive: true });
    section.addEventListener('pointerdown', onMove, { passive: true });

    let contextLost = false;
    let wasVisible = false;
    const onContextLost = (e) => {
      e.preventDefault();
      contextLost = true;
      glActiveRef.current = false;
      setGlActive(false);
    };
    const onContextRestored = () => {
      if (prog.rebuild()) {
        uRes = prog.u('u_res');
        uTime = prog.u('u_time');
        uSrcOff = prog.u('u_srcOff');
        uDphi = prog.u('u_dphi');
        prog.resize(getMaxDpr());
        contextLost = false;
        glActiveRef.current = true;
        glDirtyRef.current = true;
        setGlActive(true);
      }
    };
    const onWake = () => {
      last = performance.now();
      glDirtyRef.current = true;
      if (prog.isLost()) {
        contextLost = true;
        glActiveRef.current = false;
        setGlActive(false);
      }
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    window.addEventListener('pageshow', onWake, { passive: true });
    window.addEventListener('focus', onWake, { passive: true });
    document.addEventListener('visibilitychange', onWake);

    let last = performance.now();
    let lastReadout = 0;
    let raf = 0;

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const vis = isSectionVisible();
      if (vis && !wasVisible) glDirtyRef.current = true;
      wasVisible = vis;

      if (!document.hidden && vis && modeRef.current === 0 && !contextLost && prog.isReady()) {
        if (glDirtyRef.current || (!pausedRef.current && !reduced)) {
          if (!pausedRef.current && !reduced) {
            simTime0Ref.current += dt;
            pointer.current.x += (pointer.current.tx - pointer.current.x) * 0.14;
            pointer.current.y += (pointer.current.ty - pointer.current.y) * 0.14;
          }
          // Ensure backing buffer stays in sync after silent mobile bar resizes
          const r = canvas.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            const dpr = Math.min(window.devicePixelRatio || 1, getMaxDpr());
            const tw = Math.max(1, Math.floor(r.width * dpr));
            const th = Math.max(1, Math.floor(r.height * dpr));
            if (Math.abs(canvas.width - tw) > 2 || Math.abs(canvas.height - th) > 2) {
              prog.resize(getMaxDpr());
            }
          }
          const aspect = canvas.width / Math.max(canvas.height, 1);
          const { ox, oy } = pointerToEmitterOffset(pointer.current.x, pointer.current.y, aspect);
          const dPhi = PHASE_OPTIONS[phaseIdxRef.current].rad;

          prog.gl.uniform2f(uRes, canvas.width, canvas.height);
          prog.gl.uniform1f(uTime, simTime0Ref.current);
          prog.gl.uniform2f(uSrcOff, ox, oy);
          prog.gl.uniform1f(uDphi, dPhi);
          if (prog.draw()) {
            glDirtyRef.current = false;
          }

          if (readoutRef.current && (now - lastReadout > 80 || pausedRef.current)) {
            lastReadout = now;
            const dOverLam = (2.0 * Math.hypot(ox, oy)) / LAMBDA_WAVE;
            const angleDeg = (Math.atan2(oy, ox) * 180) / PI;
            const wt = OMEGA_WAVE * simTime0Ref.current;
            readoutRef.current.textContent =
              `d/λ = ${dOverLam.toFixed(2)}  ·  θ = ${angleDeg >= 0 ? '+' : ''}${angleDeg.toFixed(0)}°  ·  Δφ = ${PHASE_OPTIONS[phaseIdxRef.current].label}  ·  ωt = ${wt.toFixed(1)} rad  ·  d₁−d₂ = (m + ½ + Δφ/2π)λ`;
          }
        }
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerdown', onMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('pageshow', onWake);
      window.removeEventListener('focus', onWake);
      document.removeEventListener('visibilitychange', onWake);
      prog.dispose();
    };
  }, []);

  // Port 4175 Chladni Sand Plate (Mode 1) & Synchronized Pendulum Phase (Mode 2), dark obsidian theme.
  useEffect(() => {
    const canvas = stageCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const off = document.createElement('canvas');
    const offCtx = off.getContext('2d');
    let offImg = null;

    // Adaptive sand count keeps mobile & laptop both buttery smooth (1,500 mobile / 2,400 desktop)
    const SAND_COUNT = window.innerWidth < 768 ? 1500 : 2400;
    const sand = Array.from({ length: SAND_COUNT }, () => ({
      x: Math.random(),
      y: Math.random(),
    }));
    const scatterSand = () => {
      for (let i = 0; i < SAND_COUNT; i += 1) {
        sand[i].x = Math.random();
        sand[i].y = Math.random();
      }
    };

    // Exact RK4 nonlinear simple pendulum state
    let qLive = 1.65;
    let pLive = 0.0;
    let H0 = 0.5 * pLive * pLive - Math.cos(qLive);
    let trail = [[qLive, pLive]];
    let draggingPhase = false;

    const setPhaseFromPointer = (e) => {
      const r = canvas.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      const stacked = r.width < 640;
      const plotW = stacked ? r.width : r.width * 0.68;
      const plotH = stacked ? r.height * 0.58 : r.height;
      const nx = Math.min(1, Math.max(0, (px - 14) / Math.max(10, plotW - 28)));
      const ny = Math.min(1, Math.max(0, (py - 14) / Math.max(10, plotH - 28)));
      qLive = (nx - 0.5) * 2 * Q_HALF;
      pLive = (0.5 - ny) * 2 * P_HALF;
      H0 = 0.5 * pLive * pLive - Math.cos(qLive);
      trail = [[qLive, pLive]];
    };

    const onDown = (e) => {
      if (modeRef.current !== 2) return;
      draggingPhase = true;
      setPhaseFromPointer(e);
      if (e.pointerType === 'mouse') {
        canvas.setPointerCapture?.(e.pointerId);
      }
    };
    const onMove = (e) => {
      if (modeRef.current === 2 && draggingPhase) {
        if (e.pointerType === 'touch') return;
        setPhaseFromPointer(e);
      }
    };
    const onUp = () => { draggingPhase = false; };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);

    let simTime = 0;
    let last = performance.now();
    let lastReadout = 0;
    let raf = 0;

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const curMode = modeRef.current;

      if (!document.hidden && isSectionVisible() && (curMode === 1 || curMode === 2)) {
        const isPaused = pausedRef.current;
        if (!isPaused) simTime += dt;

        const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.25 : 2);
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(10, Math.round(rect.width));
        const h = Math.max(10, Math.round(rect.height));
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        if (curMode === 1) {
          // === DARK-THEME CHLADNI PLATE (PHYSICALLY HONEST 2D NEUMANN EIGENMODE) ===
          if (shakeFlag.current) {
            shakeFlag.current = false;
            scatterSand();
          }
          const n = nRef.current;
          const m = mRef.current;
          const theta = SYM_OPTIONS[symIdxRef.current].theta;
          const isDeg = n === m;
          const symLabel = isDeg ? 'Pure (n = m)' : SYM_OPTIONS[symIdxRef.current].label;
          const normScale = isDeg || symIdxRef.current === 2 ? 1.0 : 0.72;

          // Exact 2D Helmholtz eigenfrequency omega_nm = omega_0 * sqrt(n^2 + m^2)
          const omega = 0.75 * Math.sqrt(n * n + m * m);
          const timeFac = Math.cos(omega * simTime);

          const plateSize = Math.min(w * 0.72, h * 0.92);
          const px = (w - plateSize) * 0.5;
          const py = (h - plateSize) * 0.5;

          // Soft ambient cyan/indigo glow beneath the obsidian plate
          const aura = ctx.createRadialGradient(
            px + plateSize * 0.5, py + plateSize * 0.5, plateSize * 0.25,
            px + plateSize * 0.5, py + plateSize * 0.5, plateSize * 0.78
          );
          aura.addColorStop(0, 'rgba(36, 214, 255, 0.14)');
          aura.addColorStop(0.6, 'rgba(139, 92, 246, 0.06)');
          aura.addColorStop(1, 'rgba(7, 7, 9, 0)');
          ctx.fillStyle = aura;
          ctx.fillRect(0, 0, w, h);

          // Crisp bilinear-smoothed standing-wave basin + exact nodal guide Phi = 0
          const res = 56;
          if (off.width !== res || off.height !== res || !offImg) {
            off.width = res;
            off.height = res;
            offImg = offCtx.createImageData(res, res);
          }
          const d = offImg.data;
          for (let j = 0; j < res; j += 1) {
            const y = (j + 0.5) / res;
            for (let i = 0; i < res; i += 1) {
              const x = (i + 0.5) / res;
              const { phi, dx, dy } = chladniFieldAndGrad(x, y, n, m, theta);
              const phiN = phi * normScale;
              const u = phiN * timeFac;
              const amp = Math.min(1, Math.abs(u));
              // Gradient-compensated nodal line distance so thickness is uniform across all (n, m)
              const gradMag = Math.max(Math.hypot(dx, dy) * normScale, 1e-3);
              const distNorm = Math.abs(phiN) / gradMag;
              const nodalLine = Math.exp(-distNorm * 130) * 0.42;

              const idx = (j * res + i) * 4;
              let r = 10;
              let g = 12;
              let b = 20;
              if (u >= 0) {
                r += amp * 8;
                g += amp * 54;
                b += amp * 102;
              } else {
                r += amp * 68;
                g += amp * 26;
                b += amp * 84;
              }
              // Faint cyan theoretical curve underneath sand so zero-crossing alignment is unmistakable
              r += nodalLine * 46;
              g += nodalLine * 195;
              b += nodalLine * 240;

              d[idx] = Math.min(255, Math.round(r));
              d[idx + 1] = Math.min(255, Math.round(g));
              d[idx + 2] = Math.min(255, Math.round(b));
              d[idx + 3] = 255;
            }
          }
          offCtx.putImageData(offImg, 0, 0);

          ctx.save();
          ctx.beginPath();
          ctx.roundRect(px, py, plateSize, plateSize, 20);
          ctx.clip();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(off, px, py, plateSize, plateSize);

          // Physically faithful sand transport:
          //   - RMS acoustic hopping proportional to local amplitude |Phi|
          //   - Downhill drift along -grad(|Phi|) (grains thrown off antinodes settle into nodal valleys)
          //   - Elastic boundary reflection off [0, 1]^2 (zero random teleportation!)
          if (!isPaused) {
            for (let i = 0; i < SAND_COUNT; i += 1) {
              const g = sand[i];
              const { phi, dx, dy } = chladniFieldAndGrad(g.x, g.y, n, m, theta);
              const phiN = phi * normScale;
              const amp = Math.abs(phiN);

              if (amp > 0.018) {
                const sgn = phiN >= 0 ? 1 : -1;
                const gMag = Math.max(Math.hypot(dx, dy) * normScale, 1e-3);
                const nx = -(sgn * dx * normScale) / gMag;
                const ny = -(sgn * dy * normScale) / gMag;

                // Downhill drift + acoustic Brownian hop scaled smoothly by RMS amplitude
                const drift = 0.0028 * amp;
                const hop = 0.0018 + 0.016 * amp;
                g.x = reflect01(g.x + nx * drift + (Math.random() - 0.5) * hop);
                g.y = reflect01(g.y + ny * drift + (Math.random() - 0.5) * hop);
              }
            }
          }

          // Render crisp quartz sand grains glowing softly against the obsidian plate
          ctx.fillStyle = '#faf0d2';
          for (let i = 0; i < SAND_COUNT; i += 1) {
            const g = sand[i];
            ctx.fillRect(px + g.x * plateSize, py + g.y * plateSize, 1.85, 1.85);
          }
          ctx.restore();

          // Luminous hairline rim around the obsidian sand plate
          ctx.strokeStyle = 'rgba(244, 243, 239, 0.28)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(px, py, plateSize, plateSize, 20);
          ctx.stroke();

          // Clean outer corner labels & live standing-wave oscillation meter cos(omega_nm t)
          ctx.font = '500 11px "JetBrains Mono", monospace';
          ctx.fillStyle = 'rgba(244, 243, 239, 0.78)';
          ctx.textAlign = 'left';
          ctx.fillText(`(${n}, ${m}) · ${symLabel}`, 12, 22);
          ctx.textAlign = 'right';
          ctx.fillStyle = 'rgba(36, 214, 255, 0.9)';
          ctx.fillText(`ω/ω₀ = √${n * n + m * m}`, w - 12, 22);

          // Live vertical cos(omega_nm t) phase bar beside plate (desktop width)
          if (w > 560) {
            const mx = 16;
            const my = h * 0.5 - 56;
            const mh = 112;
            ctx.fillStyle = 'rgba(244, 243, 239, 0.1)';
            ctx.beginPath(); ctx.roundRect(mx, my, 4, mh, 99); ctx.fill();
            const dotY = my + mh * 0.5 - timeFac * (mh * 0.44);
            ctx.fillStyle = timeFac >= 0 ? '#24d6ff' : '#ff993d';
            ctx.beginPath(); ctx.arc(mx + 2, dotY, 4.5, 0, PI * 2); ctx.fill();
            ctx.font = '500 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillStyle = 'rgba(244, 243, 239, 0.5)';
            ctx.fillText('cos ωt', mx, my - 10);
          }

          if (readoutRef.current && (now - lastReadout > 80 || isPaused)) {
            lastReadout = now;
            readoutRef.current.textContent =
              `(${n}, ${m}) · ${symLabel}  ·  ωₙₘ/ω₀ = √${n * n + m * m} (${Math.sqrt(n * n + m * m).toFixed(3)})  ·  cos(ωₙₘt) = ${timeFac >= 0 ? '+' : ''}${timeFac.toFixed(2)}  ·  ∂Φ/∂n|∂Ω = 0`;
          }
        } else {
          // === DARK-THEME PHASE PORTRAIT + LIVE SYNCHRONIZED SWINGING PENDULUM ===
          if (!isPaused && !draggingPhase) {
            const sub = 6;
            const step = (dt * 1.65) / sub;
            for (let s = 0; s < sub; s += 1) {
              [qLive, pLive] = rk4PendulumStep(qLive, pLive, step);
            }
            qLive = wrapQ(qLive);
            trail.push([qLive, pLive]);
            if (trail.length > 150) trail.shift();
          }

          const stacked = w < 640;
          const plotW = stacked ? w : w * 0.68;
          const ox = 10;
          const oy = 10;
          const pw = stacked ? w - 20 : plotW - 18;
          const ph = stacked ? h * 0.58 - 14 : h - 20;

          // Dark obsidian glass card for phase portrait
          ctx.fillStyle = 'rgba(11, 13, 20, 0.92)';
          ctx.strokeStyle = 'rgba(244, 243, 239, 0.14)';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.roundRect(ox, oy, pw, ph, 18);
          ctx.fill();
          ctx.stroke();

          const toX = (q) => ox + ((q + Q_HALF) / (2 * Q_HALF)) * pw;
          const toY = (p) => oy + ((P_HALF - p) / (2 * P_HALF)) * ph;

          ctx.save();
          ctx.beginPath();
          ctx.roundRect(ox, oy, pw, ph, 18);
          ctx.clip();

          // Subtle coordinate axes
          ctx.strokeStyle = 'rgba(244, 243, 239, 0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ox, toY(0)); ctx.lineTo(ox + pw, toY(0));
          for (let k = -2; k <= 2; k += 1) {
            const ax = toX(k * PI);
            ctx.moveTo(ax, oy); ctx.lineTo(ax, oy + ph);
          }
          ctx.stroke();

          // Iso-energy contours (cyan libration wells, iris rotation currents)
          const levels = [-0.85, -0.5, -0.1, 0.3, 0.7, 1.45, 2.2, 3.1];
          for (const E of levels) {
            ctx.strokeStyle = E < 1 ? 'rgba(36, 214, 255, 0.34)' : 'rgba(139, 92, 246, 0.30)';
            ctx.lineWidth = 1.2;
            for (const sgn of [1, -1]) {
              ctx.beginPath();
              let started = false;
              for (let i = 0; i <= 200; i += 1) {
                const q = -Q_HALF + (i / 200) * 2 * Q_HALF;
                const v = 2 * (E + Math.cos(q));
                if (v < 0) { started = false; continue; }
                const px = toX(q);
                const py = toY(sgn * Math.sqrt(v));
                if (!started) { ctx.moveTo(px, py); started = true; }
                else ctx.lineTo(px, py);
              }
              ctx.stroke();
            }
          }

          // Dashed amber separatrix H = +1: p = +-2 cos(q/2)
          ctx.strokeStyle = 'rgba(255, 168, 76, 0.9)';
          ctx.lineWidth = 1.75;
          ctx.setLineDash([5, 4]);
          for (const sgn of [1, -1]) {
            ctx.beginPath();
            for (let i = 0; i <= 220; i += 1) {
              const q = -Q_HALF + (i / 220) * 2 * Q_HALF;
              const py = toY(sgn * 2 * Math.cos(q * 0.5));
              if (i === 0) ctx.moveTo(toX(q), py);
              else ctx.lineTo(toX(q), py);
            }
            ctx.stroke();
          }
          ctx.setLineDash([]);

          // Fixed points: cyan centers & amber saddle rings
          for (const c of [-2 * PI, 0, 2 * PI]) {
            ctx.beginPath();
            ctx.arc(toX(c), toY(0), 4, 0, PI * 2);
            ctx.fillStyle = '#24d6ff';
            ctx.fill();
          }
          for (const s of [-PI, PI]) {
            ctx.beginPath();
            ctx.arc(toX(s), toY(0), 4.5, 0, PI * 2);
            ctx.fillStyle = '#0b0d14';
            ctx.fill();
            ctx.strokeStyle = '#ff993d';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          // Tapered glowing cyan-white RK4 comet ribbon
          for (let i = 1; i < trail.length; i += 1) {
            const [q0t, p0t] = trail[i - 1];
            const [q1t, p1t] = trail[i];
            if (Math.abs(q1t - q0t) > 3.0) continue;
            const u = i / trail.length;
            ctx.strokeStyle = `rgba(180, 246, 255, ${(0.10 + u * 0.90).toFixed(3)})`;
            ctx.lineWidth = 0.8 + u * 2.4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(toX(q0t), toY(p0t));
            ctx.lineTo(toX(q1t), toY(p1t));
            ctx.stroke();
          }

          // Active glowing orb
          ctx.beginPath();
          ctx.arc(toX(qLive), toY(pLive), 12, 0, PI * 2);
          ctx.fillStyle = 'rgba(36, 214, 255, 0.24)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(toX(qLive), toY(pLive), 5.6, 0, PI * 2);
          ctx.fillStyle = '#24d6ff';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = 'rgba(244, 243, 239, 0.48)';
          ctx.font = '500 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('q (rad)  ·  −2π to +2π', ox + pw * 0.5, oy + ph - 10);
          ctx.save();
          ctx.translate(ox + 14, oy + ph * 0.5);
          ctx.rotate(-PI / 2);
          ctx.fillText('p', 0, 0);
          ctx.restore();

          // === RIGHT/BOTTOM PANEL: LIVE SYNCHRONIZED SWINGING PENDULUM ===
          const rx = stacked ? 10 : plotW + 6;
          const ry = stacked ? h * 0.58 + 4 : oy;
          const rw = stacked ? w - 20 : w - plotW - 16;
          const rh = stacked ? h * 0.42 - 14 : ph;
          ctx.fillStyle = 'rgba(13, 15, 23, 0.92)';
          ctx.strokeStyle = 'rgba(244, 243, 239, 0.14)';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.roundRect(rx, ry, rw, rh, 18);
          ctx.fill();
          ctx.stroke();

          const pivX = stacked ? rx + rw * 0.28 : rx + rw * 0.5;
          const pivY = stacked ? ry + rh * 0.48 : ry + rh * 0.36;
          const arm = stacked ? Math.min(rw * 0.18, rh * 0.34) : Math.min(rw * 0.34, rh * 0.28);
          const bobX = pivX + arm * Math.sin(qLive);
          const bobY = pivY + arm * Math.cos(qLive);

          ctx.strokeStyle = 'rgba(244, 243, 239, 0.12)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(pivX, pivY, arm, 0, PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(pivX, pivY); ctx.lineTo(pivX, pivY + arm + 12);
          ctx.stroke();
          ctx.setLineDash([]);

          // Soft bob glow
          ctx.beginPath();
          ctx.arc(bobX, bobY, 22, 0, PI * 2);
          ctx.fillStyle = 'rgba(36, 214, 255, 0.16)';
          ctx.fill();

          // Rod
          ctx.strokeStyle = 'rgba(244, 243, 239, 0.88)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(pivX, pivY); ctx.lineTo(bobX, bobY);
          ctx.stroke();

          // Amber tangential velocity vector arrow
          const vx = Math.cos(qLive) * pLive * 14;
          const vy = -Math.sin(qLive) * pLive * 14;
          if (Math.hypot(vx, vy) > 6) {
            const ex = bobX + vx;
            const ey = bobY + vy;
            ctx.strokeStyle = '#ff993d';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(bobX, bobY); ctx.lineTo(ex, ey);
            ctx.stroke();
            const ang = Math.atan2(vy, vx);
            ctx.fillStyle = '#ff993d';
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(ex - 6.5 * Math.cos(ang - 0.5), ey - 6.5 * Math.sin(ang - 0.5));
            ctx.lineTo(ex - 6.5 * Math.cos(ang + 0.5), ey - 6.5 * Math.sin(ang + 0.5));
            ctx.closePath();
            ctx.fill();
          }

          // Pivot
          ctx.beginPath();
          ctx.arc(pivX, pivY, 4.5, 0, PI * 2);
          ctx.fillStyle = '#f4f3ef';
          ctx.fill();

          // Bob
          ctx.beginPath();
          ctx.arc(bobX, bobY, 13, 0, PI * 2);
          ctx.fillStyle = '#24d6ff';
          ctx.fill();
          ctx.strokeStyle = '#070709';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Live rounded K / U energy bars
          const KE = 0.5 * pLive * pLive;
          const PE = 1 - Math.cos(qLive);
          const maxE = Math.max(2.2, KE + PE + 0.1);
          const bx = stacked ? rx + rw * 0.54 : rx + 20;
          const bw = stacked ? rw * 0.41 : rw - 40;
          const by = stacked ? ry + rh * 0.40 : ry + rh - 60;

          ctx.font = '500 9.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillStyle = 'rgba(244, 243, 239, 0.56)';
          ctx.fillText('LIVE PENDULUM', stacked ? bx : rx + 20, stacked ? ry + 26 : ry + 26);
          ctx.fillText(`K  ${KE.toFixed(2)}`, bx, by - 6);
          ctx.fillStyle = 'rgba(244, 243, 239, 0.1)';
          ctx.beginPath(); ctx.roundRect(bx, by, bw, 8, 99); ctx.fill();
          ctx.fillStyle = '#ff993d';
          ctx.beginPath(); ctx.roundRect(bx, by, Math.max(4, Math.min(bw, (KE / maxE) * bw)), 8, 99); ctx.fill();

          ctx.fillStyle = 'rgba(244, 243, 239, 0.56)';
          ctx.fillText(`U  ${PE.toFixed(2)}`, bx, by + 23);
          ctx.fillStyle = 'rgba(244, 243, 239, 0.1)';
          ctx.beginPath(); ctx.roundRect(bx, by + 29, bw, 8, 99); ctx.fill();
          ctx.fillStyle = '#24d6ff';
          ctx.beginPath(); ctx.roundRect(bx, by + 29, Math.max(4, Math.min(bw, (PE / maxE) * bw)), 8, 99); ctx.fill();

          if (readoutRef.current && (now - lastReadout > 80 || isPaused)) {
            lastReadout = now;
            const hLive = 0.5 * pLive * pLive - Math.cos(qLive);
            const err = Math.abs(hLive - H0);
            const regime = Math.abs(H0 - 1) < 0.025 ? 'Separatrix' : H0 < 1 ? 'Libration' : 'Rotation';
            readoutRef.current.textContent =
              `${regime}  ·  H₀ = ${H0 >= 0 ? '+' : ''}${H0.toFixed(3)}  ·  H(t) = ${hLive >= 0 ? '+' : ''}${hLive.toFixed(4)}  ·  |ΔH| = ${err.toExponential(1)}  ·  (q, p) = (${qLive.toFixed(2)}, ${pLive.toFixed(2)})`;
          }
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Dedicated pure-local 2D Canvas full-bleed fallback for Mode 0 (only runs when WebGL is lost/unavailable!)
  useEffect(() => {
    if (glActive || mode !== 0) return undefined;
    const canvas = fallbackCanvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    const off = document.createElement('canvas');
    const offCtx = off.getContext('2d');
    let offImg = null;
    let raf = 0;
    let last = performance.now();
    let lastReadout = 0;

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.hidden && isSectionVisible() && modeRef.current === 0) {
        const isPaused = pausedRef.current;
        if (!isPaused) {
          simTime0Ref.current += dt;
          pointer.current.x += (pointer.current.tx - pointer.current.x) * 0.14;
          pointer.current.y += (pointer.current.ty - pointer.current.y) * 0.14;
        }
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(10, Math.round(rect.width));
        const h = Math.max(10, Math.round(rect.height));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const aspect = w / Math.max(h, 1);
        const { ox, oy } = pointerToEmitterOffset(pointer.current.x, pointer.current.y, aspect);
        const dPhi = PHASE_OPTIONS[phaseIdxRef.current].rad;
        const wt = OMEGA_WAVE * simTime0Ref.current;

        const iw = 160;
        const ih = Math.max(72, Math.round(iw / Math.max(0.6, aspect)));
        if (off.width !== iw || off.height !== ih || !offImg) {
          off.width = iw;
          off.height = ih;
          offImg = offCtx.createImageData(iw, ih);
        }
        const data = offImg.data;
        for (let j = 0; j < ih; j += 1) {
          const uy = 0.5 - (j + 0.5) / ih;
          const row = j * iw * 4;
          for (let i = 0; i < iw; i += 1) {
            const ux = ((i + 0.5) / iw - 0.5) * aspect;
            const d1 = Math.hypot(ux + ox, uy + oy);
            const d2 = Math.hypot(ux - ox, uy - oy);
            const w1 = Math.sin(K_WAVE * d1 - wt) / Math.sqrt(Math.max(K_WAVE * d1, 1.5));
            const w2 = Math.sin(K_WAVE * d2 - wt + dPhi) / Math.sqrt(Math.max(K_WAVE * d2, 1.5));
            const psi = w1 + w2;
            const bright = 1 - Math.exp(-psi * psi * 4.6);
            const s = Math.min(1, Math.max(0, (psi + 0.04) / 0.08));
            const t = s * s * (3 - 2 * s);
            const pR = 0.06 + 0.18 * bright;
            const pG = 0.38 + 0.57 * bright;
            const pB = 1.0;
            const nR = 0.46 + 0.54 * bright;
            const nG = 0.16 + 0.42 * bright;
            const nB = 0.96 - 0.74 * bright;
            const vig = 0.48 + 0.52 * (1 - Math.min(1, Math.max(0, (Math.hypot(ux, uy) - 0.3) / 1.1)));
            const idx = row + i * 4;
            data[idx] = Math.min(255, Math.round((0.016 + (nR + (pR - nR) * t) * bright * 1.32) * vig * 255));
            data[idx + 1] = Math.min(255, Math.round((0.018 + (nG + (pG - nG) * t) * bright * 1.32) * vig * 255));
            data[idx + 2] = Math.min(255, Math.round((0.028 + (nB + (pB - nB) * t) * bright * 1.32) * vig * 255));
            data[idx + 3] = 255;
          }
        }
        offCtx.putImageData(offImg, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(off, 0, 0, w, h);

        const s1x = w * 0.5 - ox * h;
        const s1y = h * 0.5 + oy * h;
        const s2x = w * 0.5 + ox * h;
        const s2y = h * 0.5 - oy * h;
        ctx.strokeStyle = 'rgba(173, 214, 255, 0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(s1x, s1y); ctx.lineTo(s2x, s2y); ctx.stroke();
        [[s1x, s1y, '184, 247, 255'], [s2x, s2y, '255, 204, 122']].forEach(([ex, ey, rgb]) => {
          const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 16);
          g.addColorStop(0, `rgba(${rgb}, 0.95)`);
          g.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(ex, ey, 16, 0, PI * 2); ctx.fill();
        });

        if (readoutRef.current && (now - lastReadout > 80 || isPaused)) {
          lastReadout = now;
          const dOverLam = (2.0 * Math.hypot(ox, oy)) / LAMBDA_WAVE;
          const angleDeg = (Math.atan2(oy, ox) * 180) / PI;
          readoutRef.current.textContent =
            `d/λ = ${dOverLam.toFixed(2)}  ·  θ = ${angleDeg >= 0 ? '+' : ''}${angleDeg.toFixed(0)}°  ·  Δφ = ${PHASE_OPTIONS[phaseIdxRef.current].label}  ·  ωt = ${wt.toFixed(1)} rad  ·  d₁−d₂ = (m + ½ + Δφ/2π)λ`;
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [glActive, mode]);

  const currentMode = MODES[mode];

  return (
    <section ref={sectionRef} id="lab" className="instrument-section" aria-labelledby="lab-title">
      <canvas
        ref={fallbackCanvasRef}
        className="instrument-canvas"
        aria-hidden="true"
        style={{ opacity: mode === 0 && !glActive ? 1 : 0, pointerEvents: 'none' }}
      />
      <canvas
        ref={glCanvasRef}
        className="instrument-canvas"
        aria-label="Interactive WebGL physics field"
        style={{ opacity: mode === 0 && glActive ? 1 : 0, pointerEvents: mode === 0 ? 'auto' : 'none' }}
      />

      <div className="instrument-top">
        <div>
          <span className="eyebrow" style={{ color: 'rgba(244, 243, 239, 0.58)' }}>
            Interactive Optical Lab
          </span>
          <h2 id="lab-title" className="display-h2">
            Shape the <em>field</em>
          </h2>
          <div className="lab-eq-pill">
            <Tex math={currentMode.latex} />
          </div>
        </div>

        <button type="button" className="instrument-toggle" onClick={() => setPaused((p) => !p)}>
          {paused ? 'Play' : 'Pause'}
        </button>
      </div>

      {/* Fixed-slot stage keeps header, mode pills, and readouts at EXACT same Y across all 3 modes */}
      <div
        className="instrument-stage"
        style={{
          visibility: mode === 0 ? 'hidden' : 'visible',
          pointerEvents: mode === 0 ? 'none' : 'auto',
        }}
      >
        <canvas
          ref={stageCanvasRef}
          className="instrument-stage-canvas"
          aria-label={currentMode.label}
        />
      </div>

      <div className="instrument-bottom" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.7rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem' }}>
            <GlassTabs
              items={MODES.map((m) => ({ value: m.id, label: m.label }))}
              value={mode}
              onChange={setMode}
              ariaLabel="Simulation modes"
            />

            {mode === 0 && (
              <GlassTabs
                items={PHASE_OPTIONS.map((opt) => ({ value: opt.id, label: opt.label }))}
                value={phaseIdx}
                onChange={setPhaseIdx}
                role="group"
                ariaLabel="Phase difference"
                className="instrument-submodes"
                btnClassName="mode-btn-sm"
                prefix={<span className="submode-label">Δφ</span>}
              />
            )}

            {mode === 1 && (
              <>
                <GlassTabs
                  items={SYM_OPTIONS.map((opt) => ({ value: opt.id, label: opt.label }))}
                  value={symIdx}
                  onChange={setSymIdx}
                  role="group"
                  ariaLabel="Mode superposition symmetry"
                  className="instrument-submodes"
                  btnClassName="mode-btn-sm"
                />
                <div className="instrument-modes instrument-submodes" aria-label="Mode n">
                  <span className="submode-label">n</span>
                  <button type="button" className="mode-btn mode-btn-sm" onClick={() => setModeN((v) => Math.max(1, v - 1))}>−</button>
                  <span className="submode-val">{modeN}</span>
                  <button type="button" className="mode-btn mode-btn-sm" onClick={() => setModeN((v) => Math.min(6, v + 1))}>+</button>
                </div>
                <div className="instrument-modes instrument-submodes" aria-label="Mode m">
                  <span className="submode-label">m</span>
                  <button type="button" className="mode-btn mode-btn-sm" onClick={() => setModeM((v) => Math.max(1, v - 1))}>−</button>
                  <span className="submode-val">{modeM}</span>
                  <button type="button" className="mode-btn mode-btn-sm" onClick={() => setModeM((v) => Math.min(6, v + 1))}>+</button>
                </div>
                <button
                  type="button"
                  className="instrument-toggle"
                  onClick={() => { shakeFlag.current = true; }}
                >
                  <span>Shake</span>
                </button>
              </>
            )}
          </div>

          <span className="instrument-hint">{currentMode.hint}</span>
        </div>

        <div className="lab-readout-pill mono">
          <span ref={readoutRef}>Initializing physics telemetry…</span>
        </div>
      </div>
    </section>
  );
}
