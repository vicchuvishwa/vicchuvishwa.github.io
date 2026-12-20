import { useEffect, useRef, useState } from 'react';
import { PROFILE } from '../data/profile';
import { createShaderProgram } from '../utils/webgl';

const HERO_FRAG = `
  precision highp float;
  varying vec2 v_uv;
  uniform vec2 u_res;
  uniform vec2 u_mouse;
  uniform float u_time;

  // Cosine palette for iridescent optical caustics
  vec3 palette(float t) {
    vec3 a = vec3(0.08, 0.09, 0.14);
    vec3 b = vec3(0.35, 0.38, 0.55);
    vec3 c = vec3(1.0, 0.95, 0.85);
    vec3 d = vec3(0.08, 0.28, 0.62);
    return a + b * cos(6.28318 * (c * t + d));
  }

  void main() {
    vec2 uv = (v_uv - 0.5) * vec2(u_res.x / max(u_res.y, 1.0), 1.0);
    vec2 m = (u_mouse - 0.5) * vec2(u_res.x / max(u_res.y, 1.0), 1.0);

    float t = u_time * 0.28;
    vec2 p = uv * 2.1;

    // Gentle cursor-coupled domain warp
    float dMouse = length(uv - m);
    p += (uv - m) * 0.32 * exp(-dMouse * 2.4);

    // Layered fluid interference domain warp
    for (int i = 1; i <= 4; i++) {
      float fi = float(i);
      p.x += 0.32 / fi * sin(fi * 2.1 * p.y + t * 1.1 + fi * 1.2);
      p.y += 0.32 / fi * cos(fi * 1.9 * p.x - t * 0.9 + fi * 0.7);
    }

    float wave = sin(p.x * 2.4 + p.y * 1.6);
    float caustic = pow(max(0.0, 1.0 - abs(wave)), 3.2);
    float halo = exp(-dMouse * 2.2) * 0.45;

    vec3 col = vec3(0.025, 0.027, 0.036);
    vec3 irid = palette(p.x * 0.16 + p.y * 0.12 + t * 0.35);

    col += irid * (0.28 + 0.95 * caustic);
    col += vec3(0.16, 0.68, 1.0) * caustic * 0.48;
    col += vec3(0.55, 0.38, 1.0) * halo * 0.5;
    col += vec3(1.0, 0.58, 0.24) * pow(max(0.0, sin(p.y * 1.8 - t)), 6.0) * 0.22;

    // Soft silk rolloff
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function ShaderHero() {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const centerRef = useRef(null);
  const pointer = useRef({ tx: 0.64, ty: 0.42, x: 0.64, y: 0.42 });
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [glActive, setGlActive] = useState(true);

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  };

  // Smooth scroll-linked parallax on hero headline
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = centerRef.current;
        if (!el) return;
        const y = window.scrollY;
        const max = window.innerHeight;
        if (y > max * 1.2) return;
        const p = Math.min(1, Math.max(0, y / max));
        el.style.transform = `translate3d(0, ${(p * 72).toFixed(1)}px, 0)`;
        el.style.opacity = (1 - p * 0.85).toFixed(3);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Resilient WebGL loop: handles context loss/restore, mobile URL-bar resize wipes,
  // bfcache/pageshow, visibilitychange, and rect-based visibility so it NEVER goes blank.
  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;

    const prog = createShaderProgram(canvas, HERO_FRAG);
    if (!prog) {
      setGlActive(false);
      return;
    }

    let uRes = prog.u('u_res');
    let uMouse = prog.u('u_mouse');
    let uTime = prog.u('u_time');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let simTime = 1.4;
    let last = performance.now();
    let raf = 0;
    let needsDraw = true;
    let contextLost = false;
    let wasVisible = true;

    const isHeroVisible = () => {
      const r = section.getBoundingClientRect();
      return r.bottom > -160 && r.top < window.innerHeight + 160;
    };

    const getMaxDpr = () => (window.innerWidth < 768 ? 1.0 : 1.15);

    const onResize = () => {
      const info = prog.resize(getMaxDpr());
      if (info.resized) needsDraw = true;
    };

    const onMove = (e) => {
      if (!isHeroVisible()) return;
      const r = canvas.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      pointer.current.tx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      pointer.current.ty = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height));
    };

    const onContextLost = (e) => {
      e.preventDefault();
      contextLost = true;
      setGlActive(false);
    };

    const onContextRestored = () => {
      if (prog.rebuild()) {
        uRes = prog.u('u_res');
        uMouse = prog.u('u_mouse');
        uTime = prog.u('u_time');
        prog.resize(getMaxDpr());
        contextLost = false;
        needsDraw = true;
        setGlActive(true);
      }
    };

    const onWake = () => {
      last = performance.now();
      needsDraw = true;
      if (prog.isLost()) {
        contextLost = true;
        setGlActive(false);
      }
    };

    onResize();
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pageshow', onWake, { passive: true });
    window.addEventListener('focus', onWake, { passive: true });
    document.addEventListener('visibilitychange', onWake);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const vis = isHeroVisible();
      if (vis && !wasVisible) {
        needsDraw = true;
      }
      wasVisible = vis;

      if (!document.hidden && vis && !contextLost && prog.isReady()) {
        if (needsDraw || (!pausedRef.current && !reduced)) {
          if (!pausedRef.current && !reduced) {
            simTime += dt;
            pointer.current.x += (pointer.current.tx - pointer.current.x) * 0.05;
            pointer.current.y += (pointer.current.ty - pointer.current.y) * 0.05;
          }
          // Verify dimensions match layout in case a mobile bar collapse occurred silently
          const r = canvas.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            const dpr = Math.min(window.devicePixelRatio || 1, getMaxDpr());
            const tw = Math.max(1, Math.floor(r.width * dpr));
            const th = Math.max(1, Math.floor(r.height * dpr));
            if (Math.abs(canvas.width - tw) > 2 || Math.abs(canvas.height - th) > 2) {
              prog.resize(getMaxDpr());
            }
          }
          prog.gl.uniform2f(uRes, canvas.width, canvas.height);
          prog.gl.uniform2f(uMouse, pointer.current.x, pointer.current.y);
          prog.gl.uniform1f(uTime, simTime);
          if (prog.draw()) {
            needsDraw = false;
          }
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pageshow', onWake);
      window.removeEventListener('focus', onWake);
      document.removeEventListener('visibilitychange', onWake);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      prog.dispose();
    };
  }, []);

  return (
    <section ref={sectionRef} id="top" className="hero" aria-label="Introduction">
      {/* Pure local CSS iridescent aurora fallback — visible automatically if WebGL is lost/unavailable */}
      <div className={`hero-aurora-fallback${paused ? ' paused' : ''}`} aria-hidden="true" />
      <canvas
        ref={canvasRef}
        className="hero-shader"
        aria-hidden="true"
        style={{ opacity: glActive ? 1 : 0 }}
      />
      <div className="hero-vignette" aria-hidden="true" />

      <div ref={centerRef} className="hero-center">
        <div className="hero-kicker">
          <span>{PROFILE.role}</span>
          <span aria-hidden="true">/</span>
          <span>{PROFILE.university}</span>
        </div>

        <h1 className="hero-title">
          <span className="hero-line-mask">
            <span className="hero-line-inner" style={{ '--d': '40ms' }}>
              Matter, life
            </span>
          </span>
          <span className="hero-line-mask">
            <span className="hero-line-inner" style={{ '--d': '150ms' }}>
              <em>&amp; motion.</em>
            </span>
          </span>
        </h1>
      </div>

      <div className="hero-foot">
        <p className="hero-sub">
          {PROFILE.name} — studying Physics, Chemistry, Biology &amp; Mathematics in Years 1–2 at{' '}
          {PROFILE.university}, specializing in Physics in Year 3.
        </p>

        <div className="hero-controls">
          <button type="button" className="whisper-btn" onClick={togglePause}>
            {paused ? 'Play' : 'Pause'}
          </button>
          <span>Scroll ↓</span>
        </div>
      </div>
    </section>
  );
}
