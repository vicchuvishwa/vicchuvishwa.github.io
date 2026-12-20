import { useEffect, useRef, useState } from 'react';
import { STUDIES } from '../data/profile';
import { attachDialogBehaviors, closeDialogSmoothly } from '../utils/dialog';
import { LivePhysicsPlate } from './PhysicsPlates';
import { Tex } from './Tex';

const FILTERS = ['All', 'Projects', 'Physics', 'Chemistry', 'Biology', 'Maths'];

export function GalleryWork() {
  const [filter, setFilter] = useState('All');
  const [active, setActive] = useState(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (d) return attachDialogBehaviors(d);
  }, []);

  const shown = filter === 'All' ? STUDIES : STUDIES.filter((s) => s.discipline === filter);

  const openStudy = (study) => {
    setActive(study);
    dialogRef.current?.showModal();
    dialogRef.current?.querySelector('.monograph')?.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openNext = () => {
    if (!active) return;
    const idx = STUDIES.findIndex((s) => s.id === active.id);
    setActive(STUDIES[(idx + 1) % STUDIES.length]);
    dialogRef.current?.querySelector('.monograph')?.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <section id="work" className="gallery-section" aria-labelledby="work-title">
      <div className="gallery-inner">
        <div className="gallery-head reveal">
          <div>
            <span className="eyebrow">Projects &amp; Lab Archive · Sem I–IV</span>
            <h2 id="work-title" className="display-h2">
              Projects &amp; <em>practicals</em>
            </h2>
          </div>

          <div className="instrument-modes" role="tablist" aria-label="Filter by discipline">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                className={`mode-btn ${filter === f ? 'active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="gallery-grid">
          {shown.map((study, idx) => (
            <button
              key={study.id}
              type="button"
              className={`study-item reveal in ${filter === 'All' && study.featured ? 'featured-full' : ''}`}
              style={{ '--delay': `${(idx % 2) * 90}ms` }}
              onClick={() => openStudy(study)}
            >
              <div className="study-plate">
                <LivePhysicsPlate visual={study.visual} />
              </div>

              <div className="study-caption">
                <div className="study-title-row">
                  <span className="study-num">{study.num}</span>
                  <div>
                    <span className="mono" style={{ display: 'block', fontSize: '0.7rem', letterSpacing: '0.07em', textTransform: 'uppercase', color: study.featured ? 'var(--amber)' : 'var(--cyan)', marginBottom: '0.2rem' }}>
                      {study.featured ? `${study.year} · ${study.code}` : `${study.discipline} Practical · ${study.code}`}
                    </span>
                    <h3 className="study-title">{study.title}</h3>
                    <p className="study-sub">{study.subtitle}</p>
                  </div>
                </div>
                <span className="study-arrow" aria-hidden="true">↗</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Top-layer animated Monograph dialog */}
      <dialog ref={dialogRef} closedby="any" aria-labelledby="monograph-title">
        {active && (
          <div className="monograph">
            <button
              type="button"
              className="mono-close"
              aria-label="Close study"
              onClick={() => closeDialogSmoothly(dialogRef.current)}
            >
              ×
            </button>

            <span className="eyebrow">
              {active.num} · {active.discipline} · {active.code} · {active.year}
            </span>
            <h1 id="monograph-title" className="display-h2" style={{ fontSize: 'clamp(2.1rem, 4.2vw, 3.4rem)' }}>
              {active.title}
            </h1>

            <div className="mono-plate">
              <LivePhysicsPlate key={active.id} visual={active.visual} />
            </div>

            <div className="mono-eq">
              <Tex math={active.latex || active.equation} display />
            </div>

            <div style={{ display: 'grid', gap: '1.1rem', color: 'var(--ink-muted)', lineHeight: 1.65 }}>
              <p style={{ margin: 0, color: 'var(--ink)', fontSize: '1.08rem' }}>{active.summary}</p>
              <p style={{ margin: 0 }}>{active.detail}</p>
              <p style={{ margin: 0, fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                {active.outcome}
              </p>
            </div>

            <div className="mono-next">
              <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-soft)' }}>
                Continue exploring
              </span>
              <button type="button" className="pill-cta" onClick={openNext}>
                Next study →
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
