import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

fs.mkdirSync('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));
page.on('requestfailed', (r) => logs.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`));

const URL = process.argv[2] || 'http://127.0.0.1:4173/?test=1';
try {
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__CN__, null, { timeout: 15000 });
  await page.waitForTimeout(600);
  console.log('MENU', await page.evaluate(() => ({ screen: window.__CN__.getState().screen, menuActive: document.querySelector('#screen-menu').classList.contains('is-active'), img: document.querySelector('.menu-art')?.naturalWidth })));
  await page.screenshot({ path: path.join('artifacts', 'smoke-menu.png') });

  await page.click('[data-menu="new"]');
  await page.waitForSelector('#newgame-form');
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join('artifacts', 'smoke-newgame.png') });
  await page.fill('#newgame-name', 'Aarav');
  await page.click('[data-avatar="emerald"]');
  await page.click('#newgame-form button[type="submit"]');
  await page.waitForTimeout(2500);
  console.log('GAME', JSON.stringify(await page.evaluate(() => {
    const s = window.__CN__.getState();
    return { screen: s.screen, modal: s.modal, worldId: s.worldId, stepKind: s.stepKind, player: s.player, interactables: s.interactables, previewScore: s.previewScore, unlocked: s.unlocked, saveName: s.save?.name };
  }), null, 2));
  await page.screenshot({ path: path.join('artifacts', 'smoke-game.png') });
} catch (err) {
  console.error('SMOKE ERROR', err);
} finally {
  console.log('LOGS', logs.length ? logs.join('\n') : '(none)');
  await browser.close();
}
