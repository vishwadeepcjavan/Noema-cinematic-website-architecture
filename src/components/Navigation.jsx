import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './Navigation.css';

gsap.registerPlugin(ScrollTrigger);

export const Navigation = () => {
  const navRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      // Entrance animation
      if (!prefersReducedMotion) {
        gsap.fromTo(
          navRef.current,
          { y: -100, opacity: 0 },
          { y: 0, opacity: 1, duration: 1.2, delay: 0.5, ease: 'power3.out' }
        );
      }

      // Background blur transition on scroll
      ScrollTrigger.create({
        start: 'top -50px',
        onUpdate: (self) => {
          if (self.direction === 1 || self.scroll() > 50) {
            navRef.current?.classList.add('nav-scrolled');
          } else {
            navRef.current?.classList.remove('nav-scrolled');
          }
        },
      });
    }, navRef);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen]);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 768) setMenuOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const goTo = (id) => {
    setMenuOpen(false);
    document.body.style.overflow = '';
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <nav className={`nav-container ${menuOpen ? 'menu-open' : ''}`} ref={navRef}>
      <div className="nav-logo">
        <a href="#" onClick={() => setMenuOpen(false)}>NOEMA</a>
      </div>

      <div className="nav-links">
        <a href="#experience" className="nav-link" onClick={(e) => { e.preventDefault(); goTo('experience'); }}><span>Experience</span></a>
        <a href="#craft" className="nav-link" onClick={(e) => { e.preventDefault(); goTo('craft'); }}><span>Craft</span></a>
        <a href="#atmosphere" className="nav-link" onClick={(e) => { e.preventDefault(); goTo('atmosphere'); }}><span>Atmosphere</span></a>
        <a href="#visit" className="nav-link" onClick={(e) => { e.preventDefault(); goTo('visit'); }}><span>Visit</span></a>
      </div>

      <div className="nav-actions">
        <a
          className="button-primary nav-reserve-link"
          href="https://www.opentable.com/r/noema-chicago"
          target="_blank"
          rel="noopener noreferrer"
        >
          Reserve
        </a>
        <button
          type="button"
          className={`nav-menu-toggle ${menuOpen ? 'is-open' : ''}`}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-panel"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <span />
          <span />
        </button>
      </div>

      <div id="mobile-nav-panel" className={`nav-mobile-panel ${menuOpen ? 'is-open' : ''}`} aria-hidden={!menuOpen}>
        <div className="nav-mobile-panel-inner">
          <span className="nav-mobile-label">NOEMA · CHICAGO</span>
          <div className="nav-mobile-links">
            <a href="#experience" className="nav-mobile-link" onClick={(e) => { e.preventDefault(); goTo('experience'); }}>Experience</a>
            <a href="#craft" className="nav-mobile-link" onClick={(e) => { e.preventDefault(); goTo('craft'); }}>Craft</a>
            <a href="#atmosphere" className="nav-mobile-link" onClick={(e) => { e.preventDefault(); goTo('atmosphere'); }}>Atmosphere</a>
            <a href="#visit" className="nav-mobile-link" onClick={(e) => { e.preventDefault(); goTo('visit'); }}>Visit</a>
          </div>
          <a
            className="button-primary nav-mobile-cta"
            href="https://www.opentable.com/r/noema-chicago"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMenuOpen(false)}
          >
            Reserve a Table
          </a>
        </div>
      </div>
    </nav>
  );
};
