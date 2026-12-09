# Lit Room intro for akshajshrotri.com: design

## Intent

The landing experience for akshajshrotri.com. A visitor arrives outside a softly lit room with
**"Akshaj"** shown over the scene. The camera then glides into the desk monitor, which is showing the
real portfolio, and the monitor fades into the normal site. It should feel like walking up to the
desk and sitting down at the computer. The portfolio itself (`src/App.jsx`) stays as it is. The intro
is a doorway into it and must never get in its way.

## Goals

- Opening shot: the room from outside, with "Akshaj" prominent over it.
- After a short beat, or on click, tap, scroll or key press, the camera eases into the monitor until
  the screen fills the viewport.
- The monitor shows the portfolio, then crossfades into the real DOM, which is scrollable, clickable
  and accessible.
- A "Skip intro" control that is always visible and keyboard reachable.
- `prefers-reduced-motion: reduce` means no intro at all: the portfolio shows immediately.
- Works on phones, iPhone included (approach B below).
- None of the "Lit Room" demo is left: no tabs (Lamps, Type, Style, Film, Inspect), no demo script,
  no "What is this?" link to claude.ai, no "Drag the room" hint, no "Lit Room" title or text.

## Non-goals

- Rebuilding or restyling the portfolio. `App.jsx` gets at most a small `embedded` prop (see below).
- Routing changes, deployment, or commits unless asked.

## Anti-goals (would count as failure even if it technically works)

- The portfolio becomes slow to reach: a heavy main bundle, or a broken or black screen while the
  7.8 MB of scene data loads.
- Visitors on a browser the scene can't handle get stuck. Every failure path must end on the portfolio.
- Two copies of the portfolio in the accessibility tree, or duplicate `id`s that break the live page.

## Constraints found in the source (`~/Downloads/Lit Room (Copy).html`)

- About 4,400 lines of hand-written **WebGL2**, not three.js. Its parts: a geometry kit (`window.LR`),
  baked light data (`window.LR_DATA`, around 5.3 MB of base64 WebP), a demo-page script, and the runtime.
- The monitor shows live HTML through **HTML-in-Canvas** (`<canvas content="drawable">`,
  `texElementSubImage2D`, `updateElementGeometry`), which only Chrome/Edge 157+ have. Safari, every iOS
  browser and Firefox don't. The local Chrome is 158.
- The room is **relit from the monitor picture**, so the screen content colours the room. A white
  (light-theme) portfolio lights the room brighter than the dark theme does. That is expected.
- The camera is yaw/pitch/dist orbiting a target near the screen. It also supports an explicit
  `cam.eye` / `cam.look`, and the screen frame is known (`scene.screen` o/u/v, `scrC`, `scrN`).
- About 2 MB is a poster for the "unsupported" page and about 145 KB is demo fonts. Neither is needed.

## Approaches

- **A. Live monitor only.** Browsers without HTML-in-Canvas skip the intro. Simplest, but most phone
  visitors (every iPhone) would never see the room.
- **B. Room everywhere (chosen by Akshaj).** Where HTML-in-Canvas exists, the monitor renders the live
  portfolio DOM. Everywhere else that has WebGL2, the monitor gets a **snapshot image** of the
  portfolio instead, and the zoom and fade are identical. The cost is keeping the snapshot current,
  which an `npm run snapshot` script handles.
- Rejected: rebuilding the scene in three.js. That rewrites lighting that already works, for no
  visible gain.

## Design

### Where the code goes

```
src/intro/
  Intro.jsx            React overlay: mounts the canvas, name, skip button; owns the phase state
  intro.css
  scene/
    geometry.js        the LR geometry kit, as an ES module (export, not window globals)
    runtime.js         the WebGL runtime, as createScene({ canvas, page, source, onReady }) → controller
    pageSource.js      'live' (HTML-in-Canvas) or 'image' (snapshot) texture source
public/intro/
  light/manifest.json + *.webp    baked light data split out of LR_DATA, fetched on demand
  snapshot-{light,dark}-{desktop,mobile}.jpg   portfolio pictures: 1280x720 @2x and 390x844 @3x
scripts/snapshot.mjs    regenerates the snapshots (playwright-core driving the installed Chrome)
```

`src/intro/` is loaded with dynamic `import()`, so the portfolio's main bundle doesn't grow. The light
data is fetched from `public/` and does not live in JS.

### Page structure

`main.jsx` renders `<App />` as it does today, plus a sibling `<Intro />`. The real portfolio is in the
DOM from the first frame (good for SEO and screen readers). While the intro runs, the portfolio is
covered by a fixed overlay and marked `inert`. When the intro ends, the overlay fades out and unmounts,
and `inert` is removed.

### Monitor content

- **Live path:** `#page` (1280×720, inside the canvas) renders `<App embedded />` through a React
  portal, with `aria-hidden` and `inert`. `embedded` skips App's window-level effects (cursor blob,
  theme writes to `localStorage`) and the duplicate `id`s. That is the only change to App.
- **Image path:** the runtime places the snapshot matching the theme and form factor into the same
  visible region (composited on a 2D canvas), then uploads it with `texImage2D` into
  the same `pageTex`. It skips the geometry/calibration steps, which only exist for hit-testing live DOM.
- Path selection: feature-probe for `texElementSubImage2D`/`texElementImage2D`. No WebGL2 or a runtime
  error means skip straight to the portfolio. `?intro=image` forces the image path for testing.

### Sequence

1. **Loading:** black overlay with "Akshaj" fading in and the Skip button. The scene loads behind it.
   If it isn't ready within about 6 s, the overlay fades to the portfolio.
2. **Overview:** the room fades in at the existing HOME framing, with a slow drift (the existing glide,
   shortened). "Akshaj" sits large over the scene, with a small "click or scroll to enter" below it.
3. **Zoom:** after about 2.5 s, or on the first click, tap, wheel, swipe or key press, "Akshaj" fades
   out and the camera eases (about 2.2 s, ease-in-out) from its current pose to a pose on the screen
   normal looking at `scrC`. That pose is at the distance where the screen covers the viewport.
   *Changed during the build:* the design first said fill width in portrait. Instead, the monitor's copy
   of the site is laid out at the visitor's real viewport size and scaled into exactly the part of the
   screen that stays visible after a cover zoom (`screenRegion` in `support.js`). The last frame then
   lines up pixel for pixel with the real page on every viewport, and phones see their own mobile
   layout on the monitor.
4. **Handoff:** a short hold, then the overlay crossfades (about 600 ms) to the real DOM at scroll top.
   The scene is disposed: the WebGL context is lost and listeners are removed.

Skip at any point jumps to step 4 with a quick fade. Reduced motion means `<Intro />` renders nothing.

### Mobile

The same flow, driven by tap and swipe. Device pixel ratio is capped (around 1.5) and the light data is
loaded at the existing atlas size. If the frame rate during the overview is clearly unusable, the
intro skips to the portfolio rather than stuttering.

### Removed from the source

Demo tabs and screens, Inspect probe, the self-typing demo, the `Unsupported` gate and its poster,
`#what` link, `#hint`, demo fonts, `?test`/`?cam`/`?eye` hooks, user orbit/drag/wheel/dblclick controls.

## Calls made by Claude (correct any of these)

- Show "Akshaj" as written, in the site's existing font, with a quiet "click or scroll to enter" under it.
- The intro plays once per browser session (`sessionStorage`). Reloads in the same session go straight
  to the portfolio, and `?intro` forces it to play.
- About 6 s load timeout, about 2.5 s overview beat, about 2.2 s zoom, about 600 ms crossfade.
- The snapshot script uses `playwright-core` (dev dependency only) with the installed Chrome, so there
  is no browser download. Snapshots are committed to `public/intro/`.
- The original 7.8 MB HTML is not copied into the repo. Only the extracted pieces are.

## Left to the builder

The exact easing curves, the overlay typography details, and how the source's IIFEs are split into
modules (as long as behaviour matches).

## Verification

Run `npm run dev`, then:
1. Chrome, live path: name shows, auto zoom and click-to-zoom both work, the monitor shows the live
   portfolio, the crossfade lands on a scrollable, clickable page.
2. `?intro=image`: the same flow with the snapshot.
3. Reduced motion (emulated): the portfolio appears immediately, with no canvas.
4. Mobile emulation (iPhone viewport, touch): tap or auto zoom, fill-width framing, ends on the
   portfolio.
5. Skip works at every phase. The console has no errors. `npm run build` and `npm run lint` pass.

## Change after first review (2026-12-09)

Akshaj wanted to explore the room. In the overview, dragging turns the camera and the wheel moves it
closer or further (the original scene's limits). Only a click or tap on the monitor's screen (ray hit
test against the screen rectangle; the cursor becomes a pointer over it) or Enter starts the zoom.
Clicks anywhere else do nothing. With no input, the camera goes in by itself 15 s after the room
appears. While the visitor is exploring, the name dims to 35%.
