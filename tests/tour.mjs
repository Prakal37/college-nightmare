import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:4173';
const SAVE_KEY = 'college-nightmare-save-v1';
fs.mkdirSync('artifacts', { recursive: true });

const save = {
  version: 1,
  name: 'Aarav',
  avatar: 'emerald',
  unlocked: 4,
  currentWorld: 4,
  worlds: {
    1: { completed: true, score: 88, cgpa: 8.8 },
    2: { completed: true, score: 84, cgpa: 8.4 },
    3: { completed: true, score: 91, cgpa: 9.1 },
    4: { completed: false, score: 0, cgpa: 0 },
  },
  runs: { 4: { missionIndex: 2, missionScores: { 'w4-m1': 100, 'w4-m2': 80 } } },
  settings: { muted: true, music: 0.4, sfx: 0.6 },
  createdAt: Date.now(),
  updatedAt: Date.now(),
};

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (m) => { if (m.type() === 'error') console.log('[console error]', m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));

await page.goto(`${BASE}/?test=1`, { waitUntil: 'domcontentloaded' });
await page.evaluate(([k, v]) => localStorage.setItem(k, v), [SAVE_KEY, JSON.stringify(save)]);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__CN__);

// World 1 quick look
await page.click('[data-menu="continue"]');
await page.waitForSelector('[data-modal="map"]');
await page.click('.world-card[data-world="1"] [data-action="start-world"]');
await page.waitForFunction(() => window.__CN__.getState().screen === 'game');
await page.waitForTimeout(1300);
await page.screenshot({ path: 'artifacts/tour2-world-1-intro.png' });
await page.waitForFunction(() => document.getElementById('world-intro').hidden, null, { timeout: 12000 });
await page.waitForTimeout(300);
await page.screenshot({ path: 'artifacts/tour2-world-1.png' });

// World 4 boss walkthrough to order step
await page.keyboard.press('Escape');
await page.waitForSelector('[data-modal="pause"]');
await page.click('[data-action="quit-to-menu"]');
await page.waitForFunction(() => window.__CN__.getState().screen === 'menu');
await page.click('[data-menu="continue"]');
await page.waitForSelector('[data-modal="map"]');
await page.click('[data-action="resume-run"][data-world="4"]');
await page.waitForFunction(() => window.__CN__.getState().screen === 'game');
await page.waitForTimeout(1300);
await page.screenshot({ path: 'artifacts/tour2-world-4-intro.png' });
await page.waitForFunction(() => document.getElementById('world-intro').hidden, null, { timeout: 12000 });
await page.screenshot({ path: 'artifacts/tour2-world-4.png' });

await page.evaluate(() => window.__CN__.teleportTo('station', 1.6));
await page.waitForTimeout(300);
await page.screenshot({ path: 'artifacts/tour2-world-4-boss.png' });
await page.keyboard.press('e');
await page.waitForSelector('[data-modal="quiz"]');
await page.waitForTimeout(400);
await page.screenshot({ path: 'artifacts/tour2-boss-quiz.png' });
for (let i = 0; i < 3; i++) {
  const ans = await page.evaluate(() => window.__CN__.getState().quiz.answer);
  await page.click(`[data-action="quiz-answer"][data-index="${ans}"]`);
  await page.waitForTimeout(150);
  if (i === 0) await page.screenshot({ path: 'artifacts/tour2-boss-quiz-answered.png' });
  await page.click('[data-action="quiz-next"]');
  await page.waitForTimeout(150);
}
await page.waitForSelector('[data-action="quiz-continue"]');
await page.screenshot({ path: 'artifacts/tour2-boss-quiz-result.png' });
await page.click('[data-action="quiz-continue"]');
await page.waitForTimeout(300);
await page.evaluate(() => window.__CN__.teleportTo('station', 1.6));
await page.waitForTimeout(250);
await page.keyboard.press('e');
await page.waitForSelector('[data-modal="order"]');
await page.waitForTimeout(400);
await page.screenshot({ path: 'artifacts/tour2-boss-order.png' });

await browser.close();
