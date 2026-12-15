<<<<<<< HEAD
# NOEMA — Greek Gastrobar, Chicago

A cinematic single-page site for NOEMA: a scroll-driven film, a photogrammetry platter, a
3D restaurant interior, and a warm editorial closing — built with React, GSAP/ScrollTrigger,
Lenis, and React Three Fiber.

## Stack

- **React 19** + **Vite**
- **GSAP / ScrollTrigger** for the pinned film and reveal timelines
- **Lenis** for smooth scrolling (disabled automatically under `prefers-reduced-motion`)
- **Three.js / React Three Fiber / drei** for the food platter and interior scenes

## Scripts

```bash
npm install
npm run dev      # local dev server
npm run build    # production build to dist/
npm run preview  # serve the production build
```

## Structure

```
src/
  App.jsx                  preloader gate + section order
  components/              Navigation, Hero, Preloader, Layout, Button
  features/
    CinematicFilm.*        5-scene pinned film (#experience)
    FoodReveal.*           food story + 3D platter (#craft)
    AtmosphereSection.*    interior scene (#atmosphere)
    VisitSection.*         closing + footer (#visit)
    three/                 R3F canvases, GLTF helpers, lazy-mount hook
  hooks/useLenis.js        smooth scroll + ScrollTrigger sync
  styles/global.css        palette, type tokens, buttons
public/
  assets/models/           GLB models (see attribution below)
```

Section order is fixed: Hero → Experience (film) → Craft (food) → Atmosphere → Visit.

## 3D assets

- `souvlaki_greek_platter.glb` — photogrammetry scan, **CC BY 4.0**.
- `fine-dining-restaurant-interior.glb` — interior scene, **CC0 1.0** (Innerscene).

The site never modifies the GLB files on disk; material tuning happens at runtime.

## Accessibility

Motion respects `prefers-reduced-motion`: entrance timelines are skipped, Lenis falls back to
native scrolling, and 3D interaction is disabled while fallback imagery remains available.

Heavy 3D is desktop-only: the food platter is skipped on small screens, when the browser reports
`saveData`, or on slow connections, and the Atmosphere interior is skipped on small screens. Those
sections keep their static photography.
=======
"# Noema-cinematic-website-architecture" 
>>>>>>> 14742bd4a3959832bff3119e945064385dedb82b
