import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (m) => { if (!m.text().includes('GL Driver')) console.log('[c]', m.text()); });
await page.addInitScript(() => {
  window.__t0 = performance.now();
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById('world-intro');
    new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.attributeName === 'hidden' || m.attributeName === 'class') {
          console.log(`[mut ${(performance.now() - window.__t0).toFixed(0)}ms] ${m.attributeName} hidden=${el.hidden} class=${el.className}`);
        }
      }
    }).observe(el, { attributes: true });
  });
});
await page.goto('http://127.0.0.1:4173/?test=1', { waitUntil: 'networkidle' });
await page.click('[data-menu="new"]');
await page.fill('#newgame-name', 'Aarav');
await page.click('#newgame-form button[type="submit"]');
for (const t of [100, 300, 300, 300, 500, 1000, 1500]) {
  await page.waitForTimeout(t);
  console.log(await page.evaluate(() => {
    const el = document.getElementById('world-intro');
    return `t=${(performance.now() - window.__t0).toFixed(0)} hidden=${el.hidden} class=${el.className} modal=${window.__CN__.getState().modal}`;
  }));
}
await browser.close();
