// Cheap checks that decide whether the intro runs at all. Kept apart from the scene so the
// scene code (and its WebGL work) is only downloaded when the intro will actually play.

const SEEN_KEY = 'intro-seen';

/** True when the browser can draw live HTML into a WebGL texture (HTML-in-Canvas). */
export function supportsLivePage() {
  const p = typeof WebGL2RenderingContext !== 'undefined' && WebGL2RenderingContext.prototype;
  return !!(p && (p.texElementSubImage2D || p.texElementImage2D));
}

/** True when a WebGL2 context can be created. */
export function supportsWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * Whether to play the intro on this load.
 *  ?nointro        never (used by the snapshot script)
 *  ?intro          always, even if already seen this session
 *  reduced motion  never
 */
export function shouldPlayIntro() {
  if (typeof window === 'undefined') return false;
  const q = new URLSearchParams(window.location.search);
  if (q.has('nointro')) return false;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (!q.has('intro')) {
    try { if (sessionStorage.getItem(SEEN_KEY)) return false; } catch { /* storage blocked */ }
  }
  return supportsWebGL2();
}

export function markIntroSeen() {
  try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* storage blocked */ }
}

/** The monitor's page is a fixed 1280x720 (page px). */
export const PAGE_W = 1280;
export const PAGE_H = 720;

/**
 * The part of the monitor's page that is visible once the camera has zoomed in so the screen
 * covers a vw x vh viewport (cover fit), in page px, plus k = page px per CSS px.
 * Laying the monitor's copy of the site out at vw x vh and scaling it by k into this rectangle
 * makes the last frame of the zoom line up with the real page underneath.
 */
export function screenRegion(vw, vh) {
  const s = Math.max(vw / PAGE_W, vh / PAGE_H);   // CSS px per page px at the end of the zoom
  const rw = vw / s, rh = vh / s;
  return { k: 1 / s, rx: (PAGE_W - rw) / 2, ry: (PAGE_H - rh) / 2, rw, rh };
}
