import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import App from '../App.jsx';
import { supportsLivePage, markIntroSeen, screenRegion } from './support.js';
import './intro.css';

const LOOK_AROUND_MS = 15000;  // time to look around the room before the camera moves in on its own
const ZOOM_MS = 2200;          // camera move into the screen
const HOLD_MS = 250;           // pause on the full-screen monitor before the crossfade
const FADE_MS = 700;           // crossfade from monitor to the real page
const SKIP_FADE_MS = 350;
const LOAD_TIMEOUT_MS = 8000;  // give up and show the portfolio if the room is not ready by then

const BASE = import.meta.env.BASE_URL;
const MOBILE_MAX = 767;        // matches the site's mobile breakpoint; picks the mobile snapshot

// Snapshot pictures (see scripts/snapshot.mjs), taken at these viewport sizes.
function pickSnapshot(theme) {
  const mobile = window.innerWidth <= MOBILE_MAX;
  return {
    url: `${BASE}intro/snapshot-${theme}-${mobile ? 'mobile' : 'desktop'}.jpg`,
    cssWidth: mobile ? 390 : 1280,
    cssHeight: mobile ? 844 : 720,
    background: theme === 'dark' ? '#0a0a0a' : '#fafafa',
  };
}

/**
 * Full-screen intro: the lit room with the name over it, a camera move into the monitor,
 * then a crossfade to the real portfolio rendered underneath. Calls onDone when it is gone.
 */
// eslint-disable-next-line react/prop-types
export default function Intro({ onDone }) {
  const hostRef = useRef(null);
  const skipRef = useRef(() => {});
  const [phase, setPhase] = useState('loading');   // loading | overview | zooming | leaving
  const [fast, setFast] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exploring, setExploring] = useState(false);
  const [pageEl, setPageEl] = useState(null);

  useEffect(() => {
    const host = hostRef.current;
    const root = document.documentElement;
    let cancelled = false, finished = false, ready = false, wantZoom = false, zoomStarted = false;
    let scene = null;
    const timers = [];
    const later = (ms, fn) => { timers.push(setTimeout(fn, ms)); };

    root.classList.add('intro-active');
    window.scrollTo(0, 0);

    const q = new URLSearchParams(window.location.search);
    const mode = q.get('intro') !== 'image' && supportsLivePage() ? 'live' : 'image';
    let theme = 'light';
    try { if (localStorage.getItem('theme') === 'dark') theme = 'dark'; } catch { /* storage blocked */ }

    // the canvas is made here rather than in JSX so that every mount gets a fresh WebGL context
    const canvas = document.createElement('canvas');
    canvas.className = 'intro-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    let page = null, view = null, placeView = null;
    if (mode === 'live') {
      // HTML-in-Canvas: the page element is laid out inside the canvas and drawn onto the monitor
      canvas.setAttribute('layoutsubtree', '');
      canvas.setAttribute('content', 'drawable');
      page = document.createElement('div');
      page.className = 'intro-page';
      page.setAttribute('drawable', '');
      page.setAttribute('inert', '');
      page.setAttribute('aria-hidden', 'true');
      // the site is laid out at the real viewport size and scaled into the part of the screen that is
      // still visible when the zoom ends, so the last frame lines up with the real page underneath
      view = document.createElement('div');
      view.className = 'intro-page-view';
      page.appendChild(view);
      placeView = () => {
        const vw = window.innerWidth, vh = window.innerHeight, r = screenRegion(vw, vh);
        Object.assign(view.style, {
          width: `${vw}px`, height: `${vh}px`, left: `${r.rx}px`, top: `${r.ry}px`, transform: `scale(${r.k})`,
        });
      };
      placeView();
      window.addEventListener('resize', placeView);
      canvas.appendChild(page);
    }
    host.prepend(canvas);
    setPageEl(view);

    const finish = (quick) => {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      markIntroSeen();
      root.classList.remove('intro-active');
      window.scrollTo(0, 0);
      setFast(quick);
      setPhase('leaving');
      later(quick ? SKIP_FADE_MS : FADE_MS, () => {
        if (scene) scene.dispose();
        onDone();
      });
    };
    skipRef.current = () => finish(true);

    const zoom = () => {
      if (finished || zoomStarted) return;
      if (!ready) { wantZoom = true; return; }
      zoomStarted = true;
      setPhase('zooming');
      scene.zoomIn(ZOOM_MS).then(() => { if (!cancelled) later(HOLD_MS, () => finish(false)); });
    };

    // the room handles looking around and clicks on the screen itself; from the keyboard,
    // Enter goes in and Escape skips (other keys just press the keys on the desk keyboard)
    const onKey = (e) => {
      if (e.key === 'Escape') { finish(true); return; }
      if (e.key === 'Enter' && !(e.target instanceof Element && e.target.closest('.intro-skip'))) { e.preventDefault(); zoom(); }
    };
    // the page underneath must not scroll while the room has the wheel
    const onWheel = (e) => e.preventDefault();
    window.addEventListener('keydown', onKey);
    host.addEventListener('wheel', onWheel, { passive: false });

    import('./scene/runtime.js')
      .then(({ createScene }) => {
        if (cancelled) return null;
        scene = createScene({
          canvas,
          page,
          mode,
          snapshot: pickSnapshot(theme),
          lightBase: `${BASE}intro/light/`,
          onProgress: (f) => { if (!cancelled) setProgress(f); },
          onError: (e) => { if (!cancelled) { console.warn('[intro] stopped:', e); finish(true); } },
          onScreenClick: () => zoom(),
          onInteract: () => { if (!cancelled) setExploring(true); },
        });
        return new Promise((resolve, reject) => {
          later(LOAD_TIMEOUT_MS, () => reject(new Error('room took too long to load')));
          scene.ready.then(resolve, reject);
        });
      })
      .then(() => {
        if (cancelled || finished) return;
        ready = true;
        setPhase('overview');
        if (wantZoom) zoom(); else later(LOOK_AROUND_MS, zoom);
      })
      .catch((e) => { if (!cancelled) { console.warn('[intro] skipped:', e); finish(true); } });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey);
      if (placeView) window.removeEventListener('resize', placeView);
      host.removeEventListener('wheel', onWheel);
      if (scene) scene.dispose();
      canvas.remove();
      root.classList.remove('intro-active');
      setPageEl(null);
    };
  }, [onDone]);

  return (
    <div
      ref={hostRef}
      className={`intro intro--${phase}${fast ? ' intro--fast' : ''}${exploring ? ' intro--exploring' : ''}`}
      style={{ '--intro-fade': `${fast ? SKIP_FADE_MS : FADE_MS}ms` }}
    >
      <div className="intro-title">
        <p className="intro-name">Akshaj</p>
        <p className="intro-hint">
          <span className="intro-hint-fine">drag to look around · click the screen to go in</span>
          <span className="intro-hint-touch">drag to look around · tap the screen to go in</span>
        </p>
      </div>
      <div
        className="intro-load"
        role="progressbar"
        aria-label="Loading"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        style={{ '--p': progress }}
      />
      <button type="button" className="intro-skip" onClick={() => skipRef.current()}>
        Skip intro
      </button>
      {pageEl && createPortal(<App embedded />, pageEl)}
    </div>
  );
}
