// Regenerates the portfolio pictures shown on the intro's monitor in browsers without HTML-in-Canvas.
// Usage: start the dev server (npm run dev), then: npm run snapshot [-- http://localhost:5173]
// Drives the locally installed Google Chrome through playwright-core (no browser download).
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const base = (process.argv[2] || 'http://localhost:5173').replace(/\/$/, '');
const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'intro');

const browser = await chromium.launch({ channel: 'chrome' });
try {
// sizes must match pickSnapshot() in src/intro/Intro.jsx
const FORMS = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};
  for (const [form, opts] of Object.entries(FORMS)) for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ ...opts, reducedMotion: 'reduce' });
    await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme);
    const page = await ctx.newPage();
    await page.goto(`${base}/?nointro`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200); // entrance animations
    const file = path.join(outDir, `snapshot-${theme}-${form}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 86 });
    console.log('wrote', path.relative(process.cwd(), file));
    await ctx.close();
  }
} finally {
  await browser.close();
}
