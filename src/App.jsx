import { useEffect, useState } from 'react';
import Lenis from 'lenis';
import { DitherPortrait } from './components/DitherPortrait';
import { GalleryWork } from './components/GalleryWork';
import { NavBar } from './components/NavBar';
import { OpticalInstrument } from './components/OpticalInstrument';
import { ShaderHero } from './components/ShaderHero';
import { SmoothCursor } from './components/SmoothCursor';
import { BLENDED_FOUNDATION, PROFILE, YEAR_THREE_PHYSICS } from './data/profile';

const MARQUEE_ITEMS = [
  'PINN Cold-Chain Telemetry',
  'ESP32 Sensor Probes',
  'Michelson Interferometer',
  'Spectrophotometry & Polarography',
  'DNA Gel Electrophoresis',
  'Confocal Microscopy',
  'Fourier PDEs & Wave Optics',
  'Quantum Mechanics',
];

export function App() {
  const [copied, setCopied] = useState(false);
  const [track, setTrack] = useState('foundation');

  // Silky Lenis inertial smooth scrolling
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });

    let raf = 0;
    const loop = (time) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);

  // Staggered scroll reveals
  useEffect(() => {
    const els = document.querySelectorAll('.reveal');
    if (!els.length) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      els.forEach((el) => el.classList.add('in'));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Scroll hairline fallback when native animation-timeline is unavailable
  useEffect(() => {
    if (CSS.supports('animation-timeline', 'scroll()')) return;
    const bar = document.querySelector('.scroll-hairline');
    if (!bar) return;
    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      bar.style.transform = `scaleX(${Math.min(1, Math.max(0, window.scrollY / max))})`;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${PROFILE.email}`;
    }
  };

  return (
    <>
      <div className="scroll-hairline" aria-hidden="true" />
      <SmoothCursor />
      <NavBar />

      <main>
        <ShaderHero />

        {/* Kinetic horizontal interdisciplinary marquee */}
        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span key={idx}>
                {item}
                <span className="marquee-dot">✦</span>
              </span>
            ))}
          </div>
        </div>

        <GalleryWork />
        <OpticalInstrument />

        <section id="about" className="about-section" aria-labelledby="about-heading">
          <div className="about-inner">
            <div className="about-bio-grid reveal">
              <DitherPortrait
                src="./avatar.jpg"
                alt={`${PROFILE.name} — Bayer-dithered pixel portrait`}
              />

              <div className="about-bio-copy">
                <span className="eyebrow">
                  {PROFILE.campus} · {PROFILE.university}
                </span>
                <h2 id="about-heading" className="about-name">
                  {PROFILE.name}
                </h2>
                <p className="manifesto" style={{ margin: '0.85rem 0 1.4rem' }}>
                  Four sciences in Years 1 &amp; 2,{' '}
                  <em>specializing in physics</em> in Year 3.
                </p>
                <p className="about-blurb">
                  Studying Physics, Chemistry, Biology &amp; Mathematics in Coimbatore before
                  diving full-time into Lagrangian mechanics, quantum systems, and computational
                  modeling. Hover or tap the portrait to shift the pixel dither.
                </p>
                <div className="about-chips">
                  <a href={PROFILE.github} target="_blank" rel="noreferrer" className="about-chip">GitHub ↗</a>
                  <a href={PROFILE.linkedin} target="_blank" rel="noreferrer" className="about-chip">LinkedIn ↗</a>
                  <a href={`mailto:${PROFILE.email}`} className="about-chip">{PROFILE.email}</a>
                </div>
              </div>
            </div>

            <div className="reveal" style={{ '--delay': '110ms', marginBottom: '2rem' }}>
              <div className="instrument-modes" role="tablist" aria-label="Degree phase">
                <button
                  type="button"
                  role="tab"
                  aria-selected={track === 'foundation'}
                  className={`mode-btn ${track === 'foundation' ? 'active' : ''}`}
                  onClick={() => setTrack('foundation')}
                >
                  Year 1–2 · Blended
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={track === 'major'}
                  className={`mode-btn ${track === 'major' ? 'active' : ''}`}
                  onClick={() => setTrack('major')}
                >
                  Year 3 · Physics Major
                </button>
              </div>
            </div>

            <div className="areas-grid reveal" style={{ '--delay': '140ms' }}>
              {track === 'foundation'
                ? BLENDED_FOUNDATION.map((item) => (
                    <div key={item.code} className="area-row">
                      <span className="mono" style={{ display: 'block', fontSize: '0.7rem', letterSpacing: '0.07em', color: 'var(--cyan)', marginBottom: '0.35rem' }}>
                        {item.code} · {item.discipline}
                      </span>
                      <span className="area-name">{item.title}</span>
                      <span className="area-meta">{item.detail}</span>
                    </div>
                  ))
                : YEAR_THREE_PHYSICS.map((item) => (
                    <div key={item.code} className="area-row">
                      <span className="mono" style={{ display: 'block', fontSize: '0.7rem', letterSpacing: '0.07em', color: 'var(--amber)', marginBottom: '0.35rem' }}>
                        {item.code}
                      </span>
                      <span className="area-name">{item.title}</span>
                      <span className="area-meta">{item.detail}</span>
                    </div>
                  ))}
            </div>
          </div>
        </section>
      </main>

      <footer id="contact" className="footer">
        <div className="footer-inner">
          <div className="footer-label reveal">
            {copied ? 'Copied to clipboard' : 'Get in touch — click to copy'}
          </div>
          <button type="button" className="footer-email reveal" style={{ '--delay': '60ms' }} onClick={copyEmail}>
            {PROFILE.email}
          </button>

          <div className="footer-base">
            <span>
              {PROFILE.name} · {PROFILE.role} · {PROFILE.city}
            </span>
            <div className="footer-links">
              <a href={PROFILE.github} target="_blank" rel="noreferrer">GitHub ↗</a>
              <a href={PROFILE.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a>
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                Top ↑
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}

export default App;
