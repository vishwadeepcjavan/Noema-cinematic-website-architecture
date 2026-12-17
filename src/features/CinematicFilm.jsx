import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './CinematicFilm.css';

gsap.registerPlugin(ScrollTrigger);

export const CinematicFilm = () => {
  const containerRef = useRef(null);
  const pinRef = useRef(null);
  const slidesRef = useRef([]);
  const bgRefs = useRef([]);
  const contentRefs = useRef([]);
  const [activeScene, setActiveScene] = useState(0);

  const sceneData = [
    { 
      num: '01',
      title: "THE ELEMENTS", 
      subtitle: "Sun-drenched ingredients, gathered at their peak.",
      img: 'https://images.unsplash.com/photo-1606787366850-de6330128bfc' 
    },
    { 
      num: '02',
      title: "THE CRAFT", 
      subtitle: "A delicate choreography of heat, patience, and instinct.",
      img: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d' 
    },
    { 
      num: '03',
      title: "THE PLATE", 
      subtitle: "Artistry composed in texture, color, and aroma.",
      img: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0' 
    },
    { 
      num: '04',
      title: "THE GATHERING", 
      subtitle: "Moments shared. Memories made. The soul of philoxenia.",
      img: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4' 
    },
  ];

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        // Respect reduced motion: show scenes in a simple stacked layout
        slidesRef.current.forEach((slide, i) => {
          gsap.set(slide, { clearProps: 'all' });
          slide.style.position = 'relative';
          slide.style.clipPath = 'none';
          slide.style.opacity = '1';
          slide.style.height = '72vh';
          slide.style.inset = 'auto';
          if (bgRefs.current[i]) {
            gsap.set(bgRefs.current[i], { clearProps: 'transform' });
            bgRefs.current[i].style.transform = 'none';
          }
          if (contentRefs.current[i]) {
            contentRefs.current[i].style.opacity = '1';
            contentRefs.current[i].style.transform = 'none';
            const h2 = contentRefs.current[i].querySelector('.title-mask h2');
            const meta = contentRefs.current[i].querySelector('.scene-meta');
            const sub = contentRefs.current[i].querySelector('.scene-subtitle');
            if (h2) h2.style.transform = 'none';
            if (meta) { meta.style.opacity = '1'; meta.style.transform = 'none'; }
            if (sub) { sub.style.opacity = '1'; sub.style.transform = 'none'; }
          }
        });
        if (pinRef.current) {
          pinRef.current.style.height = 'auto';
          pinRef.current.style.overflow = 'visible';
        }
        if (containerRef.current) {
          containerRef.current.style.height = 'auto';
        }
        const progress = containerRef.current?.querySelector('.film-progress');
        if (progress) progress.style.display = 'none';
      }

      const totalScenes = sceneData.length;
      
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top top',
          end: `+=${totalScenes * 100}%`,
          pin: pinRef.current,
          scrub: 1.2,
          anticipatePin: 1,
          onUpdate: (self) => {
            // Calculate active scene based on progress
            const progress = self.progress;
            const index = Math.min(
              totalScenes - 1,
              Math.floor(progress * totalScenes)
            );
            setActiveScene(index);
          },
        }
      });

      // Set initial states for the four remaining scenes.
      slidesRef.current.forEach((slide, i) => {
        gsap.set(slide, { zIndex: 10 + i, clipPath: 'inset(100% 0% 0% 0%)', opacity: 1 });
        gsap.set(contentRefs.current[i], { opacity: 0, y: 60 });
        // Alternate starting positions for camera drift variety.
        const xStart = i % 2 === 0 ? -3 : 3;
        const yStart = i % 3 === 0 ? 2 : -1;
        gsap.set(bgRefs.current[i], { scale: 1.22, xPercent: xStart, yPercent: yStart });
        gsap.set(contentRefs.current[i].querySelector('.title-mask h2'), { yPercent: 110 });
        gsap.set(
          [
            contentRefs.current[i].querySelector('.scene-meta'),
            contentRefs.current[i].querySelector('.scene-subtitle'),
          ],
          { opacity: 0, y: 20 }
        );
      });

      // The film section enters the viewport one screen before its pinned
      // timeline starts. Reveal scene 1 during that approach so the black pin
      // container is never seen with every scene still clipped away.
      const approachTl = gsap.timeline({
        scrollTrigger: {
          trigger: containerRef.current,
          start: 'top bottom',
          end: 'top top',
          scrub: true,
        },
      });

      approachTl.to(slidesRef.current[0], { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'none' }, 0);
      approachTl.to(contentRefs.current[0], { opacity: 1, y: 0, duration: 1, ease: 'none' }, 0);
      approachTl.to(contentRefs.current[0].querySelector('.scene-meta'), { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 0.2);
      approachTl.to(contentRefs.current[0].querySelector('.title-mask h2'), { yPercent: 0, duration: 0.7, ease: 'power3.out' }, 0.25);
      approachTl.to(contentRefs.current[0].querySelector('.scene-subtitle'), { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 0.4);

      // Timing map (absolute positions for reliable scrub choreography)
      const t = {
        s1Start: 0,
        s2Start: 1.4,
        s3Start: 3.0,
        s4Start: 4.6,
      };

      // Scene 1: THE ELEMENTS — its reveal completes during the approach;
      // the pinned timeline continues the camera move and graceful exit.
      tl.to(bgRefs.current[0], { scale: 1.08, xPercent: 2.5, yPercent: -0.5, duration: 1.5, ease: 'none' }, t.s1Start);
      tl.to(bgRefs.current[0], { scale: 1.02, xPercent: 4.5, yPercent: -1.5, duration: 1.0, ease: 'none' }, t.s1Start + 1.0);

      // Transition 1 -> 2
      tl.to(contentRefs.current[0], { y: -40, opacity: 0, duration: 0.45, ease: 'power2.in' }, t.s2Start - 0.1);
      tl.to(slidesRef.current[0], { opacity: 0.25, scale: 0.985, duration: 1.0, ease: 'power2.inOut' }, t.s2Start);

      // Scene 2: THE CRAFT — side reveal + pull-out.
      tl.fromTo(slidesRef.current[1], { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.0, ease: 'power3.inOut' }, t.s2Start);
      tl.fromTo(bgRefs.current[1], { scale: 1.26, xPercent: -3, yPercent: 1 }, { scale: 1.08, xPercent: 1.5, yPercent: -0.5, duration: 1.5, ease: 'none' }, t.s2Start);
      tl.to(contentRefs.current[1], { opacity: 1, y: 0, duration: 0.1 }, t.s2Start);
      tl.fromTo(contentRefs.current[1].querySelector('.scene-meta'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }, t.s2Start + 0.25);
      tl.fromTo(contentRefs.current[1].querySelector('.title-mask h2'), { yPercent: 115 }, { yPercent: 0, duration: 0.85, ease: 'power3.out' }, t.s2Start + 0.25);
      tl.fromTo(contentRefs.current[1].querySelector('.scene-subtitle'), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, t.s2Start + 0.55);
      tl.to(bgRefs.current[1], { scale: 1.0, xPercent: 3.5, yPercent: -2, duration: 1.1, ease: 'none' }, t.s2Start + 1.0);

      // Transition 2 -> 3
      tl.to(contentRefs.current[1], { y: -40, opacity: 0, duration: 0.45, ease: 'power2.in' }, t.s3Start - 0.1);
      tl.to(slidesRef.current[1], { opacity: 0.25, scale: 0.985, duration: 1.0, ease: 'power2.inOut' }, t.s3Start);

      // Scene 3: THE PLATE — horizontal reveal + slow push-in.
      tl.fromTo(slidesRef.current[2], { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power3.inOut' }, t.s3Start);
      tl.fromTo(bgRefs.current[2], { scale: 1.1, xPercent: 2, yPercent: 1.5 }, { scale: 1.2, xPercent: -1.5, yPercent: -1, duration: 1.6, ease: 'none' }, t.s3Start);
      tl.to(contentRefs.current[2], { opacity: 1, y: 0, duration: 0.1 }, t.s3Start);
      tl.fromTo(contentRefs.current[2].querySelector('.scene-meta'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }, t.s3Start + 0.3);
      tl.fromTo(contentRefs.current[2].querySelector('.title-mask h2'), { yPercent: 115 }, { yPercent: 0, duration: 0.85, ease: 'power3.out' }, t.s3Start + 0.3);
      tl.fromTo(contentRefs.current[2].querySelector('.scene-subtitle'), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, t.s3Start + 0.6);
      tl.to(bgRefs.current[2], { scale: 1.26, xPercent: -3.5, yPercent: -2, duration: 1.0, ease: 'none' }, t.s3Start + 1.0);

      // Transition 3 -> 4
      tl.to(contentRefs.current[2], { y: -40, opacity: 0, duration: 0.45, ease: 'power2.in' }, t.s4Start - 0.1);
      tl.to(slidesRef.current[2], { opacity: 0.3, scale: 0.985, duration: 1.0, ease: 'power2.inOut' }, t.s4Start);

      // Scene 4: THE GATHERING — soft rise reveal + settle.
      tl.to(slidesRef.current[3], { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.0, ease: 'power2.inOut' }, t.s4Start);
      tl.fromTo(bgRefs.current[3], { scale: 1.2, xPercent: -2, yPercent: 2 }, { scale: 1.06, xPercent: 0.5, yPercent: 0, duration: 1.8, ease: 'none' }, t.s4Start);
      tl.to(contentRefs.current[3], { opacity: 1, y: 0, duration: 0.1 }, t.s4Start);
      tl.fromTo(contentRefs.current[3].querySelector('.scene-meta'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }, t.s4Start + 0.3);
      tl.fromTo(contentRefs.current[3].querySelector('.title-mask h2'), { yPercent: 115 }, { yPercent: 0, duration: 0.9, ease: 'power3.out' }, t.s4Start + 0.3);
      tl.fromTo(contentRefs.current[3].querySelector('.scene-subtitle'), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, t.s4Start + 0.6);
      tl.to(bgRefs.current[3], { scale: 1.0, xPercent: 1.5, yPercent: -1, duration: 1.0, ease: 'none' }, t.s4Start + 1.1);

    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <section className="cinematic-film" ref={containerRef} id="experience">
      <div className="pin-container" ref={pinRef}>
        <div className="film-grain" aria-hidden="true" />

        {/* Phase 7 (F5): decorative exit gradient — melts the closing scene into
            the page black so the film/food seam is not a hard edge. Purely
            visual; no timeline or layout participation. */}
        <div className={`film-exit${activeScene === 3 ? ' is-visible' : ''}`} aria-hidden="true" />

        <div className="film-progress" aria-hidden="true">
          {sceneData.map((_, i) => (
            <div 
              key={i} 
              className={`film-progress-dot ${activeScene === i ? 'active' : ''}`} 
            />
          ))}
        </div>

        {sceneData.map((scene, i) => (
          <div 
            key={i} 
            className={`film-scene scene-${i + 1}`} 
            ref={el => { slidesRef.current[i] = el; }}
          >
            <div
              className="scene-bg"
              ref={el => { bgRefs.current[i] = el; }}
              style={{ backgroundImage: `url(${scene.img}?q=80&w=2000&auto=format&fit=crop)` }}
            />
            <div className="scene-overlay" />
            <div className="scene-vignette" />
            <div className="scene-content" ref={el => { contentRefs.current[i] = el; }}>
              <span className="scene-meta">{scene.num} / NOEMA</span>
              <div className="title-mask">
                <h2>{scene.title}</h2>
              </div>
              <p className="scene-subtitle">{scene.subtitle}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
