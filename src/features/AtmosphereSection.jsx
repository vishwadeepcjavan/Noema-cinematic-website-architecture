import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './AtmosphereSection.css';
import { Button } from '../components/Button';
import { useInViewLazyMount } from './three/useInViewLazyMount';
import { canUseWebGL, prefersReducedMotion as getReducedMotion, isSmallScreen } from '../utils/webgl';

gsap.registerPlugin(ScrollTrigger);

const RestaurantEnvironmentCanvas = lazy(() => import('./three/RestaurantEnvironmentCanvas'));

// Candidate (Phase 6.4B): Fine-dining Restaurant Interior by Innerscene (CC0 1.0), ~8.4MB GLB.
const INTERIOR_MODEL_URL = '/assets/models/interior/fine-dining-restaurant-interior.glb';

export const AtmosphereSection = () => {
  const sectionRef = useRef(null);
  const bgRef = useRef(null);
  const contentRef = useRef(null);
  const [allow3D, setAllow3D] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const shouldMount3D = useInViewLazyMount(sectionRef, { rootMargin: '300px 0px', threshold: 0.05 });
  const handleModelReady = useCallback(() => setModelReady(true), []);

  useEffect(() => {
    const reduced = getReducedMotion();
    setAllow3D(canUseWebGL() && !reduced && !isSmallScreen());
  }, []);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) return;

      // Full-width background image zoom scrubbed on scroll
      gsap.fromTo(
        bgRef.current,
        { scale: 1.25, yPercent: -5 },
        {
          scale: 1.0,
          yPercent: 5,
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        }
      );

      // Content staggered entrance
      gsap.fromTo(
        contentRef.current.children,
        { y: 60, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.2,
          stagger: 0.2,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 65%',
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section className="atmosphere-section" ref={sectionRef} id="atmosphere">
      <div className="atmosphere-bg-wrapper">
        <div className="atmosphere-bg" ref={bgRef}>
          {allow3D && shouldMount3D && INTERIOR_MODEL_URL && (
            <div
              className={`atmosphere-3d-layer${modelReady ? ' is-ready' : ''}`}
              aria-hidden="true"
            >
              <Suspense fallback={null}>
                <RestaurantEnvironmentCanvas
                  modelUrl={INTERIOR_MODEL_URL}
                  onReady={handleModelReady}
                />
              </Suspense>
            </div>
          )}
        </div>
        <div className="atmosphere-overlay" />
      </div>
      <div className="atmos-content" ref={contentRef}>
        <span className="section-label">ATMOSPHERE & PHILOXENIA</span>
        <h2>Designed for Gathering</h2>
        <p>
          A harmonious sanctuary of raw elemental textures, warm candlelit amber, and modern Mediterranean hospitality. Where every evening unfolds into a lingering celebration of food, wine, and shared stories.
        </p>
        <div className="atmos-actions">
          <Button onClick={() => {
            const el = document.getElementById('visit');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}>
            Explore Reservations
          </Button>
        </div>
      </div>
    </section>
  );
};
