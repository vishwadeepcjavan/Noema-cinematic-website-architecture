# Phase 7 — Cinematic Visual Audit (Read-Only)

**Project:** NOEMA — Greek Gastrobar, Chicago
**Scope:** Hero impact, section transitions, FoodReveal 3D platter, CinematicFilm storytelling, Atmosphere, Visit closing, desktop/mobile consistency, performance, dead weight.
**Status:** Audit only. No source file has been modified. Phase 6.3 values are treated as protected.

---

## 0. How this was measured

Rendered evidence was collected from the production build (`dist/`) through QA hosts:

- Desktop: 1440×900 iframe scaled 0.55 inside 800×495.
- Mobile: 390×844.
- Frames captured at every section seam and at each of the 5 film scenes.
- Each frame quantified numerically: per-band mean luminance, std-dev (contrast/flatness), edge density, clipping %; plus whole-frame mean RGB, warmth (R−B), saturation.
- DOM/computed-style probes for geometry, filters, fonts, canvas sizing, load timing, and rAF frame pacing.

Because screenshots cannot be visually "read" by the tooling here, **the final aesthetic sign-off is yours.** The numbers below are used only to locate weak/flat/blank areas and to prove load-state defects.

Full frames and scripts: `preview/qa/phase7/`.

---

## 1. Verdict

The site is structurally sound and the Phase 6.3 brightness pass holds. There is **no broken layout, no horizontal scroll, and no measured frame jank** in the QA environment.

The real gaps are not "design" gaps — they are **load-state, consistency, and closing-story gaps**:

1. The hero image does not even begin loading until **~3.06 s** because the preloader gates the whole tree.
2. Atmosphere renders a **near-black opaque canvas for ~3 s** while the 8.4 MB interior model loads.
3. Desktop nav links **snap** while every other scroll affordance is smooth.
4. The film's **scene 3 is cool/neutral** and **scene 5 is very dark + exits into a flat black band**, weakening the warm cinematic grade.
5. **Visit** — the emotional close — has **no actionable reservation/contact info**; its only CTA is "Back to Top".
6. **Fonts are placeholders** (`Times New Roman`, unloaded `Inter`), which undercuts "premium" more than any single visual tweak.
7. ~2.4 MB of **unused GLB** plus several dead source files ship in the bundle.

Fix tiers used below:

- **TIER 0 — Safe surgical:** no layout, spacing, typography, GSAP/ScrollTrigger/Lenis timeline, image/video/GLB replacement, or Phase 6.3 value change.
- **TIER 1 — Needs your approval:** visual/typographic/behavioral change, or new motion.
- **TIER 2 — Needs content/assets from you:** facts, copy, links, fonts.

---

## 2. Findings (prioritized)

### F1 — Hero image starts loading ~3.06 s after first paint  ·  TIER 0
**Evidence:** FCP 212 ms; preloader present until ≈2.8 s; hero `background-image` request `startTime = 3060 ms`, `responseEnd = 3068 ms`. The screen is a static preloader for the entire gap.

**Cause:**
- `src/App.jsx:40-49` — `{!isLoaded && <Preloader/>}` / `{isLoaded && <Layout>…}`. Nothing in the page tree mounts until the preloader's 2.9 s timeline finishes (`src/components/Preloader.jsx:21-27`: 1.2 s + 0.6 s + 0.3 s delay + 0.8 s; 4 s fallback at `:30`). The hero photo is a CSS `background-image` (`src/components/Hero.css:26`), so it is only fetched once `Hero` mounts.

**Fix (no timeline change):**
- Add to `index.html` head: `<link rel="preconnect" href="https://images.unsplash.com" crossorigin>` and `<link rel="preload" as="image" href="…photo-1544148103…?q=80&w=2000&auto=format&fit=crop">` so the hero is warm before mount.
- Optionally warm scene 2–5 images with `fetchpriority="low"` preloads, or leave them lazy.
- Alternative (larger, not recommended now): render `<Layout>` behind the preloader overlay and delay `Hero`'s entrance timeline until `onComplete`. This preserves the reveal but requires touching entrance timing — deferred.

**Expected result:** hero visible immediately when the preloader lifts instead of a 3 s blank/fade-in.

---

### F2 — Atmosphere shows a near-black opaque canvas for ~3 s  ·  TIER 0
**Evidence:** early frame after in-view mount: mean luma **0.067**, flat bands with std **0.001 / 0.006 / 0.013**; after model loads: mean luma **0.28** (≈4× jump), rich edge density. The photo underneath is fully hidden the whole time.

**Cause:**
- `src/features/AtmosphereSection.jsx:75-81` mounts `RestaurantEnvironmentCanvas` the moment the section is within 300 px, with `Suspense fallback={null}` and no ready gate.
- `src/features/three/RestaurantEnvironmentCanvas.jsx:139` `alpha:false`, and `:141` `gl.setClearColor(0x14110c, 1)` — opaque from frame one. The 8.38 MB GLB then takes ~3 s locally.

**Fix (keeps photo visible, keeps exposure 1.26):**
- Add a ready signal from the canvas (after `useGLTF` resolves + one rendered frame + `invalidate()`), then toggle a class.
- `AtmosphereSection.css`: `.atmosphere-3d-layer { opacity: 0; transition: opacity .9s ease; }` and `.atmosphere-3d-layer.is-ready { opacity: 1; }`.
- Because `frameloop="demand"` (`:136`), call `invalidate()` and wait two rAFs before signalling ready.
- This makes the Unsplash interior photo the loading poster and crossfades into the 3D room — no blank band, no model/exposure change.

---

### F3 — Desktop nav links snap; every other scroll is smooth  ·  TIER 0
**Evidence:** clicking a desktop nav link jumps `scrollY 0 → 900` within one 120 ms sample. "Reserve" animates `9 → 486 → 3441 → 5559 → 6756 → 7815 → 7987`. Same page, two different scroll languages.

**Cause:** `src/components/Navigation.jsx:78-81` are native `<a href="#…">`; Reserve (`:85`) and all mobile links (`:103-106`) use the Lenis-aware `goTo` (`:64`).

**Fix:** change `:78-81` to `onClick={(e) => { e.preventDefault(); goTo('experience'); }}` (etc.). No CSS, no layout, no timeline change — it simply aligns desktop with the behavior already shipped on mobile.

---

### F4 — Film scene 3 breaks the warm grade  ·  TIER 1
**Evidence:** scene 3 warmth (R−B) **0.006**, saturation **0.237**, versus **0.068–0.079** warmth on every other scene. It reads cool/neutral in an otherwise amber-brown film.

**Cause:** one shared filter for all scenes — `src/features/CinematicFilm.css:34` (`saturate(.96) contrast(1.04) brightness(1.05) sepia(.07)`) — applied to the cool kitchen frame chosen at `src/features/CinematicFilm.jsx:33`.

**Fix (no image swap):** add a scene-scoped override, e.g.
`.cinematic-film .scene-3 .scene-bg { filter: saturate(1.02) contrast(1.05) brightness(1.04) sepia(0.16) hue-rotate(-6deg); }`
This is a visual grade change, so it needs your approval. It leaves the shared film filter (a Phase 6.3 value) untouched for scenes 1/2/4/5.

---

### F5 — Film scene 5 is too dark and exits into a flat black band  ·  TIER 1
**Evidence:** scene 5 desktop luma **0.135**, mobile ≈**0.09** (lowest in the film). The lower frame is flat `rgb(16,14,11)` with std **0.002** and **0 edge density**. The film→food seam is the same flat field for the bottom ~500 px of the viewport.

**Cause:** scene 5 uses the dim interior photo (`src/features/CinematicFilm.jsx:45`), same shared grade as above; after the 600vh pin ends (`:1` `height:600vh`) the section scrolls out over the food section's `12rem` top padding (`src/features/FoodReveal.css:2`), exposing raw `#100e0b`.

**Fix options (no timeline/spacing change):**
- Scene-5-only lift: `.scene-5 .scene-bg { filter: … brightness(1.14) sepia(0.1); }` (approval).
- Add a bottom exit gradient inside `.pin-container` so the film melts into `#100e0b` instead of stopping on a hard flat band (approval; new decorative layer only).
- Do **not** shorten the pin or trim food padding without a separate layout decision.

---

### F6 — Atmosphere → Visit seam flattens into ~128 px of dead space  ·  TIER 1
**Evidence:** `desktop-seam-atmos-visit` band 1 (y 92–183) mean **0.079**, std **0.000**, edges **0** — a perfectly flat strip between a bright room and the visit content.

**Cause:** `src/features/VisitSection.css:4` top padding `8rem` on a `#161411` field; atmosphere ends at 8094 and Visit content begins well below.

**Fix (approval — this is spacing):** reduce Visit top padding to ~`5rem`, or add a soft top gradient/rule to carry the eye. Both are spacing/visual changes, so they wait for approval.

---

### F7 — Visit closing is static and non-actionable  ·  TIER 1 + TIER 2
**Evidence / cause:** `src/features/VisitSection.jsx:46-55` lists only "Chicago, Illinois" and "For reservations and inquiries, please contact Noema directly." The only CTA is "Back to Top" (`:56-60`). Footer is brand + "Greek Gastrobar · Chicago" (`:67-70`). `src/features/VisitSection.css` is a static image with no ambient motion.

**Why it matters:** this is the last impression and the only conversion point. A premium restaurant close should state **address, hours, phone, email, and a real reservation action**, and should feel alive like the rest of the page.

**Fix (needs your content + approval):**
- Add real address, hours, phone (`tel:`), email (`mailto:`), and a "Reserve a Table" primary action (booking URL or mailto). Replace "Back to Top" as the primary with reserve-first, demote "Back to Top" to a quiet link.
- Optional ambient motion on `.visit-image-inner` (slow scale/parallax consistent with other sections).
- **You must supply the real NAP (name/address/phone), hours, and reservation target.** I will not invent business details.

---

### F8 — Food photo→3D swap pops, and the 3D layer lives inside the parallax transform  ·  TIER 0
**Evidence:** `src/features/FoodReveal.jsx:153` toggles `has-3d` (hard backdrop swap) and `:157` toggles `is-ready`; `.media-image-container` is GSAP-parallaxed (`transform: matrix(1.0818…)` at capture). Canvas backing **846×973** for a displayed **565×649**; `frameloop="always"` on desktop (`src/features/three/FoodModelCanvas.jsx:242`).

**Fix:**
- Crossfade the photo→3D transition with a CSS opacity transition on `.has-3d` (no layout change).
- Keep the 3D layer visually stable under the parallax (counter-scale or move the canvas out of the transformed container) — small structural change, no timeline edit.
- Switch desktop to `frameloop="demand"` + `invalidate()` on OrbitControls change to stop rendering an idle static scene. rAF measured clean (16.66 ms avg, p95 17.1, 0 frames >20 ms), so this is battery/GPU hygiene rather than a jank fix.

---

### F9 — Fonts are placeholders; Inter never loads  ·  TIER 1 + TIER 2
**Evidence:** `document.fonts` is empty. Body computes `Inter, sans-serif` but Inter is never requested; serif computes `"Times New Roman", serif`. `src/styles/global.css:12-13` literally marks serif as `/* Cinematic Placeholder */`.

**Fix (needs approval — typography was out of default scope):**
- Load a free pairing (e.g. **Fraunces** or **Cormorant Garamond** for display + **Inter** for UI) via `<link>` in `index.html`, update `--font-serif` / `--font-sans`, and remove the placeholder comment.
- No paid assets required. This is the single largest "premium" lift available and touches no layout.

---

### F10 — `useLenis` ignores reduced motion  ·  TIER 0
**Cause:** `src/hooks/useLenis.js:9-15` always constructs Lenis with `smoothWheel: true`, while Hero/Film/Food/Visit all honour `prefers-reduced-motion`.

**Fix:** early-return before constructing Lenis when `matchMedia('(prefers-reduced-motion: reduce)').matches`. Accessibility only; no visual change for default users.

---

### F11 — Image reuse across sections is visible  ·  TIER 1 (constraint)
**Evidence:** film scene 1 = hero photo (`CinematicFilm.jsx:21` = `Hero.css:26`); scene 4 = visit photo (`:39`); scene 5 = atmosphere photo (`:45` = `AtmosphereSection.css:26`). So the closing film re-shows the Atmosphere image, then Atmosphere shows it again.

**Constraint:** replacing images is forbidden in this phase. Mitigation without new assets: differentiate reuse with **per-scene grade/crop/zoom** (e.g. scene 5 warmer + tighter crop) so it reads as a callback, not a repeat. Approval required.

---

### F12 — Mobile is a reduced experience (by design, but worth stating)  ·  TIER 1
**Evidence:** Atmosphere 3D is gated by `isSmallScreen()` (`AtmosphereSection.jsx:25`), so mobile shows the photo only. Food 3D **does** mount on mobile (`FoodReveal.jsx:53` only checks WebGL + reduced motion), so mobile still downloads the 5.57 MB platter and the 256 KB Gltf chunk.

**Fix (perf):** consider gating food 3D on small screens / `navigator.connection.saveData` or effective type, falling back to the photo. This keeps mobile light while desktop keeps the signature 3D. Approval (behavior change on mobile).

---

### F13 — Dead code and unused weight  ·  TIER 0
**Evidence:**
- Unused source: `src/App.css` (2.9 KB), `src/assets/hero.png` (13 KB), `src/assets/react.svg` (4 KB), `src/assets/vite.svg` (8.7 KB), `src/features/three/SceneFallbackPoster.jsx` (no importer, no `.three-fallback` CSS), `public/icons.svg` (5 KB; only `favicon.svg` is referenced at `index.html:5`).
- Unused models shipped to `dist/`: `public/assets/models/food/dinner-plate.glb` (18 KB), `public/assets/models/interior/restaurant-interior.glb` (**2.4 MB**).
- `README.md` is still the default Vite template.

**Fix:** move unused files to a `_unused/` archive (or delete after your confirmation), and replace `README.md` with a short project readme. Reduces deploy size by ~2.4 MB with zero visual impact.

---

## 3. Desktop vs mobile consistency

| Area | Desktop | Mobile | Note |
|---|---|---|---|
| Hero | Full-bleed, 112 px title | 56 px title, 390 px wide | Consistent |
| Film | 5 pinned scenes | same 5 scenes | Consistent |
| Food 3D | Canvas + 5.57 MB GLB | Canvas + 5.57 MB GLB | Heavy on mobile (F12) |
| Atmosphere | 3D room (8.38 MB) | Photo only | Intentional gate |
| Visit | 2-col | stacked | Consistent |
| Horizontal scroll | `scrollWidth 1425` vs 1440 | `375` vs 390 | No overflow; clipped as intended |

No layout breakage found. The only consistency defects are behavioral (F3) and load-state (F1/F2).

---

## 4. Performance snapshot

- Total desktop journey transfer ≈ **16.2 MB**.
- Food GLB **5.7 MB** (~68 ms local); interior GLB **8.38 MB** (~3053 ms local); Gltf chunk **256 KB** encoded; main JS **121 KB** encoded; images ≈ **1.53 MB**.
- rAF: food and visit both **16.66 ms avg**, p95 ≈ **17 ms**, **0** frames >20 ms.
- Build emits a >500 KB chunk warning (Gltf + index). Build succeeds.

**Highest-leverage perf fixes:** F2 (fade, perceived), F12 (don't ship 5.57 MB to phones), F13 (drop 2.4 MB), and optionally mesh/Draco compression of the GLBs (asset pipeline, approval — does not replace the models).

---

## 5. Phase 6.3 values that must remain untouched

- `--color-black: #100e0b` (`src/styles/global.css:3`)
- Hero image filter `saturate(.98) contrast(1.04) brightness(1.06) sepia(.05)` (`Hero.css:29`)
- Cinematic shared filter `saturate(.96) contrast(1.04) brightness(1.05) sepia(.07)` (`CinematicFilm.css:34`)
- Visit image `brightness(1.08)`
- Food backdrop `#382f22 / #211c14 / #120e0a`
- FoodModel `toneMappingExposure = 1.31` (`FoodModelCanvas.jsx:249`)
- Restaurant `toneMappingExposure = 1.26` (`RestaurantEnvironmentCanvas.jsx:142`)
- All existing overlay/vignette alphas and the hero/film/visit filter strings

Any proposed fix above that would touch these is explicitly flagged as TIER 1 and will not be applied without approval.

---

## 6. Proposed execution order (after your review)

1. **TIER 0 batch A (load-state):** F1 hero preload, F2 atmosphere crossfade, F3 nav smooth scroll, F10 reduced-motion Lenis.
2. **TIER 0 batch B (hygiene):** F8 food crossfade + demand frameloop, F13 dead assets/README, remove the `console.info` camera log at `RestaurantEnvironmentCanvas.jsx:88`.
3. **TIER 1 (needs approval):** F4 scene-3 grade, F5 scene-5 grade/exit gradient, F6 visit padding, F11 per-scene differentiation, F12 mobile food gating, F7 visit ambient motion.
4. **TIER 2 (needs you):** F7 real NAP/hours/reservation target, F9 webfont choice.

Each batch will be rebuilt and re-measured against these same band/luma/load metrics, and Phase 6.3 protected values will be diff-checked.

---

## 7. What I need from you

1. Approve TIER 0 batch A + B (safe, no design change)?
2. Which TIER 1 items do you want: scene grades, exit gradient, visit padding, per-scene differentiation, mobile food gating?
3. For the Visit close: provide address, hours, phone, email, and the reservation target (booking URL or mailto).
4. Font direction: keep Times, or load Fraunces/Cormorant + Inter (free)?
