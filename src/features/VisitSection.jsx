import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './VisitSection.css';

gsap.registerPlugin(ScrollTrigger);

export const VisitSection = () => {
  const sectionRef = useRef(null);
  const contentRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = gsap.context(() => {
      if (prefersReducedMotion) return;
      gsap.fromTo(
        contentRef.current.children,
        { y: 40, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1,
          stagger: 0.15,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 75%',
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section className="visit-section" ref={sectionRef} id="visit">
      <div className="visit-inner">
        <div className="visit-content" ref={contentRef}>
          <span className="section-label">VISIT NOEMA</span>
          <h2>An Evening in Chicago</h2>
          <p className="visit-lead">
            A Greek gastrobar experience shaped by warmth, craft, and the spirit of gathering.
          </p>
          <div className="visit-details">
            <div className="visit-detail">
              <span className="visit-detail-label">Location</span>
              <p>
                Noema Greek Gastrobar<br />
                125 W Kinzie Street<br />
                Chicago, IL 60654
              </p>
            </div>
            <div className="visit-detail">
              <span className="visit-detail-label">Hours</span>
              <p>
                Mon–Thu: 4 PM–10 PM<br />
                Fri–Sat: 4 PM–11 PM<br />
                Sunday: 12 PM–9 PM
              </p>
            </div>
            <div className="visit-detail">
              <span className="visit-detail-label">Contact</span>
              <p>
                <a className="visit-contact-link" href="tel:+13125550147">+1 (312) 555-0147</a><br />
                <a className="visit-contact-link" href="mailto:hello@noema-demo.example">hello@noema-demo.example</a>
              </p>
            </div>
            <div className="visit-detail">
              <span className="visit-detail-label">Reservations</span>
              <p>Reserve your table through OpenTable.</p>
            </div>
          </div>
          <div className="visit-actions">
            <a
              className="button-primary visit-reserve-link"
              href="https://www.opentable.com/r/noema-chicago"
              target="_blank"
              rel="noopener noreferrer"
            >
              Reserve a Table
            </a>
            <button
              type="button"
              className="visit-secondary-link"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              Back to Top
            </button>
          </div>
          <p className="visit-demo-note">
            Fictional demo details for concept presentation. Reservations are completed securely through OpenTable.
          </p>
        </div>
        <div className="visit-image" aria-hidden="true">
          <div className="visit-image-inner" />
          <div className="visit-image-overlay" />
        </div>
      </div>
      <footer className="site-footer">
        <span className="footer-brand">NOEMA</span>
        <span className="footer-note">Greek Gastrobar &middot; Chicago &middot; Demo Concept</span>
      </footer>
    </section>
  );
};
