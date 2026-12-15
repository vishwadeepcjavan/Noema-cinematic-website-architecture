import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import './Preloader.css';

export const Preloader = ({ onComplete }) => {
  const containerRef = useRef(null);
  const logoRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Reduced motion: skip cinematic intro and reveal content immediately.
    if (prefersReducedMotion) {
      if (containerRef.current) {
        containerRef.current.style.display = 'none';
      }
      onComplete();
      return;
    }

    const tl = gsap.timeline({ onComplete });

    tl.to(logoRef.current, { opacity: 1, duration: 1.2, ease: 'power2.inOut' })
      .to(logoRef.current, { opacity: 0, duration: 0.6, delay: 0.3 })
      .to(containerRef.current, { opacity: 0, duration: 0.8, ease: 'power2.inOut', onComplete: () => {
        if (containerRef.current) containerRef.current.style.display = 'none';
      }});

    // Fallback if animation fails
    const fallback = setTimeout(() => {
        if(containerRef.current) {
            containerRef.current.style.display = 'none';
            onComplete();
        }
    }, 4000);

    return () => {
        tl.kill();
        clearTimeout(fallback);
    };
  }, [onComplete]);

  return (
    <div className="preloader-container" ref={containerRef}>
      <div className="logo-reveal" ref={logoRef}>NOEMA</div>
    </div>
  );
};
