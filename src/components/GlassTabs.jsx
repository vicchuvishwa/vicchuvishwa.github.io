import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Reusable iOS-26-style sliding Liquid Glass segmented control.
 * Measures the active button precisely and glides a real optical refracting glass lens
 * between options, temporarily magnifying and stretching as it travels.
 */
export function GlassTabs({
  items,
  value,
  onChange,
  role = 'tablist',
  ariaLabel,
  className = '',
  btnClassName = '',
  prefix = null,
}) {
  const containerRef = useRef(null);
  const btnRefs = useRef([]);
  const moveTimer = useRef(0);
  const firstMount = useRef(true);
  const [lens, setLens] = useState({ left: 0, top: 0, width: 0, height: 0, ready: false });
  const [moving, setMoving] = useState(false);

  const measure = () => {
    const container = containerRef.current;
    const idx = items.findIndex((it) => it.value === value);
    const activeBtn = btnRefs.current[idx];
    if (!container || !activeBtn) return;

    // Use offsetLeft/offsetTop relative to container's scroll content box so horizontal
    // scrolling on mobile never shifts or strands the sliding glass lens off the active tab.
    setLens({
      left: activeBtn.offsetLeft,
      top: activeBtn.offsetTop,
      width: activeBtn.offsetWidth,
      height: activeBtn.offsetHeight,
      ready: true,
    });
  };

  useLayoutEffect(() => {
    measure();
    if (firstMount.current) {
      firstMount.current = false;
      return;
    }
    setMoving(true);
    window.clearTimeout(moveTimer.current);
    moveTimer.current = window.setTimeout(() => setMoving(false), 420);
  }, [value, items.length]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener('resize', onResize, { passive: true });
    let ro = null;
    if (containerRef.current && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(containerRef.current);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
      window.clearTimeout(moveTimer.current);
    };
  }, [value, items.length]);

  return (
    <div
      ref={containerRef}
      className={`instrument-modes glass-tabs ${className}`.trim()}
      role={role}
      aria-label={ariaLabel}
    >
      {prefix}
      <span
        aria-hidden="true"
        className={`glass-lens ${moving ? 'moving' : ''}`}
        style={{
          opacity: lens.ready ? 1 : 0,
          width: `${lens.width}px`,
          height: `${lens.height}px`,
          transform: `translate3d(${lens.left}px, ${lens.top}px, 0)`,
        }}
      />
      {items.map((item, i) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => { btnRefs.current[i] = el; }}
            type="button"
            role={role === 'tablist' ? 'tab' : undefined}
            aria-selected={role === 'tablist' ? active : undefined}
            aria-pressed={role === 'group' ? active : undefined}
            className={`mode-btn glass-tab-btn ${btnClassName} ${active ? 'active' : ''}`.trim()}
            onClick={() => onChange(item.value)}
          >
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
