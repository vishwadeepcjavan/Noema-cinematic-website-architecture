import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './FoodReveal.css';
import { useInViewLazyMount } from './three/useInViewLazyMount';
import { canUseWebGL, prefersReducedMotion, isSmallScreen, hasLimitedConnectivity } from '../utils/webgl';

gsap.registerPlugin(ScrollTrigger);

const FoodModelCanvas = lazy(() => import('./three/FoodModelCanvas'));

// Phase 6.2D: verified CC BY 4.0 photogrammetry scan (Souvlaki Greek Platter).
const FOOD_MODEL_URL = '/assets/models/food/souvlaki_greek_platter.glb';

/**
 * Guards the lazy 3D chunk: if the module or model cannot load, the section
 * keeps its existing image rather than failing to render.
 */
class ModelErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    this.props.onError?.(error);
  }

  render() {
    return this.state.error ? null : this.props.children;
  }
}

export const FoodReveal = () => {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const mediaWrapRef = useRef(null);
  const imageRef = useRef(null);
  const [allow3D, setAllow3D] = useState(false);
  const [compact, setCompact] = useState(() => isSmallScreen());
  const [modelState, setModelState] = useState('idle');
  const shouldMount3D = useInViewLazyMount(mediaWrapRef);

  useEffect(() => {
    // Phase 7 (F12): the 5.57 MB platter GLB is desktop-only. Phones, tablets in
    // the small breakpoint, data-saver users and slow connections keep the
    // static photo — mirroring the Atmosphere 3D gate and keeping mobile light.
    // The lazy chunk and the GLB are only requested when allow3D is true.
    const reduced = prefersReducedMotion();
    setAllow3D(
      canUseWebGL() &&
      !reduced &&
      !isSmallScreen() &&
      !hasLimitedConnectivity()
    );
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const sync = () => setCompact(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const handleModelStatus = useCallback((status) => {
    setModelState(status);
  }, []);

  const handleModelError = useCallback((error) => {
    // eslint-disable-next-line no-console
    console.warn('[FoodReveal] 3D model unavailable; keeping image fallback.', error);
    setModelState('error');
  }, []);

  const show3D = allow3D && shouldMount3D && Boolean(FOOD_MODEL_URL) && modelState !== 'error';
  const modelReady = modelState === 'ready';

  useEffect(() => {
    if (show3D && modelState === 'idle') setModelState('loading');
  }, [show3D, modelState]);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) return;

      // Synchronized reveal timeline triggered on scroll into view
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top 70%',
          end: 'bottom bottom',
          toggleActions: 'play none none reverse',
        },
      });

      // Text stagger entrance
      tl.fromTo(
        textRef.current.children,
        { y: 50, opacity: 0 },
        { y: 0, opacity: 1, duration: 1, stagger: 0.15, ease: 'power3.out' }
      );

      // Media container clip-path reveal
      tl.fromTo(
        mediaWrapRef.current,
        { clipPath: 'polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)' },
        { clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', duration: 1.4, ease: 'power4.inOut' },
        '-=0.8'
      );

      // Image parallax zoom scrub tied directly to scroll
      gsap.fromTo(
        imageRef.current,
        { scale: 1.3, yPercent: -10 },
        {
          scale: 1.0,
          yPercent: 10,
          scrollTrigger: {
            trigger: containerRef.current,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <section className="food-reveal-section" ref={containerRef} id="craft">
      <div className="food-reveal-grid">
        <div className="food-reveal-text" ref={textRef}>
          <span className="section-label">GASTRONOMY</span>
          <h2>The Craft of Aegean Flavor</h2>
          <p>
            Sensory culinary mastery reimagined for the modern palate. Wood-fired aromas, freshly crushed herbs, and pure olive oils harmonize into authentic Mediterranean artistry.
          </p>
          <div className="food-details-grid">
            <div className="food-detail-item">
              <h4>Wood-Fired Hearth</h4>
              <p>Slow roasted over open flames and fragrant olive wood</p>
            </div>
            <div className="food-detail-item">
              <h4>Artisanal Seafood</h4>
              <p>Wild coastal catches prepared with simple elegance</p>
            </div>
          </div>
        </div>
        <div className="food-reveal-media" ref={mediaWrapRef}>
          <div className="media-image-container" ref={imageRef}>
            <div className="media-overlay" />
            {show3D && (
              <>
                <div
                  className={`media-3d-backdrop${modelReady ? ' is-ready' : ''}`}
                  aria-hidden="true"
                />
                <div
                  className={`media-3d-layer${modelReady ? ' is-ready' : ''}`}
                  aria-hidden="true"
                >
                  <ModelErrorBoundary onError={handleModelError}>
                    <Suspense fallback={null}>
                      <FoodModelCanvas
                        modelUrl={FOOD_MODEL_URL}
                        reducedMotion={prefersReducedMotion()}
                        enableInteraction={false}
                        compact={compact}
                        onStatus={handleModelStatus}
                      />
                    </Suspense>
                  </ModelErrorBoundary>
                </div>
              </>
            )}
            <span className="media-caption">Signature Aegean Culinary Art</span>
            {modelReady && <span className="media-3d-badge">3D</span>}
          </div>
        </div>
      </div>
    </section>
  );
};
