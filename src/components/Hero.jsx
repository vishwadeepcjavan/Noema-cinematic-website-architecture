import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './Hero.css';

gsap.registerPlugin(ScrollTrigger);

export const Hero = () => {
  const heroRef = useRef(null);
  const imageWrapperRef = useRef(null);
  const heroVideoRef = useRef(null);
  const titleLine1Ref = useRef(null);
  const titleLine2Ref = useRef(null);
  const subtextRef = useRef(null);
  const scrollIndicatorRef = useRef(null);
  const originContentRef = useRef(null);
  const originMetaRef = useRef(null);
  const originTitleRef = useRef(null);
  const originSubtitleRef = useRef(null);
  const heroExitRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const video = heroVideoRef.current;
    const scrub = { progress: 0 };
    let metadataReady = false;
    let seekFrame = 0;
    let lastAppliedTime = -1;

    // The source is 24fps, so half a frame is the smallest seek worth making.
    const SEEK_EPSILON = 1 / 48;

    const videoDuration = () =>
      video && Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;

    // Seeking is coalesced into one frame so fast scrolling does not queue
    // redundant currentTime updates. Endpoints bypass the epsilon to land on
    // the exact first and final frames.
    const applySeek = () => {
      seekFrame = 0;
      if (!video || !metadataReady) return;
      const duration = videoDuration();
      if (!duration) return;
      const progress = Math.max(0, Math.min(1, scrub.progress));
      const atStart = progress === 0;
      const atEnd = progress === 1;
      const time = atStart ? 0 : atEnd ? duration : progress * duration;
      if (time === lastAppliedTime) return;
      if (!atStart && !atEnd && Math.abs(time - lastAppliedTime) < SEEK_EPSILON) return;
      try {
        video.currentTime = time;
        lastAppliedTime = time;
      } catch {
        // Transient seek errors are ignored; the next scroll update retries.
      }
    };

    const queueSeek = () => {
      if (seekFrame) return;
      seekFrame = requestAnimationFrame(applySeek);
    };

    const onMetadata = () => {
      metadataReady = true;
      queueSeek();
    };

    if (video) {
      // The frame is controlled only by scroll; never let playback run freely.
      video.pause();
      if (video.readyState >= 1 && videoDuration() > 0) {
        metadataReady = true;
        queueSeek();
      } else {
        video.addEventListener('loadedmetadata', onMetadata, { once: true });
      }
    }

    const ctx = gsap.context(() => {
      if (!prefersReducedMotion) {
        // Entrance sequence
        const entranceTl = gsap.timeline({ delay: 0.2 });

        // Clip-path reveal of the cinematic stage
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

        // Subtitle & scroll indicator entrance (children only, so the
        // scroll-scrubbed container fade below owns the indicator's opacity).
        entranceTl.fromTo(
          [
            subtextRef.current,
            scrollIndicatorRef.current.querySelector('.scroll-text'),
            scrollIndicatorRef.current.querySelector('.scroll-line'),
          ],
          { y: 30, opacity: 0 },
          { y: 0, opacity: 1, duration: 1, stagger: 0.15, ease: 'power3.out' },
          '-=0.6'
        );

        // One continuous visual push-in behind both narrative phases.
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

        // Opening content clears the frame before the Origin story arrives.
        gsap.to('.hero-content', {
          yPercent: -35,
          opacity: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: '22% top',
            scrub: true,
          },
        });

        gsap.to(scrollIndicatorRef.current, {
          opacity: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: '15% top',
            scrub: true,
          },
        });

        // Origin is a second beat of the same section, not another section.
        gsap.set(originContentRef.current, { opacity: 0 });
        gsap.set(originTitleRef.current, { yPercent: 110 });
        gsap.set([originMetaRef.current, originSubtitleRef.current], { opacity: 0, y: 20 });

        const originTl = gsap.timeline({
          scrollTrigger: {
            trigger: heroRef.current,
            start: '22% top',
            end: '48% top',
            scrub: true,
          },
        });

        originTl.to(originContentRef.current, { opacity: 1, duration: 0.4 }, 0);
        originTl.to(originMetaRef.current, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.1);
        originTl.to(originTitleRef.current, { yPercent: 0, duration: 0.8, ease: 'power3.out' }, 0.15);
        originTl.to(originSubtitleRef.current, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 0.4);

        // Intentional dissolve into the next section's #100e0b background.
        gsap.to(heroExitRef.current, {
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: '48% top',
            end: '62% top',
            scrub: true,
          },
        });
      }

      // The single video frame is driven only by scroll position. A smoothed
      // scrub tween makes fast wheel/touch jumps settle into continuous frame
      // changes instead of hard cuts. "bottom bottom" ends when the sticky
      // stage reaches the end of its scrollable range.
      const isTouchLike = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
      gsap.to(scrub, {
        progress: 1,
        ease: 'none',
        onUpdate: queueSeek,
        scrollTrigger: {
          trigger: heroRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: isTouchLike ? 0.8 : 0.5,
          onRefresh: queueSeek,
        },
      });
    }, heroRef);

    return () => {
      ctx.revert();
      if (seekFrame) cancelAnimationFrame(seekFrame);
      if (video) {
        video.removeEventListener('loadedmetadata', onMetadata);
        video.pause();
      }
    };
  }, []);

  return (
    <section className="hero-container" ref={heroRef}>
      <div className="hero-stage">
        <div className="hero-image-wrapper" ref={imageWrapperRef}>
          <div className="hero-image" />
          <video
            ref={heroVideoRef}
            className="hero-video"
            src="/video/noema-origin.mp4"
            poster="https://images.unsplash.com/photo-1544148103-0773bf10d330?q=80&w=2000&auto=format&fit=crop"
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
          />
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

        <div className="hero-origin-content" ref={originContentRef}>
          <span className="hero-origin-meta" ref={originMetaRef}>01 / NOEMA</span>
          <div className="hero-origin-title-mask">
            <h2 className="hero-origin-title" ref={originTitleRef}>THE ORIGIN</h2>
          </div>
          <p className="hero-origin-subtitle" ref={originSubtitleRef}>
            Where fire, earth, and sea converge in timeless tradition.
          </p>
        </div>

        <div className="hero-scroll-indicator" ref={scrollIndicatorRef}>
          <span className="scroll-text">SCROLL TO DISCOVER</span>
          <div className="scroll-line">
            <div className="scroll-line-inner" />
          </div>
        </div>

        <div className="hero-exit" ref={heroExitRef} aria-hidden="true" />
      </div>
    </section>
  );
};
