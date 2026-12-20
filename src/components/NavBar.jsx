import { useEffect, useState } from 'react';
import { PROFILE } from '../data/profile';

export function NavBar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`nav ${scrolled ? 'scrolled' : ''}`}>
      <a href="#top" className="nav-mark" aria-label={`${PROFILE.name}, home`}>
        <span className="nav-mark-dot" aria-hidden="true" />
        <span>{PROFILE.monogram}</span>
      </a>

      <nav className="nav-center" aria-label="Main">
        <a href="#work" className="nav-link">Work</a>
        <a href="#lab" className="nav-link">Lab</a>
        <a href="#about" className="nav-link">About</a>
      </nav>

      <a href="#contact" className="nav-contact">
        Contact ↗
      </a>
    </header>
  );
}
