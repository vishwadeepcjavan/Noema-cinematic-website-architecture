# NOEMA — Greek Gastrobar, Chicago

A cinematic single-page website for NOEMA, featuring scroll-driven storytelling, a photogrammetry food platter, a 3D restaurant interior, and an editorial closing experience.

## Tech Stack

- React 19 + Vite
- GSAP + ScrollTrigger
- Lenis Smooth Scrolling
- Three.js
- React Three Fiber + Drei

## Getting Started

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Website Sections

1. Hero
2. Experience — Cinematic Film
3. Craft — Food Showcase
4. Atmosphere — Restaurant Interior
5. Visit — Reservations and Footer

## Project Structure

- `src/components/` — Navigation, Hero, Preloader and Layout
- `src/features/` — Cinematic sections and interactive experiences
- `src/features/three/` — 3D scenes and rendering utilities
- `src/hooks/` — Smooth scrolling
- `src/styles/` — Global styles
- `public/assets/models/` — 3D model assets

## Accessibility

The website respects `prefers-reduced-motion` and uses responsive fallbacks for resource-intensive 3D experiences.

## 3D Asset Attribution

- Souvlaki Greek Platter — CC BY 4.0
- Fine Dining Restaurant Interior — CC0 1.0 (Innerscene)
