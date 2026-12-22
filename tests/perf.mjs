import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:4173';
const SAVE_KEY = 'college-nightmare-save-v1';
const save = {
  version: 1, name: 'Aarav', avatar: 'emerald', unlocked: 4, currentWorld: 2,
  worlds: { 1: { completed: true, score: 88, cgpa: 8.8 }, 2: { completed: false, score: 0, cgpa: 0 }, 3: { completed: false, score: 0, cgpa: 0 }, 4: { completed: false, score: 0, cgpa: 0 } },
  runs: {}, settings: { muted: true, music: 0.4, sfx: 0.6 }, createdAt: 1, updatedAt: 1,
};

const args = process.argv[2] === 'flags' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [];
const browser = await chromium.launch({ headless: true, args });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (m) => { if (m.type() === 'error') console.log('[err]', m.text()); });
await page.goto(`${BASE}/?test=1`, { waitUntil: 'domcontentloaded' });
await page.evaluate(([k, v]) => localStorage.setItem(k, v), [SAVE_KEY, JSON.stringify(save)]);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForFunction(() => !!window.__CN__);
await page.click('[data-menu="continue"]');
await page.waitForSelector('[data-modal="map"]');

async function fps(label, ms = 3000) {
  const r = await page.evaluate((ms) => new Promise((resolve) => {
    let frames = 0; const start = performance.now();
    function tick() { frames++; if (performance.now() - start < ms) requestAnimationFrame(tick); else resolve({ frames, ms: performance.now() - start }); }
    requestAnimationFrame(tick);
  }), ms);
  console.log(label, 'fps=', (r.frames / (r.ms / 1000)).toFixed(1));
}

await fps('map modal (over menu)');
await page.click('.world-card[data-world="2"] [data-action="start-world"]');
await page.waitForFunction(() => window.__CN__.getState().screen === 'game');
await page.waitForFunction(() => document.getElementById('world-intro').hidden, null, { timeout: 20000 });
await fps('game world 2, no modal');
await page.keyboard.press('Escape');
await page.waitForSelector('[data-modal="pause"]');
await fps('pause modal open');
const info = await page.evaluate(() => {
  const w = window.__CN__.world();
  return { calls: w.renderer.info.render.calls, tris: w.renderer.info.render.triangles, pr: w.renderer.getPixelRatio(), size: [w.renderer.domElement.width, w.renderer.domElement.height] };
});
console.log('render info', JSON.stringify(info));
const t0 = Date.now();
await page.screenshot({ path: 'artifacts/perf-pause.png', timeout: 60000 });
console.log('screenshot ms', Date.now() - t0);
await browser.close();
