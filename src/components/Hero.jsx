import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './Hero.css';

gsap.registerPlugin(ScrollTrigger);

export const Hero = () => {
  const heroRef = useRef(null);
  const imageWrapperRef = useRef(null);
  const titleLine1Ref = useRef(null);
  const titleLine2Ref = useRef(null);
  const subtextRef = useRef(null);
  const scrollIndicatorRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      if (!prefersReducedMotion) {
        // Entrance sequence
        const entranceTl = gsap.timeline({ delay: 0.2 });

        // Clip-path reveal of hero image
        entranceTl.fromTo(
          imageWrapperRef.current,
          { clipPath: 'inset(15% 15% 15% 15% round 12px)', scale: 1.2 },
          { clipPath: 'inset(0% 0% 0% 0% round 0px)', scale: 1.05, duration: 2, ease: 'power4.inOut' }
        );

        // Headline entrance reveal line by line
        entranceTl.fromTo(
          [titleLine1Ref.current, titleLine2Ref.current],
          { y: 80, opacity: 0 },
          { y: 0, opacity: 1, duration: 1.2, stagger: 0.2, ease: 'power3.out' },
          '-=0.8'
        );

        // Subtitle & scroll indicator entrance
        entranceTl.fromTo(
          [subtextRef.current, scrollIndicatorRef.current],
          { y: 30, opacity: 0 },
          { y: 0, opacity: 1, duration: 1, stagger: 0.15, ease: 'power3.out' },
          '-=0.6'
        );

        // ScrollTrigger scrub animation: slow cinematic push-in with lateral drift
        gsap.to(imageWrapperRef.current, {
          scale: 1.25,
          yPercent: 12,
          xPercent: -2,
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });

        // Hero content text parallax upwards on scroll
        gsap.to('.hero-content', {
          yPercent: -35,
          opacity: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: '70% top',
            scrub: true,
          },
        });
      }
    }, heroRef);

    return () => ctx.revert();
  }, []);

  return (
    <section className="hero-container" ref={heroRef}>
      <div className="hero-image-wrapper" ref={imageWrapperRef}>
        <div className="hero-image" />
        <div className="video-overlay" />
      </div>
      <div className="hero-content">
        <div className="hero-title-mask">
          <span className="hero-title-line" ref={titleLine1Ref}>THE SOUL OF</span>
        </div>
        <div className="hero-title-mask">
          <span className="hero-title-line gold-accent" ref={titleLine2Ref}>THE AEGEAN</span>
        </div>
        <p className="hero-subtext" ref={subtextRef}>
          A celebration of Greek flavours, culture and connection in the heart of Chicago.
        </p>
      </div>
      <div className="hero-scroll-indicator" ref={scrollIndicatorRef}>
        <span className="scroll-text">SCROLL TO DISCOVER</span>
        <div className="scroll-line">
          <div className="scroll-line-inner" />
        </div>
      </div>
    </section>
  );
};
