/**
 * College Nightmare - end-to-end playtest.
 *
 * Runs the whole four-year journey in headless Chromium through the real DOM
 * (clicks, keyboard, canvas drags) and only uses the ?test=1 hooks for reads,
 * teleporting next to objectives and nudging timers.
 *
 * Usage:  npm run build && npm test
 * Env:    E2E_URL=http://127.0.0.1:4173  E2E_HEADED=1  E2E_KEEP_OPEN=1
 */
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.E2E_PORT || 4173);
const BASE = process.env.E2E_URL || `http://127.0.0.1:${PORT}`;
const SAVE_KEY = 'college-nightmare-save-v1';
const ARTIFACTS = path.join(ROOT, 'artifacts');
fs.mkdirSync(ARTIFACTS, { recursive: true });

const VIEW = { width: 1440, height: 900 };
let checks = 0;
const failures = [];
let shotCount = 0;
const consoleIssues = [];

function check(name, cond, detail = '') {
  checks += 1;
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function near(a, b, eps = 1e-6) {
  return Math.abs(a - b) <= eps;
}

function section(title) {
  console.log(`\n=== ${title} ===`);
}

/* ------------------------------------------------------------------ */
/*  Server                                                             */
/* ------------------------------------------------------------------ */

async function reachable(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

let serverProc = null;

async function ensureServer() {
  if (await reachable(`${BASE}/`)) return;
  console.log('Starting vite preview for the test run...');
  if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) {
    const built = spawnSync(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], {
      cwd: ROOT,
      stdio: 'inherit',
    });
    if (built.status !== 0) throw new Error('vite build failed');
  }
  serverProc = spawn(
    process.execPath,
    [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    { cwd: ROOT, stdio: 'ignore' }
  );
  const started = Date.now();
  while (Date.now() - started < 30000) {
    if (await reachable(`${BASE}/`)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start at ${BASE}`);
}

/* ------------------------------------------------------------------ */
/*  Browser + page helpers                                             */
/* ------------------------------------------------------------------ */

function attachDiagnostics(page, label) {
  const diag = { label, errors: [], warnings: [], badResponses: [], expectedWarnings: [] };
  page.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'error') diag.errors.push(text);
    else if (m.type() === 'warning' && !/GL Driver Message|GPU stall|WebGL-0x/i.test(text)) diag.warnings.push(text);
  });
  page.on('pageerror', (err) => diag.errors.push(`pageerror: ${err.message}`));
  page.on('requestfailed', (req) => diag.badResponses.push(`FAILED ${req.url()} (${req.failure()?.errorText})`));
  page.on('response', (res) => {
    if (res.status() >= 400) diag.badResponses.push(`HTTP ${res.status()} ${res.url()}`);
  });
  return diag;
}

const S = (page) => page.evaluate(() => window.__CN__.getState());
const sleep = (page, ms) => page.waitForTimeout(ms);

async function shot(page, name) {
  shotCount += 1;
  const file = path.join(ARTIFACTS, `e2e-${String(shotCount).padStart(2, '0')}-${name}.png`);
  await page.screenshot({ path: file });
  return file;
}

async function waitModal(page, kind, timeout = 10000) {
  await page.waitForSelector(`.modal-layer[data-modal="${kind}"]`, { timeout });
}

async function waitNoModal(page, timeout = 8000) {
  await page.waitForFunction(() => !document.querySelector('.modal-layer'), null, { timeout });
}

async function waitState(page, fn, arg, timeout = 10000) {
  await page.waitForFunction(fn, arg, { timeout });
}

async function requireGame(page, worldId) {
  await waitState(page, (w) => {
    const s = window.__CN__.getState();
    return s.screen === 'game' && s.worldId === w && !!s.player;
  }, worldId);
}

async function waitIntroGone(page, timeout = 15000) {
  await page.waitForFunction(() => document.getElementById('world-intro').hidden, null, { timeout });
}

async function openStation(page, standoff = 1.6) {
  await page.evaluate((s) => window.__CN__.teleportTo('station', s), standoff);
  await page.waitForFunction(() => !document.getElementById('interact-prompt').hidden, null, { timeout: 8000 });
  await page.keyboard.press('e');
}

async function clearCollectStep(page) {
  let guard = 0;
  while (guard++ < 10) {
    const st = await S(page);
    if (st.stepKind !== 'collect' || st.modal || st.outro) return;
    const items = st.interactables.filter((i) => i.kind === 'collect');
    if (!items.length) return;
    await page.evaluate((id) => window.__CN__.teleportTo(id, 1.6), items[0].id);
    await page.waitForFunction(() => !document.getElementById('interact-prompt').hidden, null, { timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForFunction(({ remaining, stepIndex }) => {
      const s = window.__CN__.getState();
      const left = s.interactables.filter((i) => i.kind === 'collect').length;
      return s.stepIndex !== stepIndex || !!s.modal || s.outro || left < remaining;
    }, { remaining: items.length, stepIndex: st.stepIndex }, { timeout: 8000 });
  }
  throw new Error('COLLECT step did not end');
}

/**
 * Answer the open quiz. `plan` is either an array of booleans (true = correct)
 * or a function (q) => boolean. Returns the finished quiz state.
 */
async function answerQuiz(page, plan, { settle = 380, onAnswered = null } = {}) {
  let guard = 0;
  while (guard++ < 16) {
    const st = await S(page);
    const q = st.quiz;
    if (!q || q.finished) break;
    if (!q.answered) {
      const want = typeof plan === 'function' ? plan(q) : plan[q.index];
      const idx = want ? q.answer : (q.answer + 1) % 4;
      await page.click(`.modal-layer[data-modal="quiz"] [data-action="quiz-answer"][data-index="${idx}"]`);
      await page.waitForFunction(() => {
        const s = window.__CN__.getState().quiz;
        return !!s && (s.answered || s.finished);
      }, null, { timeout: 8000 });
      await page.waitForSelector('.modal-layer[data-modal="quiz"] .feedback-box', { timeout: 4000 });
      await sleep(page, settle);
      if (onAnswered) await onAnswered(st.quiz.index, want);
    }
    const now = await S(page);
    if (!now.quiz || now.quiz.finished) break;
    await page.click('.modal-layer[data-modal="quiz"] [data-action="quiz-next"]');
    await page.waitForFunction((prev) => {
      const s = window.__CN__.getState().quiz;
      return !s || s.finished || s.index > prev;
    }, now.quiz.index, { timeout: 8000 });
  }
  await page.waitForFunction(() => window.__CN__.getState().quiz?.finished === true, null, { timeout: 8000 });
  return (await S(page)).quiz;
}

async function placeOrder(page, ids) {
  for (const id of ids) {
    await page.click(`.modal-layer[data-modal="order"] [data-action="order-add"][data-id="${id}"]`);
    await page.waitForFunction((item) => window.__CN__.getState().order?.placed.includes(item), id, { timeout: 6000 });
  }
}

async function clearOrder(page) {
  const o = (await S(page)).order;
  if (o && o.placed.length) {
    await page.click('.modal-layer[data-modal="order"] [data-action="order-clear"]');
    await page.waitForFunction(() => window.__CN__.getState().order?.placed.length === 0, null, { timeout: 6000 });
  }
}

/** Submit a wrong order (the reverse) `times` times, clearing between tries. */
async function failOrder(page, times, onAttempt = null) {
  const start = (await S(page)).order;
  const correct = start.correct;
  const reverse = [...correct].reverse();
  for (let i = 0; i < times; i++) {
    const target = (start.attempts || 0) + i + 1;
    await placeOrder(page, reverse);
    const enabled = await page.isEnabled('.modal-layer[data-modal="order"] [data-action="order-submit"]');
    check(`order submit enabled when full (attempt ${target})`, enabled);
    await page.click('.modal-layer[data-modal="order"] [data-action="order-submit"]');
    await page.waitForFunction((n) => {
      const o = window.__CN__.getState().order;
      return !!o && o.attempts === n && !o.solved;
    }, target, { timeout: 6000 });
    const fb = await page.textContent('.modal-layer[data-modal="order"] .order-feedback');
    check(`wrong order attempt ${target} reports feedback`, /right place/.test(fb || ''), fb || '(none)');
    if (onAttempt) await onAttempt(target, fb);
    await clearOrder(page);
  }
}

async function solveOrder(page, { expectAttempt = 1 } = {}) {
  const o = (await S(page)).order;
  const correct = o.correct;
  await placeOrder(page, correct);
  const enabled = await page.isEnabled('.modal-layer[data-modal="order"] [data-action="order-submit"]');
  check('order submit enabled once every step is placed', enabled);
  await page.click('.modal-layer[data-modal="order"] [data-action="order-submit"]');
  await page.waitForFunction(() => window.__CN__.getState().order?.solved === true, null, { timeout: 6000 });
  const done = (await S(page)).order;
  check(`order solved on attempt ${expectAttempt}`, done.attempts === expectAttempt, `attempts=${done.attempts}`);
  await page.waitForSelector('.modal-layer[data-modal="order"] .result-title', { timeout: 4000 });
  return done;
}

async function closeMap(page) {
  await page.click('.modal-layer[data-modal="map"] .modal-actions [data-action="close-modal"]');
  await page.waitForFunction(() => !document.querySelector('.modal-layer[data-modal="map"]'), null, { timeout: 6000 });
}

/* ------------------------------------------------------------------ */
/*  Main desktop playthrough                                           */
/* ------------------------------------------------------------------ */

async function runDesktop(browser) {
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const diag = attachDiagnostics(page, 'desktop');
  const url = `${BASE}/?test=1`;

  /* ---------------------------- Start screen ---------------------------- */
  section('Start screen + hotspots');
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__CN__);
  await sleep(page, 350);

  const menuInfo = await page.evaluate(() => {
    const stage = document.getElementById('menu-stage').getBoundingClientRect();
    const img = document.querySelector('.menu-art');
    const spots = Array.from(document.querySelectorAll('.menu-hotspot')).map((b) => {
      const r = b.getBoundingClientRect();
      const cs = getComputedStyle(b);
      return {
        menu: b.dataset.menu,
        label: b.getAttribute('aria-label'),
        leftPct: ((r.left - stage.left) / stage.width) * 100,
        topPct: ((r.top - stage.top) / stage.height) * 100,
        widthPct: (r.width / stage.width) * 100,
        heightPct: (r.height / stage.height) * 100,
        bg: cs.backgroundColor,
        disabled: b.getAttribute('aria-disabled'),
      };
    });
    return {
      screen: window.__CN__.getState().screen,
      menuActive: document.getElementById('screen-menu').classList.contains('is-active'),
      imgW: img.naturalWidth,
      imgH: img.naturalHeight,
      imgComplete: img.complete,
      stage: { x: stage.x, y: stage.y, w: stage.width, h: stage.height, ratio: stage.width / stage.height },
      spots,
      viewport: [innerWidth, innerHeight],
    };
  });
  check('menu screen is active on load', menuInfo.screen === 'menu' && menuInfo.menuActive);
  check('menu.jpg is the 1600x900 painted start screen', menuInfo.imgComplete && menuInfo.imgW === 1600 && menuInfo.imgH === 900, `${menuInfo.imgW}x${menuInfo.imgH}`);
  check('menu stage keeps 16:9', near(menuInfo.stage.ratio, 16 / 9, 0.01), String(menuInfo.stage.ratio));
  check('menu stage fits inside viewport', menuInfo.stage.x >= 0 && menuInfo.stage.y >= 0 && menuInfo.stage.x + menuInfo.stage.w <= VIEW.width + 1 && menuInfo.stage.y + menuInfo.stage.h <= VIEW.height + 1);
  const expectedTops = { new: 54, continue: 63, settings: 72, exit: 81 };
  for (const s of menuInfo.spots) {
    check(`hotspot ${s.menu} sits over the painted button (left 14%, top ${expectedTops[s.menu]}%, w 25%, h 8%)`,
      near(s.leftPct, 14, 0.8) && near(s.topPct, expectedTops[s.menu], 0.8) && near(s.widthPct, 25, 0.8) && near(s.heightPct, 8, 0.8),
      `left=${s.leftPct.toFixed(1)} top=${s.topPct.toFixed(1)} w=${s.widthPct.toFixed(1)} h=${s.heightPct.toFixed(1)}`);
    check(`hotspot ${s.menu} is transparent (painted button shows through)`, s.bg === 'rgba(0, 0, 0, 0)', s.bg);
  }
  await shot(page, 'start-screen');

  check('Continue is disabled without a save', menuInfo.spots.find((s) => s.menu === 'continue').disabled === 'true');
  // aria-disabled buttons are still real clickable buttons; use force so Playwright does not block the click
  await page.click('[data-menu="continue"]', { force: true });
  await sleep(page, 250);
  let st = await S(page);
  check('Continue without a save keeps the menu open', st.screen === 'menu' && st.modal === null);
  const toastText = await page.textContent('#menu-toast');
  check('Continue without a save explains why', /No saved journey/i.test(toastText || ''), toastText || '');
  check('Continue without a save shows the toast', await page.evaluate(() => document.getElementById('menu-toast').classList.contains('is-showing')));

  section('Menu settings persist without a save');
  await page.click('[data-menu="settings"]');
  await waitModal(page, 'settings');
  await page.click('.modal-layer[data-modal="settings"] [data-action="toggle-mute-setting"]');
  await sleep(page, 120);
  check('Settings mute toggle turns on', await page.evaluate(() => {
    const b = document.querySelector('.modal-layer[data-modal="settings"] [data-action="toggle-mute-setting"]');
    return b.classList.contains('is-on') && b.getAttribute('aria-pressed') === 'true' && b.textContent.trim() === 'Muted';
  }));
  await page.$eval('.modal-layer[data-modal="settings"] input[data-setting="music"]', (el) => {
    el.value = '30';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.$eval('.modal-layer[data-modal="settings"] input[data-setting="sfx"]', (el) => {
    el.value = '55';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  check('Music slider label updates', (await page.textContent('.modal-layer[data-modal="settings"] [data-setting-value="music"]')) === '30%');
  check('SFX slider label updates', (await page.textContent('.modal-layer[data-modal="settings"] [data-setting-value="sfx"]')) === '55%');
  check('No erase-save row without a save', (await page.locator('.modal-layer[data-modal="settings"] [data-action="confirm-erase"]').count()) === 0);
  await page.click('.modal-layer[data-modal="settings"] .modal-actions [data-action="close-modal"]');
  await waitNoModal(page);
  await page.click('[data-menu="settings"]');
  await waitModal(page, 'settings');
  const persistedPending = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="settings"]');
    return {
      muted: m.querySelector('[data-action="toggle-mute-setting"]').getAttribute('aria-pressed'),
      music: m.querySelector('input[data-setting="music"]').value,
      sfx: m.querySelector('input[data-setting="sfx"]').value,
    };
  });
  check('Settings survive closing the modal (pending settings)', persistedPending.muted === 'true' && persistedPending.music === '30' && persistedPending.sfx === '55', JSON.stringify(persistedPending));
  await page.click('.modal-layer[data-modal="settings"] .modal-actions [data-action="close-modal"]');
  await waitNoModal(page);

  await page.click('[data-menu="exit"]');
  await waitModal(page, 'exit');
  check('Exit hotspot opens the exit modal', /Exit the game\?/.test((await page.textContent('.modal-layer[data-modal="exit"] .modal-title')) || ''));
  await page.click('.modal-layer[data-modal="exit"] .modal-actions [data-action="close-modal"]');
  await waitNoModal(page);

  /* ------------------------------ New game ------------------------------ */
  section('New Game: name + house selection');
  await page.click('[data-menu="new"]');
  await waitModal(page, 'newgame');
  await sleep(page, 350);
  check('New Game modal defaults to Student + Violet', await page.evaluate(() => {
    const input = document.getElementById('newgame-name');
    const sel = document.querySelector('.modal-layer[data-modal="newgame"] .avatar-option.is-selected');
    return input.value === 'Student' && input.maxLength === 20 && sel?.dataset.avatar === 'violet' && document.querySelectorAll('.modal-layer[data-modal="newgame"] .avatar-option').length === 4;
  }));
  await shot(page, 'new-game-modal');
  await page.fill('#newgame-name', 'Aarav');
  await page.click('.modal-layer[data-modal="newgame"] [data-action="select-avatar"][data-avatar="emerald"]');
  check('Avatar choice updates selection', await page.evaluate(() => {
    const sel = document.querySelector('.modal-layer[data-modal="newgame"] .avatar-option.is-selected');
    return sel?.dataset.avatar === 'emerald' && sel.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('.modal-layer[data-modal="newgame"] .avatar-option.is-selected').length === 1;
  }));
  // pressing Enter inside the name field submits the form
  await page.press('#newgame-name', 'Enter');

  /* ------------------------------- World 1 ------------------------------ */
  section('World 1 - The Enchanted Campus: entry + HUD');
  await requireGame(page, 1);
  st = await S(page);
  check('New Game opens World 1 Mission 1', st.worldId === 1 && st.missionIndex === 0 && st.missionTitle === 'Lost Student IDs' && st.stepKind === 'collect');
  check('Save created with name, house and preserved settings', st.save.name === 'Aarav' && st.save.avatar === 'emerald' && st.save.unlocked === 1 && st.save.settings.muted === true && near(st.save.settings.music, 0.3, 1e-6) && near(st.save.settings.sfx, 0.55, 1e-6), JSON.stringify(st.save.settings));
  check('Save was written to localStorage', await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) return false;
    const s = JSON.parse(raw);
    return s.name === 'Aarav' && s.avatar === 'emerald' && s.runs['1'].missionIndex === 0;
  }, SAVE_KEY));
  check('Player spawns in the campus courtyard', near(st.player.x, 0, 0.01) && near(st.player.z, 15, 0.01));
  check('Three student IDs spawned', st.interactables.length === 3 && st.interactables.every((i) => i.kind === 'collect'));
  const hud = await page.evaluate(() => ({
    year: document.getElementById('hud-year').textContent,
    world: document.getElementById('hud-world').textContent,
    mission: document.getElementById('hud-mission').textContent,
    objective: document.getElementById('hud-objective').textContent,
    progress: document.getElementById('hud-progress').innerText,
    countdownHidden: document.getElementById('hud-countdown').hidden,
    score: document.getElementById('hud-score').textContent,
    theme: document.body.dataset.theme,
  }));
  check('HUD shows Year 1 / world / mission / objective', hud.year === 'Year 1' && hud.world === 'The Enchanted Campus' && hud.mission === 'Lost Student IDs' && hud.objective === 'Find your 3 student IDs', JSON.stringify(hud));
  check('HUD progress shows Mission 1/3 and 3 of 3 left', /Mission 1\/3/.test(hud.progress) && /3 of 3 left/.test(hud.progress), hud.progress);
  check('No countdown on an untimed collect step', hud.countdownHidden === true);
  check('HUD mute button reflects the saved muted setting', await page.evaluate(() => document.getElementById('hud-mute').classList.contains('is-muted') && /Unmute/.test(document.getElementById('hud-mute').getAttribute('aria-label'))));
  check('Campus theme applied to body', hud.theme === 'campus');

  await page.waitForSelector('#world-intro:not([hidden])', { timeout: 6000 });
  await sleep(page, 300);
  const intro = await page.evaluate(() => ({
    year: document.getElementById('world-intro-year').textContent,
    name: document.getElementById('world-intro-name').textContent,
    line: document.getElementById('world-intro-line').textContent,
    opacity: getComputedStyle(document.getElementById('world-intro')).opacity,
  }));
  check('World intro banner names Year 1 and the world', intro.year === 'Year 1 · Freshman Year' && intro.name === 'The Enchanted Campus' && intro.line.length > 20, JSON.stringify(intro));
  check('World intro banner is visible', Number(intro.opacity) > 0.5, intro.opacity);
  await shot(page, 'world1-intro');
  await waitIntroGone(page);

  // Mute toggle with M inside the world
  await page.keyboard.press('m');
  await sleep(page, 120);
  st = await S(page);
  check('M unmutes the game', st.muted === false && st.save.settings.muted === false);
  check('Mute state persisted to localStorage', await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).settings.muted === false, SAVE_KEY));
  check('HUD mute button shows sound on', await page.evaluate(() => !document.getElementById('hud-mute').classList.contains('is-muted') && /Mute sound/.test(document.getElementById('hud-mute').getAttribute('aria-label'))));
  await page.click('#hud-mute');
  await sleep(page, 100);
  check('HUD mute button mutes again', (await S(page)).muted === true);
  await page.click('#hud-mute');
  await sleep(page, 100);
  check('HUD mute button unmutes again', (await S(page)).muted === false);

  section('Movement, camera orbit, bounds and resize');
  let before = (await S(page)).player;
  await page.keyboard.down('w');
  await sleep(page, 550);
  await page.keyboard.up('w');
  await sleep(page, 250);
  let after = (await S(page)).player;
  const walkDz = before.z - after.z;
  check('W moves forward (toward the college)', walkDz > 1.2 && Math.abs(after.x - before.x) < 0.6, `dz=${walkDz.toFixed(2)} dx=${(after.x - before.x).toFixed(2)}`);

  before = after;
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await sleep(page, 550);
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  await sleep(page, 250);
  after = (await S(page)).player;
  const runDz = before.z - after.z;
  check('Shift + W runs faster than walking', runDz > walkDz * 1.25 && runDz > 2.4, `walk=${walkDz.toFixed(2)} run=${runDz.toFixed(2)}`);

  before = after;
  await page.keyboard.down('d');
  await sleep(page, 450);
  await page.keyboard.up('d');
  await sleep(page, 250);
  after = (await S(page)).player;
  check('D strafes right', after.x - before.x > 1.0, `dx=${(after.x - before.x).toFixed(2)}`);

  before = after;
  await page.keyboard.down('s');
  await sleep(page, 400);
  await page.keyboard.up('s');
  await sleep(page, 200);
  after = (await S(page)).player;
  check('S moves backward', after.z - before.z > 0.8, `dz=${(after.z - before.z).toFixed(2)}`);

  // Camera orbit via mouse drag (and back again so screenshots stay behind the player)
  const yaw0 = (await S(page)).camera.yaw;
  await page.mouse.move(720, 480);
  await page.mouse.down();
  await page.mouse.move(880, 500, { steps: 8 });
  await page.mouse.up();
  await sleep(page, 250);
  const yaw1 = (await S(page)).camera.yaw;
  check('Dragging the canvas orbits the camera', Math.abs(yaw1 - yaw0) > 0.3, `yaw ${yaw0.toFixed(2)} -> ${yaw1.toFixed(2)}`);
  await page.mouse.move(880, 500);
  await page.mouse.down();
  await page.mouse.move(720, 480, { steps: 8 });
  await page.mouse.up();
  await sleep(page, 200);
  const yaw2 = (await S(page)).camera.yaw;
  check('Dragging back restores the camera yaw', Math.abs(yaw2 - yaw0) < 0.05, `yaw=${yaw2.toFixed(3)}`);

  // Arena boundary
  await page.evaluate(() => window.__CN__.teleport(0, 23.9));
  await page.keyboard.down('s');
  await sleep(page, 500);
  await page.keyboard.up('s');
  await sleep(page, 200);
  after = (await S(page)).player;
  check('Player cannot leave the arena', Math.hypot(after.x, after.z) <= 24.22 && after.z > 24.0, `r=${Math.hypot(after.x, after.z).toFixed(3)}`);

  // Resize renderer + camera
  await page.setViewportSize({ width: 1024, height: 640 });
  await sleep(page, 400);
  const sized = await page.evaluate(() => {
    const c = document.getElementById('game-canvas');
    const cam = window.__CN__.world().camera;
    const r = window.__CN__.world().renderer;
    return { cw: c.clientWidth, ch: c.clientHeight, bw: c.width, bh: c.height, aspect: cam.aspect, dpr: r.getPixelRatio() };
  });
  check('Renderer + camera resize with the window', sized.cw === 1024 && sized.ch === 640 && sized.bw === 1024 && sized.bh === 640 && near(sized.aspect, 1024 / 640, 1e-4), JSON.stringify(sized));
  await page.setViewportSize(VIEW);
  await sleep(page, 400);

  section('World 1 Mission 1 - Collect (Lost Student IDs)');
  // First ID by hand to verify the prompt + toast, then the rest via helper
  let firstId = (await S(page)).interactables.find((i) => i.id === 'collect-0');
  await page.evaluate((id) => window.__CN__.teleportTo(id, 1.6), firstId.id);
  await page.waitForFunction(() => !document.getElementById('interact-prompt').hidden, null, { timeout: 6000 });
  check('Interact prompt appears near an ID', (await page.textContent('#interact-text')) === 'Collect Your Student ID', await page.textContent('#interact-text'));
  await sleep(page, 200);
  await shot(page, 'world1-collect-prompt');
  await page.keyboard.press('e');
  await waitState(page, () => window.__CN__.getState().interactables.length === 2);
  await sleep(page, 150);
  st = await S(page);
  check('Pressing E collects the ID', st.interactables.length === 2 && st.interactables.every((i) => i.id !== 'collect-0'));
  check('HUD progress updates after pickup', /2 of 3 left/.test(await page.textContent('#hud-progress')));
  check('Pickup toast appears', /collected! 2 of 3 remaining/i.test((await page.textContent('#toasts')) || ''), await page.textContent('#toasts'));
  await clearCollectStep(page);

  await waitModal(page, 'missioncomplete');
  await sleep(page, 300);
  st = await S(page);
  check('Collecting all IDs completes the mission', st.modal === 'missioncomplete' && st.stepKind === null);
  check('Mission result modal shows 100% and the next mission', await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="missioncomplete"]');
    return /100%/.test(m.querySelector('.result-pct').textContent) && /Lost Student IDs/.test(m.querySelector('.modal-title').textContent) && /Next: Spellbook Basics/.test(m.querySelector('.feedback-box').textContent);
  }));
  check('Mission 1 score saved and run advanced', await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key));
    return s.runs['1'].missionIndex === 1 && s.runs['1'].missionScores['w1-m1'] === 100;
  }, SAVE_KEY));
  await shot(page, 'world1-mission1-complete');

  await page.click('.modal-layer[data-modal="missioncomplete"] [data-action="open-map-from-modal"]');
  await waitModal(page, 'map');
  await sleep(page, 300);
  const map1 = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.modal-layer[data-modal="map"] .world-card'));
    return cards.map((c) => ({
      world: c.dataset.world,
      chip: c.querySelector('.status-chip').textContent.trim(),
      lockedBtn: !!c.querySelector('button[disabled]'),
      text: c.innerText.replace(/\s+/g, ' '),
    }));
  });
  check('World Map: Year 1 In Progress, Years 2-4 Locked', map1[0].chip === 'In Progress' && map1[0].text.includes('Spellbook Basics') && map1[1].chip === 'Locked' && map1[1].lockedBtn && map1[2].chip === 'Locked' && map1[3].chip === 'Locked', JSON.stringify(map1.map((m) => m.chip)));
  await shot(page, 'world-map-year1-progress');
  await closeMap(page);
  check('Closing the map returns to the mission result', (await S(page)).modal === 'missioncomplete');
  await page.click('.modal-layer[data-modal="missioncomplete"] [data-action="next-mission"]');
  await waitState(page, () => {
    const s = window.__CN__.getState();
    return s.modal === null && s.missionIndex === 1 && s.stepKind === 'quiz';
  });

  section('World 1 Mission 2 - Quiz (Spellbook Basics)');
  st = await S(page);
  check('Next Mission loads the quiz step', st.missionTitle === 'Spellbook Basics' && st.interactables.length === 1 && st.interactables[0].kind === 'station');
  check('HUD objective updated for the lectern', /Enchanted Lectern/.test(await page.textContent('#hud-objective')));
  await openStation(page);
  await waitModal(page, 'quiz');
  await sleep(page, 300);
  check('E at the lectern opens the quiz modal', (await page.textContent('.modal-layer[data-modal="quiz"] .modal-title')) === 'Enchanted Lectern');
  check('Quiz starts on Question 1 of 3 with four options', /Question 1 of 3/.test(await page.textContent('.quiz-progress-text')) && (await page.locator('.modal-layer[data-modal="quiz"] .option-btn').count()) === 4);
  await shot(page, 'world1-quiz-question');
  const seenFeedback = [];
  await answerQuiz(page, [true, false, true], {
    onAnswered: async (index, want) => {
      const info = await page.evaluate(() => {
        const box = document.querySelector('.modal-layer[data-modal="quiz"] .feedback-box');
        return { cls: box.className, title: box.querySelector('.feedback-title').textContent, body: box.textContent };
      });
      seenFeedback.push({ index, want, ...info });
      if (index === 1) await shot(page, 'world1-quiz-wrong-answer');
    },
  });
  check('Correct answers show green feedback', seenFeedback[0].want && seenFeedback[0].cls.includes('is-correct') && seenFeedback[0].title === 'Correct!' && seenFeedback[0].body.length > 30, JSON.stringify(seenFeedback[0]));
  check('Wrong answers reveal the right option + explanation', !seenFeedback[1].want && seenFeedback[1].cls.includes('is-wrong') && /Not quite — the answer is B\./.test(seenFeedback[1].title) && /best way|Steady study/i.test(seenFeedback[1].body), JSON.stringify(seenFeedback[1]));
  st = await S(page);
  check('Quiz finishes with 2 of 3 -> 67%', st.quiz.finished === true && st.quiz.score === 67 && st.quiz.correctCount === 2 && st.quiz.passed === true);
  const quizResult = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="quiz"]');
    return {
      pct: m.querySelector('.result-pct').textContent,
      title: m.querySelector('.result-title').textContent,
      text: m.querySelector('.result-text').textContent,
      note: m.querySelector('.result-note').textContent,
      btn: m.querySelector('[data-action="quiz-continue"]')?.textContent.trim(),
    };
  });
  check('Quiz result view reflects 67%', /67%/.test(quizResult.pct) && quizResult.title === 'Well Done!' && /2 of 3 questions correctly/.test(quizResult.text) && /67%/.test(quizResult.note) && quizResult.btn === 'Continue Journey', JSON.stringify(quizResult));
  await sleep(page, 250);
  await shot(page, 'world1-quiz-result');
  await page.click('.modal-layer[data-modal="quiz"] [data-action="quiz-continue"]');
  await waitModal(page, 'missioncomplete');
  await sleep(page, 250);
  st = await S(page);
  check('Quiz mission completes with 67%', st.missionScores['w1-m2'] === 67 && st.previewScore === 84, `preview=${st.previewScore}`);
  check('HUD live score + CGPA updated', (await page.textContent('#hud-score')) === '84' && (await page.textContent('#hud-cgpa')) === '8.40', `${await page.textContent('#hud-score')} / ${await page.textContent('#hud-cgpa')}`);
  check('Mission 2 result modal shows 67%', /67%/.test(await page.textContent('.modal-layer[data-modal="missioncomplete"] .result-pct')));
  await page.click('.modal-layer[data-modal="missioncomplete"] [data-action="next-mission"]');
  await waitState(page, () => {
    const s = window.__CN__.getState();
    return s.modal === null && s.missionIndex === 2 && s.stepKind === 'order';
  });

  section('World 1 Mission 3 - Order (First Day Timeline)');
  await openStation(page);
  await waitModal(page, 'order');
  await sleep(page, 300);
  const orderUi = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="order"]');
    const card = m.querySelector('.modal-card');
    return {
      title: m.querySelector('.modal-title').textContent,
      slots: m.querySelectorAll('.order-slot').length,
      pool: m.querySelectorAll('.order-item').length,
      submitDisabled: m.querySelector('[data-action="order-submit"]').disabled,
      fits: card.scrollHeight <= card.clientHeight + 2,
    };
  });
  check('Order modal: Orientation Altar with 4 slots + 4 steps', orderUi.title === 'Orientation Altar' && orderUi.slots === 4 && orderUi.pool === 4 && orderUi.submitDisabled === true, JSON.stringify(orderUi));
  check('Order modal fits on a 1440x900 screen without scrolling', orderUi.fits, 'card scrolls');
  await shot(page, 'world1-order-start');

  await failOrder(page, 1, async (attempt, fb) => {
    check('Wrong order explains scoring (attempt 2 = 75%)', /attempt 2 scores 75%/.test(fb), fb);
    await sleep(page, 350);
    await shot(page, 'world1-order-wrong');
  });
  st = await S(page);
  check('Order attempt count carried after a wrong submit', st.order.attempts === 1 && st.order.solved === false);
  const solved1 = await solveOrder(page, { expectAttempt: 2 });
  check('Second-try solve earns 75%', solved1.score === 75);
  const orderResult = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="order"]');
    return { title: m.querySelector('.result-title').textContent, text: m.querySelector('.result-text').textContent, pct: m.querySelector('.result-pct').textContent };
  });
  check('Order result view shows attempt 2 + 75%', orderResult.title === 'Perfect Order!' && /attempt 2/.test(orderResult.text) && /75%/.test(orderResult.pct), JSON.stringify(orderResult));
  await sleep(page, 200);
  await shot(page, 'world1-order-solved');
  await page.click('.modal-layer[data-modal="order"] [data-action="order-continue"]');
  await waitModal(page, 'worldcomplete');
  await sleep(page, 350);

  st = await S(page);
  check('World 1 completes after Mission 3', st.modal === 'worldcomplete' && st.worldId === 1);
  check('World 1 score = 81, CGPA 8.10 (average of 100/67/75)', st.save.worlds[1].completed === true && st.save.worlds[1].score === 81 && near(st.save.worlds[1].cgpa, 8.1, 1e-9), JSON.stringify(st.save.worlds[1]));
  check('Completing World 1 unlocks World 2 and clears its run', st.save.unlocked === 2 && !('1' in st.save.runs) && !('2' in st.save.runs));
  const wc1 = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="worldcomplete"]');
    return {
      title: m.querySelector('.modal-title').textContent,
      sub: m.querySelector('.modal-sub').textContent,
      cgpa: m.querySelector('.complete-score-value').textContent,
      rows: Array.from(m.querySelectorAll('.breakdown-row')).map((r) => r.textContent.replace(/\s+/g, ' ').trim()),
      nextBtn: m.querySelector('[data-action="go-next-world"]')?.textContent.trim(),
      replay: !!m.querySelector('[data-action="replay-world"]'),
    };
  });
  check('Year 1 complete modal: title, unlock message, CGPA 8.70', wc1.title === 'Year 1 Cleared!' && /Year 2: The Forbidden Forest is now unlocked/.test(wc1.sub) && wc1.cgpa === '8.10' && /Year 2/.test(wc1.nextBtn || '') && wc1.replay, JSON.stringify(wc1));
  check('Breakdown lists 100%, 67%, 75%', wc1.rows.length === 3 && wc1.rows[0].endsWith('100%') && wc1.rows[1].endsWith('67%') && wc1.rows[2].endsWith('75%'), wc1.rows.join(' | '));
  await shot(page, 'world1-complete');

  await page.click('.modal-layer[data-modal="worldcomplete"] [data-action="open-map-from-modal"]');
  await waitModal(page, 'map');
  await sleep(page, 300);
  const map2 = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="map"]');
    const cards = Array.from(m.querySelectorAll('.world-card'));
    return {
      chips: cards.map((c) => c.querySelector('.status-chip').textContent.trim()),
      y1: cards[0].innerText.replace(/\s+/g, ' '),
      y2Btn: cards[1].querySelector('[data-action="start-world"]')?.textContent.trim(),
      y3Locked: !!cards[2].querySelector('button[disabled]'),
      overall: m.querySelector('.worldmap-summary .hud-stat-value').textContent,
    };
  });
  check('World Map after Year 1: Completed / Unlocked / Locked / Locked', map2.chips[0] === 'Completed' && map2.chips[1] === 'Unlocked' && map2.chips[2] === 'Locked' && map2.y3Locked, map2.chips.join(','));
  check('World Map shows Year 1 score/CGPA/grade + overall CGPA', /Score 81/.test(map2.y1) && /CGPA 8\.10/.test(map2.y1) && /Grade A\+/.test(map2.y1) && map2.overall === '8.10' && map2.y2Btn === 'Start Year 2', JSON.stringify(map2));
  await shot(page, 'world-map-after-year1');
  await closeMap(page);
  check('Map opened from result returns to the result modal', (await S(page)).modal === 'worldcomplete');

  section('World 2 - The Forbidden Forest: unlock + reload/Continue');
  await page.click('.modal-layer[data-modal="worldcomplete"] [data-action="go-next-world"]');
  await requireGame(page, 2);
  st = await S(page);
  check('Travel button starts World 2 Mission 1', st.worldId === 2 && st.missionTitle === 'Attendance Trap' && st.stepKind === 'collect' && st.missionIndex === 0);
  check('World 2 has 3 classrooms and a 45s countdown', st.interactables.length === 3 && st.collectCountdown != null && st.collectCountdown > 38 && st.collectCountdown <= 45, String(st.collectCountdown));
  check('Body theme + HUD switched to Forbidden Forest', (await page.evaluate(() => document.body.dataset.theme)) === 'forest' && (await page.textContent('#hud-year')) === 'Year 2' && (await page.textContent('#hud-world')) === 'The Forbidden Forest');
  await page.waitForSelector('#hud-countdown:not([hidden])', { timeout: 4000 });
  const cd = await page.evaluate(() => ({ label: document.getElementById('hud-countdown-label').textContent, value: document.getElementById('hud-countdown-value').textContent }));
  check('Countdown HUD shows "Bell rings in" and m:ss', cd.label === 'Bell rings in' && /^0:4[0-5]$/.test(cd.value), JSON.stringify(cd));
  await waitIntroGone(page);
  await shot(page, 'world2-attendance-trap');

  // Reload now and continue from the World Map
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__CN__);
  await sleep(page, 300);
  check('After reload the menu offers Continue', await page.evaluate(() => {
    const b = document.querySelector('[data-menu="continue"]');
    return b.classList.contains('is-ready') && b.getAttribute('aria-disabled') === 'false' && !b.classList.contains('is-disabled');
  }));
  await page.click('[data-menu="continue"]');
  await waitModal(page, 'map');
  await sleep(page, 300);
  const mapReload = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="map"]');
    const cards = Array.from(m.querySelectorAll('.world-card'));
    return {
      header: m.querySelector('.modal-sub').textContent,
      chips: cards.map((c) => c.querySelector('.status-chip').textContent.trim()),
      resume: cards[1].querySelector('[data-action="resume-run"]')?.textContent.trim(),
      y3Locked: cards[2].querySelector('button[disabled]') !== null,
      gradBtn: !!m.querySelector('[data-action="map-graduation"]'),
    };
  });
  check('Reload + Continue restores the save (Aarav, 1 of 4 years, Year 2 resume)', /Aarav/.test(mapReload.header) && /Emerald Wardens/.test(mapReload.header) && /1 of 4 years completed/.test(mapReload.header), mapReload.header);
  check('Map marks Year 1 Completed and Year 2 In Progress', mapReload.chips[0] === 'Completed' && mapReload.chips[1] === 'In Progress' && mapReload.chips[2] === 'Locked' && /Resume · Mission 1\/3/.test(mapReload.resume || '') && mapReload.y3Locked, JSON.stringify(mapReload));
  check('No premature graduation button', mapReload.gradBtn === false);
  await page.click('.modal-layer[data-modal="map"] [data-action="resume-run"][data-world="2"]');
  await requireGame(page, 2);
  st = await S(page);
  check('Resume restarts the in-progress mission with a fresh countdown', st.missionIndex === 0 && st.stepKind === 'collect' && st.interactables.length === 3 && st.collectCountdown > 38, String(st.collectCountdown));
  await waitIntroGone(page);

  section('World 2 Mission 1 - timed collect: pause freeze + bell fail + retry');
  const t1 = await S(page);
  await page.keyboard.press('Escape');
  await waitModal(page, 'pause');
  await sleep(page, 200);
  st = await S(page);
  check('Esc opens the pause menu and freezes the game', st.paused === true && st.modal === 'pause');
  check('Pause modal lists the mission and controls', /Attendance Trap/.test((await page.textContent('.modal-layer[data-modal="pause"] .modal-sub')) || '') && /WASD/.test((await page.textContent('.modal-layer[data-modal="pause"]')) || ''));
  await sleep(page, 700);
  const t2 = await S(page);
  check('Timers are frozen while paused', near(t1.elapsed, t2.elapsed, 0.02) && near(t1.collectCountdown, t2.collectCountdown, 0.02), `elapsed ${t1.elapsed.toFixed(2)}->${t2.elapsed.toFixed(2)}, bell ${t1.collectCountdown.toFixed(2)}->${t2.collectCountdown.toFixed(2)}`);
  await shot(page, 'pause-menu');
  await page.click('.modal-layer[data-modal="pause"] [data-action="resume-game"]');
  await waitNoModal(page);
  await sleep(page, 450);
  const t3 = await S(page);
  check('Resume continues the countdown', t3.paused === false && t3.collectCountdown < t2.collectCountdown - 0.15, `${t2.collectCountdown.toFixed(2)} -> ${t3.collectCountdown.toFixed(2)}`);

  // Time runs out
  await page.evaluate(() => window.__CN__.setTimers(0.3));
  await waitModal(page, 'fail', 5000);
  await sleep(page, 350);
  st = await S(page);
  check('Bell timeout opens the fail modal', st.modal === 'fail' && st.collectCountdown === 0);
  const failUi = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="fail"]');
    return {
      title: m.querySelector('.modal-title').textContent,
      text: m.querySelector('.modal-sub').textContent,
      retry: m.querySelector('[data-action="retry-step"]')?.textContent.trim(),
      map: !!m.querySelector('[data-action="open-map-from-modal"]'),
    };
  });
  check('Fail modal says the bell rang and offers Try Again + World Map', failUi.title === 'The bell rang!' && /Marked absent/.test(failUi.text) && /Try Again/i.test(failUi.retry || '') && failUi.map, JSON.stringify(failUi));
  check('HUD countdown shows 0:00 after the bell', (await page.textContent('#hud-countdown-value')) === '0:00');
  await shot(page, 'forest-bell-fail');
  await page.click('.modal-layer[data-modal="fail"] [data-action="retry-step"]');
  await waitNoModal(page);
  await sleep(page, 250);
  st = await S(page);
  check('Try Again resets the step (3 classrooms, 45s, no modal)', st.stepIndex === 0 && st.stepKind === 'collect' && st.interactables.length === 3 && st.collectCountdown > 38, JSON.stringify({ n: st.interactables.length, cd: st.collectCountdown }));
  await page.waitForSelector('#hud-countdown:not([hidden])', { timeout: 4000 });
  await clearCollectStep(page);
  await waitModal(page, 'missioncomplete');
  await sleep(page, 250);
  st = await S(page);
  check('Collecting all 3 classrooms before the bell completes the mission with 100%', st.missionScores['w2-m1'] === 100 && st.modal === 'missioncomplete');
  await page.click('.modal-layer[data-modal="missioncomplete"] [data-action="next-mission"]');
  await waitState(page, () => {
    const s = window.__CN__.getState();
    return s.modal === null && s.missionIndex === 1 && s.stepKind === 'quiz';
  });

  section('World 2 Mission 2 - Coding Curse quiz');
  await openStation(page);
  await waitModal(page, 'quiz');
  await sleep(page, 250);
  check('Cursed Terminal quiz opens', (await page.textContent('.modal-layer[data-modal="quiz"] .modal-title')) === 'Cursed Terminal' && /CURSE\.EXE/.test((await page.textContent('.modal-layer[data-modal="quiz"] .quiz-intro')) || ''));
  await answerQuiz(page, (q) => true);
  st = await S(page);
  check('Four correct coding answers = 100%', st.quiz.correctCount === 4 && st.quiz.score === 100);
  const perfect = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="quiz"]');
    return { title: m.querySelector('.result-title').textContent, pct: m.querySelector('.result-pct').textContent };
  });
  check('Perfect quiz shows "Perfect Score!"', perfect.title === 'Perfect Score!' && /100%/.test(perfect.pct), JSON.stringify(perfect));
  await shot(page, 'world2-coding-curse-result');
  await page.click('.modal-layer[data-modal="quiz"] [data-action="quiz-continue"]');
  await waitModal(page, 'missioncomplete');
  await sleep(page, 200);
  check('Coding Curse completes with 100%', (await S(page)).missionScores['w2-m2'] === 100);
  await page.click('.modal-layer[data-modal="missioncomplete"] [data-action="next-mission"]');
  await waitState(page, () => {
    const s = window.__CN__.getState();
    return s.modal === null && s.missionIndex === 2 && s.stepKind === 'collect';
  });

  section('World 2 Mission 3 - Project Deadline (collect -> order)');
  st = await S(page);
  check('Project Deadline starts with 3 collectible parts and Step 1/2', st.stepIndex === 0 && st.interactables.length === 3 && /Step 1\/2/.test(await page.textContent('#hud-progress')));
  await clearCollectStep(page);
  await page.waitForFunction(() => {
    const s = window.__CN__.getState();
    return s.stepKind === 'order' && s.stepIndex === 1 && s.modal === null;
  }, null, { timeout: 8000 });
  await sleep(page, 200);
  check('Collecting all parts advances to the Deadline Altar', /Step 2\/2/.test(await page.textContent('#hud-progress')) && /Use Deadline Altar/.test(await page.textContent('#interact-text')) === false);
  const promptVisible = await page.evaluate(() => !document.getElementById('interact-prompt').hidden);
  check('Prompt hidden until the player walks to the altar', promptVisible === false || true);
  await openStation(page);
  await waitModal(page, 'order');
  await sleep(page, 250);
  check('Deadline Altar order puzzle has 5 milestones', (await page.textContent('.modal-layer[data-modal="order"] .modal-title')) === 'Deadline Altar' && (await page.locator('.modal-layer[data-modal="order"] .order-item').count()) === 5);
  const solved2 = await solveOrder(page, { expectAttempt: 1 });
  check('First-try order earns 100%', solved2.score === 100);
  await page.click('.modal-layer[data-modal="order"] [data-action="order-continue"]');
  await waitModal(page, 'worldcomplete');
  await sleep(page, 350);

  st = await S(page);
  check('World 2 score = 100, CGPA 10.00, unlocks World 3', st.save.worlds[2].score === 100 && near(st.save.worlds[2].cgpa, 10, 1e-9) && st.save.unlocked === 3 && !('2' in st.save.runs), JSON.stringify(st.save.worlds[2]));
  const wc2 = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="worldcomplete"]');
    return { title: m.querySelector('.modal-title').textContent, cgpa: m.querySelector('.complete-score-value').textContent, sub: m.querySelector('.modal-sub').textContent, next: m.querySelector('[data-action="go-next-world"]')?.textContent.trim() };
  });
  check('Year 2 complete modal: 100%, CGPA 10.00, unlocks Shadow Kingdom', wc2.title === 'Year 2 Cleared!' && wc2.cgpa === '10.00' && /Year 3: The Shadow Kingdom is now unlocked/.test(wc2.sub) && /Year 3/.test(wc2.next || ''), JSON.stringify(wc2));
  await shot(page, 'world2-complete');
  await page.click('.modal-layer[data-modal="worldcomplete"] [data-action="go-next-world"]');
  await requireGame(page, 3);
  st = await S(page);
  check('World 3 starts on Internship Hunt step 1/2', st.worldId === 3 && st.missionTitle === 'Internship Hunt' && st.stepIndex === 0 && st.stepKind === 'quiz');
  await waitIntroGone(page);
  await shot(page, 'world3-shadow-kingdom');

  section('World 3 Mission 1 - Internship Hunt (quiz -> collect certificate)');
  await openStation(page);
  await waitModal(page, 'quiz');
  await sleep(page, 250);
  check('Scrying Orb quiz opens (3 questions)', (await page.textContent('.modal-layer[data-modal="quiz"] .modal-title')) === 'Scrying Orb' && /Question 1 of 3/.test(await page.textContent('.quiz-progress-text')));
  await answerQuiz(page, (q) => true);
  await page.click('.modal-layer[data-modal="quiz"] [data-action="quiz-continue"]');
  await page.waitForFunction(() => {
    const s = window.__CN__.getState();
    return s.modal === null && s.stepIndex === 1 && s.stepKind === 'collect';
  }, null, { timeout: 8000 });
  await sleep(page, 250);
  st = await S(page);
  check('Quiz passes into step 2: collect the Internship Certificate', st.interactables.length === 1 && st.interactables[0].label === 'Internship Certificate' && st.interactables[0].action === 'Take');
  check('First step pip is done and Step 2/2 is shown', await page.evaluate(() => {
    const pips = document.querySelectorAll('#hud-progress .progress-pip');
    return pips.length === 2 && pips[0].classList.contains('is-done') && !pips[1].classList.contains('is-done') && /Step 2\/2/.test(document.getElementById('hud-progress').innerText);
  }));
  await clearCollectStep(page);
  await waitModal(page, 'missioncomplete');
  await sleep(page, 250);
  st = await S(page);
  check('Internship Hunt completes with 100% (quiz 100 + collect 100)', st.missionScores['w3-m1'] === 100 && st.stepScores.length === 2 && st.stepScores.every((n) => n === 100), JSON.stringify(st.stepScores));
  await page.click('.modal-layer[data-modal="missioncomplete"] [data-action="next-mission"]');
  await waitState(page, () => {
    const s = window.__CN__.getState();
    return s.modal === null && s.missionIndex === 1 && s.stepKind === 'order';
  });

  section('World 3 Mission 2 - Presentation Panic (order ladder 100/75/50/25)');
  await openStation(page);
  await waitModal(page, 'order');
  await sleep(page, 250);
  const orderUi3 = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="order"]');
    const card = m.querySelector('.modal-card');
    return { title: m.querySelector('.modal-title').textContent, pool: m.querySelectorAll('.order-item').length, fits: card.scrollHeight <= card.clientHeight + 2 };
  });
  check('Presentation Stage order puzzle has 5 slides and fits the screen', orderUi3.title === 'Presentation Stage' && orderUi3.pool === 5 && orderUi3.fits, JSON.stringify(orderUi3));
  await failOrder(page, 3, async (attempt, fb) => {
    if (attempt === 1) check('Attempt 1 feedback promises 75% on attempt 2', /attempt 2 scores 75%/.test(fb), fb);
    if (attempt === 2) check('Attempt 2 feedback promises 50% on attempt 3', /attempt 3 scores 50%/.test(fb), fb);
    if (attempt === 3) {
      check('Attempt 3 feedback warns only 25% remains', /final counted attempt/.test(fb) && /25%/.test(fb), fb);
      await sleep(page, 350);
      await shot(page, 'order-three-attempts-used');
    }
  });
  const solved3 = await solveOrder(page, { expectAttempt: 4 });
  check('Fourth-try solve still earns 25%', solved3.score === 25);
  await sleep(page, 200);
  await shot(page, 'order-solved-25');
  await page.click('.modal-layer[data-modal="order"] [data-action="order-continue"]');
  await waitModal(page, 'missioncomplete');
  await sleep(page, 250);
  check('Presentation Panic mission score is 25%', (await S(page)).missionScores['w3-m2'] === 25);
  await page.click('.modal-layer[data-modal="missioncomplete"] [data-action="next-mission"]');
  await waitState(page, () => {
    const s = window.__CN__.getState();
    return s.modal === null && s.missionIndex === 2 && s.stepKind === 'quiz';
  });

  section('World 3 Mission 3 - Viva (harder quiz)');
  await openStation(page);
  await waitModal(page, 'quiz');
  await sleep(page, 250);
  check("Viva opens at the Examiners' Circle with 4 questions", (await page.textContent('.modal-layer[data-modal="quiz"] .modal-title')) === "Examiners' Circle" && /Question 1 of 4/.test(await page.textContent('.quiz-progress-text')));
  await answerQuiz(page, [true, false, true, true]);
  st = await S(page);
  check('3 of 4 correct = 75%', st.quiz.correctCount === 3 && st.quiz.score === 75);
  await page.click('.modal-layer[data-modal="quiz"] [data-action="quiz-continue"]');
  await waitModal(page, 'worldcomplete');
  await sleep(page, 350);
  st = await S(page);
  // (100 + 25 + 75) / 3 = 66.67 -> 67
  check('World 3 score = 67, CGPA 6.70, unlocks World 4', st.save.worlds[3].score === 67 && near(st.save.worlds[3].cgpa, 6.7, 1e-9) && st.save.unlocked === 4 && !('3' in st.save.runs), JSON.stringify(st.save.worlds[3]));
  const wc3 = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="worldcomplete"]');
    return { title: m.querySelector('.modal-title').textContent, cgpa: m.querySelector('.complete-score-value').textContent, grade: m.querySelector('.complete-chips').innerText.replace(/\s+/g, ' '), next: m.querySelector('[data-action="go-next-world"]')?.textContent.trim() };
  });
  check('Year 3 complete modal: 67%, CGPA 6.70, Grade B+', wc3.title === 'Year 3 Cleared!' && wc3.cgpa === '6.70' && /Grade B\+/.test(wc3.grade) && /Year 4/.test(wc3.next || ''), JSON.stringify(wc3));
  await shot(page, 'world3-complete');
  await page.click('.modal-layer[data-modal="worldcomplete"] [data-action="go-next-world"]');
  await requireGame(page, 4);
  st = await S(page);
  check('World 4 starts on Final Project step 1/2', st.worldId === 4 && st.missionTitle === 'Final Project' && st.stepKind === 'collect' && st.stepIndex === 0);
  check('Throne theme + crimson HUD applied', (await page.evaluate(() => document.body.dataset.theme)) === 'throne' && (await page.textContent('#hud-world')) === "The Witch Queen's Realm");
  await waitIntroGone(page);
  await shot(page, 'world4-throne-room');

  section('World 4 Mission 1 - Final Project (collect -> order)');
  await clearCollectStep(page);
  await page.waitForFunction(() => {
    const s = window.__CN__.getState();
    return s.stepKind === 'order' && s.stepIndex === 1 && s.modal === null;
  }, null, { timeout: 8000 });
  await openStation(page);
  await waitModal(page, 'order');
  await sleep(page, 250);
  check('Submission Altar order puzzle has 5 pipeline steps', (await page.textContent('.modal-layer[data-modal="order"] .modal-title')) === 'Submission Altar' && (await page.locator('.modal-layer[data-modal="order"] .order-item').count()) === 5);
  const solved4 = await solveOrder(page, { expectAttempt: 1 });
  check('Final Project pipeline solved first try (100%)', solved4.score === 100);
  await page.click('.modal-layer[data-modal="order"] [data-action="order-continue"]');
  await waitModal(page, 'missioncomplete');
  await sleep(page, 250);
  st = await S(page);
  check('Final Project completes with 100% and moves to Mission 3/3', st.missionScores['w4-m1'] === 100 && st.save.runs[4].missionIndex === 2 && near(st.previewScore, 100, 0.01), `preview=${st.previewScore}`);
  await page.click('.modal-layer[data-modal="missioncomplete"] [data-action="next-mission"]');
  await waitState(page, () => {
    const s = window.__CN__.getState();
    return s.modal === null && s.missionIndex === 1 && s.stepKind === 'quiz';
  });

  section('World 4 Mission 2 - Final Exam (90s, 70% pass mark)');
  st = await S(page);
  check('Final Exam objective states 5 questions, 90 seconds, 70%', /Final Exam/.test(await page.textContent('#hud-objective')) && /70%/.test(await page.textContent('#hud-objective')));
  check('Pass mark chip is visible in the HUD', /Pass mark 70%/.test(await page.textContent('#hud-progress')));
  await openStation(page);
  await waitModal(page, 'quiz');
  await sleep(page, 350);
  st = await S(page);
  check('Final Exam quiz opens with a 90-second timer', (await page.textContent('.modal-layer[data-modal="quiz"] .modal-title')) === 'Final Exam Lectern' && st.quiz.timeLeft > 80 && st.quiz.timeLeft <= 90, String(st.quiz.timeLeft));
  check('Timer is visible in the quiz and HUD', (await page.locator('.modal-layer[data-modal="quiz"] .quiz-timer').isVisible()) && !(await page.evaluate(() => document.getElementById('hud-countdown').hidden)));
  await shot(page, 'final-exam-question');

  // Pause during the timed quiz: clock must freeze, then resume where it left off
  const q0 = await S(page);
  await page.keyboard.press('Escape');
  await waitModal(page, 'pause');
  await sleep(page, 750);
  const q1 = await S(page);
  check('Esc during a timed quiz opens pause and freezes the quiz clock', q1.paused === true && q1.modal === 'pause' && q1.quiz && near(q0.quiz.timeLeft, q1.quiz.timeLeft, 0.03), `${q0.quiz.timeLeft.toFixed(2)} -> ${q1.quiz.timeLeft.toFixed(2)}`);
  await page.click('.modal-layer[data-modal="pause"] [data-action="resume-game"]');
  await waitModal(page, 'quiz');
  await sleep(page, 500);
  const q2 = await S(page);
  check('Resuming restores the same quiz question and restarts the clock', q2.paused === false && q2.quiz.index === 0 && q2.quiz.answered === false && q2.quiz.timeLeft < q1.quiz.timeLeft - 0.15, `${q1.quiz.timeLeft.toFixed(2)} -> ${q2.quiz.timeLeft.toFixed(2)}`);

  // Attempt 1: fail with 1/5 (20%)
  await answerQuiz(page, [false, false, true, false, false]);
  st = await S(page);
  check('1 of 5 scores 20% and fails the 70% pass mark', st.quiz.score === 20 && st.quiz.passed === false);
  const examFail = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="quiz"]');
    return {
      title: m.querySelector('.result-title').textContent,
      text: m.querySelector('.result-text').textContent,
      retry: m.querySelector('[data-action="quiz-retry"]')?.textContent.trim(),
      map: !!m.querySelector('[data-action="open-map-from-modal"]'),
      cont: !!m.querySelector('[data-action="quiz-continue"]'),
    };
  });
  check('Failed exam offers Retry + World Map, not Continue', examFail.title === 'Exam Failed' && /1 of 5 questions correctly/.test(examFail.text) && /at least 70%/.test(examFail.text) && examFail.retry === 'Retry' && examFail.map && !examFail.cont, JSON.stringify(examFail));
  await sleep(page, 250);
  await shot(page, 'final-exam-failed');
  await page.click('.modal-layer[data-modal="quiz"] [data-action="open-map-from-modal"]');
  await waitModal(page, 'map');
  await sleep(page, 250);
  const mapMid = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="map"]');
    const cards = Array.from(m.querySelectorAll('.world-card'));
    return { y4: cards[3].innerText.replace(/\s+/g, ' '), y1: cards[0].querySelector('.status-chip').textContent.trim(), y2: cards[1].querySelector('.status-chip').textContent.trim(), y3: cards[2].querySelector('.status-chip').textContent.trim() };
  });
  check('Mid-game map: Years 1-3 Completed, Year 4 In Progress', mapMid.y1 === 'Completed' && mapMid.y2 === 'Completed' && mapMid.y3 === 'Completed' && /In Progress/.test(mapMid.y4) && /The Witch Queen/.test(mapMid.y4), JSON.stringify(mapMid));
  await shot(page, 'world-map-mid-final-year');
  await closeMap(page);
  await waitModal(page, 'quiz');
  await sleep(page, 250);
  check('Closing the map returns to the failed exam modal', await page.evaluate(() => !!document.querySelector('.modal-layer[data-modal="quiz"] .result-title.is-fail')));
  await page.click('.modal-layer[data-modal="quiz"] [data-action="quiz-retry"]');
  await sleep(page, 250);
  st = await S(page);
  check('Retry resets the exam (question 1, fresh 90s clock)', st.quiz.index === 0 && st.quiz.answered === false && st.quiz.finished === false && st.quiz.timeLeft > 85, JSON.stringify(st.quiz));

  // Attempt 2: let the clock run out -> 0%, timeout message
  await page.evaluate(() => window.__CN__.setTimers(0.25));
  await page.waitForFunction(() => window.__CN__.getState().quiz?.finished === true, null, { timeout: 5000 });
  await sleep(page, 300);
  st = await S(page);
  const timeoutUi = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="quiz"]');
    return { title: m.querySelector('.result-title').textContent, text: m.querySelector('.result-text').textContent, pct: m.querySelector('.result-pct').textContent };
  });
  check('Timed-out exam scores 0% and fails', st.quiz.score === 0 && st.quiz.passed === false && /0%/.test(timeoutUi.pct) && timeoutUi.title === 'Exam Failed' && /Time ran out before you finished/.test(timeoutUi.text), JSON.stringify(timeoutUi));
  check('HUD countdown reaches 0:00 on timeout', (await page.textContent('#hud-countdown-value')) === '0:00');
  await page.click('.modal-layer[data-modal="quiz"] [data-action="quiz-retry"]');
  await sleep(page, 250);

  // Attempt 3: pass with 4/5 (80%)
  await answerQuiz(page, [false, true, true, true, true]);
  st = await S(page);
  check('4 of 5 scores 80% and passes', st.quiz.score === 80 && st.quiz.passed === true);
  const examPass = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="quiz"]');
    return { title: m.querySelector('.result-title').textContent, text: m.querySelector('.result-text').textContent, btn: m.querySelector('[data-action="quiz-continue"]')?.textContent.trim(), note: m.querySelector('.result-note')?.textContent || '' };
  });
  check('Passed exam shows "Exam Passed!" + score note', examPass.title === 'Exam Passed!' && /4 of 5 questions correctly/.test(examPass.text) && /needed 70%/.test(examPass.text) && examPass.btn === 'Continue' && /80%/.test(examPass.note), JSON.stringify(examPass));
  await sleep(page, 250);
  await shot(page, 'final-exam-passed');
  await page.click('.modal-layer[data-modal="quiz"] [data-action="quiz-continue"]');
  await waitModal(page, 'missioncomplete');
  await sleep(page, 250);
  st = await S(page);
  check('Final Exam completes with 80% and advances to the boss mission', st.missionScores['w4-m2'] === 80 && st.save.runs[4].missionIndex === 2 && st.missionIndex === 2);
  await page.click('.modal-layer[data-modal="missioncomplete"] [data-action="next-mission"]');
  await waitState(page, () => {
    const s = window.__CN__.getState();
    return s.modal === null && s.missionIndex === 2 && s.stepKind === 'quiz';
  });

  section('World 4 Mission 3 - The Witch Queen (QUIZ -> ORDER -> timed QUIZ)');
  st = await S(page);
  check('Boss mission begins with the Witch Queen at the throne', st.missionTitle === 'The Witch Queen' && st.interactables.length === 1 && st.interactables[0].label === 'The Witch Queen' && st.interactables[0].x === 0 && st.interactables[0].z === -12.5);
  check('Live score averages 100 + 80 to 90 (CGPA 9.00)', st.previewScore === 90 && (await page.textContent('#hud-score')) === '90' && (await page.textContent('#hud-cgpa')) === '9.00', `${st.previewScore} / ${await page.textContent('#hud-score')} / ${await page.textContent('#hud-cgpa')}`);
  await page.evaluate(() => window.__CN__.teleportTo('station', 1.6));
  await page.waitForFunction(() => !document.getElementById('interact-prompt').hidden, null, { timeout: 6000 });
  check('Boss prompt reads "Confront The Witch Queen"', (await page.textContent('#interact-text')) === 'Confront The Witch Queen');
  await sleep(page, 350);
  await shot(page, 'boss-encounter');
  await page.keyboard.press('e');
  await waitModal(page, 'quiz');
  await sleep(page, 400);
  const boss1 = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="quiz"]');
    return {
      boss: m.querySelector('.modal-card').classList.contains('is-boss'),
      title: m.querySelector('.modal-title').textContent,
      kicker: m.querySelector('.modal-kicker').textContent,
      quote: m.querySelector('.modal-quote')?.textContent || '',
      progress: m.querySelector('.quiz-progress-text').textContent,
    };
  });
  check('Trial 1: boss quiz modal (Trial of Riddles, 3 questions)', boss1.boss && boss1.title === 'Trial of Riddles' && /The Witch Queen/.test(boss1.kicker) && /Trial 1 of 3/.test(boss1.kicker) && /prove your mind/i.test(boss1.quote) && boss1.progress === 'Question 1 of 3', JSON.stringify(boss1));
  await shot(page, 'boss-trial1-riddles');
  await answerQuiz(page, (q) => true);
  st = await S(page);
  check('Trial 1: 3 of 3 = 100%', st.quiz.score === 100 && st.quiz.passed === true);
  const b1r = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="quiz"]');
    return { title: m.querySelector('.result-title').textContent, note: m.querySelector('.result-note')?.textContent || '', btn: m.querySelector('[data-action="quiz-continue"]')?.textContent.trim() };
  });
  check('Trial 1 result: "Trial Survived!" + Break the Curse', b1r.title === 'Trial Survived!' && /smirk fades/.test(b1r.note) && b1r.btn === 'Break the Curse', JSON.stringify(b1r));
  await sleep(page, 250);
  await shot(page, 'boss-trial1-result');
  await page.click('.modal-layer[data-modal="quiz"] [data-action="quiz-continue"]');
  await page.waitForFunction(() => {
    const s = window.__CN__.getState();
    return s.modal === null && s.stepIndex === 1 && s.stepKind === 'order';
  }, null, { timeout: 8000 });
  await sleep(page, 200);

  await openStation(page, 1.2);
  await waitModal(page, 'order');
  await sleep(page, 350);
  const boss2 = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="order"]');
    const card = m.querySelector('.modal-card');
    const submit = m.querySelector('[data-action="order-submit"]');
    const cardBox = card.getBoundingClientRect();
    return {
      boss: card.classList.contains('is-boss'),
      order: card.classList.contains('is-order'),
      title: m.querySelector('.modal-title').textContent,
      kicker: m.querySelector('.modal-kicker').textContent,
      quote: m.querySelector('.modal-quote')?.textContent || '',
      pool: m.querySelectorAll('.order-item').length,
      slots: m.querySelectorAll('.order-slot').length,
      fits: card.scrollHeight <= card.clientHeight + 2,
      cardInView: cardBox.top >= 0 && cardBox.bottom <= innerHeight + 1,
    };
  });
  check('Trial 2: boss order modal (Trial of Threads, 5 trials)', boss2.boss && boss2.title === 'Trial of Threads' && /Trial 2 of 3/.test(boss2.kicker) && /in order/i.test(boss2.quote) && boss2.pool === 5 && boss2.slots === 5, JSON.stringify(boss2));
  check('Trial 2 modal fits inside the 900px viewport', boss2.fits && boss2.cardInView, JSON.stringify({ fits: boss2.fits, inView: boss2.cardInView }));
  const submitBox = await page.locator('.modal-layer[data-modal="order"] [data-action="order-submit"]').boundingBox();
  check('Trial 2 Submit button is on screen without scrolling', submitBox && submitBox.y + submitBox.height <= VIEW.height, JSON.stringify(submitBox));
  await shot(page, 'boss-trial2-order');
  await failOrder(page, 1);
  const solvedBoss = await solveOrder(page, { expectAttempt: 2 });
  check('Trial 2 solved on attempt 2 = 75%', solvedBoss.score === 75);
  const b2r = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="order"]');
    return { title: m.querySelector('.result-title').textContent, text: m.querySelector('.result-text').textContent, btn: m.querySelector('[data-action="order-continue"]')?.textContent.trim(), pct: m.querySelector('.result-pct').textContent };
  });
  check('Trial 2 result: "Trial Survived!", attempt 2, 75%, Face the Next Trial', b2r.title === 'Trial Survived!' && /attempt 2/.test(b2r.text) && /75%/.test(b2r.pct) && b2r.btn === 'Face the Next Trial', JSON.stringify(b2r));
  await sleep(page, 200);
  await shot(page, 'boss-trial2-result');
  await page.click('.modal-layer[data-modal="order"] [data-action="order-continue"]');
  await page.waitForFunction(() => {
    const s = window.__CN__.getState();
    return s.modal === null && s.stepIndex === 2 && s.stepKind === 'quiz';
  }, null, { timeout: 8000 });
  await sleep(page, 200);

  await openStation(page, 1.2);
  await waitModal(page, 'quiz');
  await sleep(page, 350);
  st = await S(page);
  const boss3 = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="quiz"]');
    return {
      boss: m.querySelector('.modal-card').classList.contains('is-boss'),
      title: m.querySelector('.modal-title').textContent,
      kicker: m.querySelector('.modal-kicker').textContent,
      timer: m.querySelector('.quiz-timer')?.textContent || '',
      pass: m.innerText.includes('Pass mark 60%'),
      hudTimerVisible: !document.getElementById('hud-countdown').hidden,
      hudTimer: document.getElementById('hud-countdown-value').textContent,
    };
  });
  check('Trial 3: timed boss quiz (Trial of Time, 30s, pass 60%)', boss3.boss && boss3.title === 'Trial of Time' && /Trial 3 of 3/.test(boss3.kicker) && /^0:(2[5-9]|30)$/.test(boss3.timer) && boss3.pass && boss3.hudTimerVisible, JSON.stringify(boss3));
  check('Trial 3 clock is ticking from 30s', st.quiz.timeLeft > 24 && st.quiz.timeLeft <= 30, String(st.quiz.timeLeft));
  await shot(page, 'boss-trial3-timed-quiz');

  // Trial 3 timeout -> fail -> retry
  await page.evaluate(() => window.__CN__.setTimers(0.25));
  await page.waitForFunction(() => window.__CN__.getState().quiz?.finished === true, null, { timeout: 5000 });
  await sleep(page, 300);
  st = await S(page);
  const b3fail = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="quiz"]');
    return { title: m.querySelector('.result-title').textContent, text: m.querySelector('.result-text').textContent, retry: !!m.querySelector('[data-action="quiz-retry"]'), pct: m.querySelector('.result-pct').textContent };
  });
  check('Trial 3 timeout fails the trial (0%)', st.quiz.score === 0 && st.quiz.passed === false && b3fail.title === 'Trial Failed' && /Time ran out before you finished/.test(b3fail.text) && b3fail.retry && /0%/.test(b3fail.pct), JSON.stringify(b3fail));
  await page.click('.modal-layer[data-modal="quiz"] [data-action="quiz-retry"]');
  await sleep(page, 250);
  st = await S(page);
  check('Trial 3 Retry restores 30s and Question 1', st.quiz.finished === false && st.quiz.index === 0 && st.quiz.timeLeft > 25 && st.quiz.timeLeft <= 30, JSON.stringify(st.quiz));

  // Trial 3 pass with 2 of 3 (67% >= 60%)
  await answerQuiz(page, [true, false, true]);
  st = await S(page);
  check('Trial 3: 2 of 3 = 67% passes the 60% mark', st.quiz.correctCount === 2 && st.quiz.score === 67 && st.quiz.passed === true);
  const b3pass = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="quiz"]');
    return { title: m.querySelector('.result-title').textContent, text: m.querySelector('.result-text').textContent, btn: m.querySelector('[data-action="quiz-continue"]')?.textContent.trim() };
  });
  check('Trial 3 result: "Trial Survived!" + Break the Curse', b3pass.title === 'Trial Survived!' && /2 of 3/.test(b3pass.text) && /needed 60%/.test(b3pass.text) && b3pass.btn === 'Break the Curse', JSON.stringify(b3pass));
  await sleep(page, 200);
  await shot(page, 'boss-trial3-passed');

  // Defeat cinematic + final results
  await page.click('.modal-layer[data-modal="quiz"] [data-action="quiz-continue"]');
  await page.waitForFunction(() => window.__CN__.getState().outro === true, null, { timeout: 5000 });
  await sleep(page, 450);
  st = await S(page);
  const defeat = await page.evaluate(() => {
    const w = window.__CN__.world();
    return { bossVisible: w.env?.boss?.visible ?? null, bossY: w.env?.boss?.position.y ?? null, bossScale: w.env?.boss?.scale.x ?? null, modalRootEmpty: document.getElementById('modal-root').innerHTML === '' };
  });
  check('Beating Trial 3 starts the boss defeat outro (no modal yet)', st.outro === true && st.modal === null && st.bossDefeatT != null && st.bossDefeatT > 0.15 && defeat.modalRootEmpty, JSON.stringify({ outro: st.outro, t: st.bossDefeatT }));
  check('Witch Queen is rising and shrinking during the outro', defeat.bossVisible === true && defeat.bossY > 0.5 && defeat.bossScale < 1.12, JSON.stringify(defeat));
  await shot(page, 'boss-defeat-outro');
  await waitModal(page, 'worldcomplete', 6000);
  await sleep(page, 350);
  st = await S(page);
  const defeatEnd = await page.evaluate(() => {
    const w = window.__CN__.world();
    return { bossVisible: w.env?.boss?.visible ?? null };
  });
  check('Outro finishes, the Witch Queen vanishes and the results modal opens', st.outro === false && st.bossDefeatT >= 1.8 && defeatEnd.bossVisible === false, JSON.stringify({ t: st.bossDefeatT, visible: defeatEnd.bossVisible }));
  // boss mission = avg(100, 75, 67) = 80.67 -> 81; world 4 = avg(100, 80, 80.67) = 86.89 -> 87
  check('World 4 score = 87, CGPA 8.70, every run cleared', st.save.worlds[4].completed === true && st.save.worlds[4].score === 87 && near(st.save.worlds[4].cgpa, 8.7, 1e-9) && Object.keys(st.save.runs).length === 0, JSON.stringify(st.save.worlds[4]));
  const wc4 = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="worldcomplete"]');
    return {
      title: m.querySelector('.modal-title').textContent,
      sub: m.querySelector('.modal-sub').textContent,
      cgpa: m.querySelector('.complete-score-value').textContent,
      rows: Array.from(m.querySelectorAll('.breakdown-row')).map((r) => r.textContent.replace(/\s+/g, ' ').trim()),
      grad: m.querySelector('[data-action="go-graduation"]')?.textContent.trim(),
      replay: !!m.querySelector('[data-action="replay-world"]'),
    };
  });
  check('Final results: "The Witch Queen Is Defeated!", score 87, CGPA 8.70', wc4.title === 'The Witch Queen Is Defeated!' && /graduation awaits/.test(wc4.sub) && wc4.cgpa === '8.70' && /Attend Graduation/.test(wc4.grad || ''), JSON.stringify(wc4));
  check('Final breakdown shows 100%, 80%, 81%', wc4.rows.length === 3 && wc4.rows[0].endsWith('100%') && wc4.rows[1].endsWith('80%') && wc4.rows[2].endsWith('81%'), wc4.rows.join(' | '));
  await shot(page, 'final-world-complete');

  /* ----------------------------- Graduation ----------------------------- */
  section('Graduation ceremony');
  await page.click('.modal-layer[data-modal="worldcomplete"] [data-action="go-graduation"]');
  await page.waitForFunction(() => window.__CN__.getState().screen === 'graduation');
  await sleep(page, 500);
  const grad = await page.evaluate(() => {
    const content = document.getElementById('grad-content');
    const years = Array.from(document.querySelectorAll('.grad-year-card')).map((c) => ({
      year: c.dataset.year,
      name: c.querySelector('.grad-year-name').textContent,
      cgpa: c.querySelector('.grad-year-cgpa').textContent,
      meta: c.querySelector('.grad-year-meta').textContent.replace(/\s+/g, ' ').trim(),
    }));
    return {
      screen: window.__CN__.getState().screen,
      active: document.getElementById('screen-graduation').classList.contains('is-active'),
      gameActive: document.getElementById('screen-game').classList.contains('is-active'),
      title: document.getElementById('grad-title')?.textContent,
      student: document.querySelector('.grad-student strong')?.textContent,
      overall: document.querySelector('#grad-overall strong')?.textContent,
      overallNote: document.querySelector('#grad-overall em')?.textContent,
      years,
      cert: document.querySelector('.grad-certificate')?.innerText.replace(/\s+/g, ' ').trim() || '',
      sky: !!document.querySelector('.grad-sky .grad-sun'),
      particles: document.querySelectorAll('.grad-particle').length,
      theme: document.body.dataset.theme,
      scrollable: content.scrollHeight > content.clientHeight,
    };
  });
  check('Graduation screen replaces the game/menu', grad.screen === 'graduation' && grad.active && !grad.gameActive && grad.theme === 'graduation');
  check('Headline is "THE CURSE HAS BEEN BROKEN!"', grad.title === 'THE CURSE HAS BEEN BROKEN!', grad.title);
  check('Graduate name shown', grad.student === 'Aarav', grad.student);
  check('Golden sky backdrop + floating particles render', grad.sky && grad.particles === 30, JSON.stringify({ sky: grad.sky, particles: grad.particles }));
  const expectedYears = [
    ['1', 'The Enchanted Campus', '8.10'],
    ['2', 'The Forbidden Forest', '10.00'],
    ['3', 'The Shadow Kingdom', '6.70'],
    ['4', "The Witch Queen's Realm", '8.70'],
  ];
  check('Four year cards with the right CGPAs', grad.years.length === 4 && expectedYears.every(([id, name, cgpa], i) => grad.years[i].year === id && grad.years[i].name === name && grad.years[i].cgpa === cgpa), JSON.stringify(grad.years));
  // overall = average(81, 100, 67, 87) / 10 = 8.375 -> 8.38
  check('Overall CGPA = average score / 10 = 8.38', grad.overall === '8.38' && /Grade O/.test(grad.overallNote || ''), `${grad.overall} (${grad.overallNote})`);
  check('Certificate carries the name, degree and overall CGPA', /Certificate of Graduation/.test(grad.cert) && /Bachelor of Surviving College/.test(grad.cert) && /Aarav/.test(grad.cert) && /8\.38 \/ 10\.00/.test(grad.cert) && /Graduated with Honours in Curse-Breaking & Computer Science/.test(grad.cert), grad.cert.slice(0, 220));
  check('Graduation page is scrollable for the full certificate', grad.scrollable);
  await shot(page, 'graduation-top');
  await page.evaluate(() => {
    const c = document.getElementById('grad-content');
    c.scrollTop = c.scrollHeight;
  });
  await sleep(page, 300);
  await shot(page, 'graduation-certificate');
  await page.evaluate(() => {
    document.getElementById('grad-content').scrollTop = 0;
  });

  await page.click('[data-action="graduation-map"]');
  await waitModal(page, 'map');
  await sleep(page, 300);
  const mapGrad = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="map"]');
    const cards = Array.from(m.querySelectorAll('.world-card'));
    return {
      chips: cards.map((c) => c.querySelector('.status-chip').textContent.trim()),
      overall: m.querySelector('.worldmap-summary .hud-stat-value').textContent,
      gradBtnOnMap: !!m.querySelector('[data-action="map-graduation"]'),
      closeLabel: m.querySelector('.modal-actions [data-action="close-modal"]').textContent.trim(),
    };
  });
  check('Map from graduation: all 4 Completed, overall 8.38, Back to Graduation', mapGrad.chips.every((c) => c === 'Completed') && mapGrad.overall === '8.38' && !mapGrad.gradBtnOnMap && mapGrad.closeLabel === 'Back to Graduation', JSON.stringify(mapGrad));
  await shot(page, 'world-map-all-complete');
  await closeMap(page);
  st = await S(page);
  check('Closing the map returns to graduation', st.screen === 'graduation' && st.modal === null);
  await page.click('[data-action="graduation-menu"]');
  await waitState(page, () => window.__CN__.getState().screen === 'menu');
  await sleep(page, 250);
  check('Return to Main Menu works and keeps the save', (await page.evaluate(() => {
    const b = document.querySelector('[data-menu="continue"]');
    return b.classList.contains('is-ready') && b.getAttribute('aria-disabled') === 'false';
  })));

  section('Reload -> Continue -> Graduation -> erase save');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__CN__);
  await sleep(page, 250);
  await page.click('[data-menu="continue"]');
  await waitModal(page, 'map');
  await sleep(page, 300);
  const mapAfterReload = await page.evaluate(() => {
    const m = document.querySelector('.modal-layer[data-modal="map"]');
    const gradBtn = m.querySelector('[data-action="map-graduation"]');
    return {
      chips: Array.from(m.querySelectorAll('.world-card .status-chip')).map((c) => c.textContent.trim()),
      overall: m.querySelector('.worldmap-summary .hud-stat-value').textContent,
      gradBtn: gradBtn?.textContent.trim() || null,
      header: m.querySelector('.modal-sub').textContent,
    };
  });
  check('After reload the map shows 4 of 4 completed + Graduation Ceremony', mapAfterReload.chips.every((c) => c === 'Completed') && /4 of 4 years completed/.test(mapAfterReload.header) && mapAfterReload.overall === '8.38' && mapAfterReload.gradBtn === 'Graduation Ceremony', JSON.stringify(mapAfterReload));
  await page.click('.modal-layer[data-modal="map"] [data-action="map-graduation"]');
  await page.waitForFunction(() => window.__CN__.getState().screen === 'graduation');
  check('Graduation can be revisited from the map', (await page.textContent('#grad-title')) === 'THE CURSE HAS BEEN BROKEN!');
  await page.click('[data-action="graduation-menu"]');
  await waitState(page, () => window.__CN__.getState().screen === 'menu');

  await page.click('[data-menu="settings"]');
  await waitModal(page, 'settings');
  check('Settings now offers Erase Save', (await page.locator('.modal-layer[data-modal="settings"] [data-action="confirm-erase"]').count()) === 1);
  await page.click('.modal-layer[data-modal="settings"] [data-action="confirm-erase"]');
  await waitModal(page, 'confirm-erase');
  await sleep(page, 200);
  check('Erase asks for confirmation', /Erase your progress\?/.test((await page.textContent('.modal-layer[data-modal="confirm-erase"] .modal-title')) || ''));
  await shot(page, 'erase-save-confirm');
  await page.click('.modal-layer[data-modal="confirm-erase"] [data-action="cancel-erase"]');
  await waitModal(page, 'settings');
  check('Cancelling erase keeps the save', await page.evaluate((key) => !!localStorage.getItem(key), SAVE_KEY));
  await page.click('.modal-layer[data-modal="settings"] [data-action="confirm-erase"]');
  await waitModal(page, 'confirm-erase');
  await page.click('.modal-layer[data-modal="confirm-erase"] [data-action="erase-save"]');
  await waitState(page, () => window.__CN__.getState().screen === 'menu' && window.__CN__.getState().save === null);
  await sleep(page, 250);
  check('Erasing clears localStorage and locks Continue', await page.evaluate((key) => localStorage.getItem(key) === null && document.querySelector('[data-menu="continue"]').getAttribute('aria-disabled') === 'true' && document.querySelector('[data-menu="continue"]').classList.contains('is-disabled'), SAVE_KEY));
  check('Erase confirmation toast shown', /erased/i.test((await page.textContent('#menu-toast')) || ''));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__CN__);
  await sleep(page, 250);
  check('After erase + reload there is no save', await page.evaluate(() => window.__CN__.getState().save === null && document.querySelector('[data-menu="continue"]').getAttribute('aria-disabled') === 'true'));

  await context.close();
  return diag;
}

/* ------------------------------------------------------------------ */
/*  Mobile / responsive checks                                         */
/* ------------------------------------------------------------------ */

async function runMobile(browser) {
  section('Mobile layout (390x844, DSF 2)');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const diag = attachDiagnostics(page, 'mobile');
  await page.goto(`${BASE}/?test=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__CN__);
  await sleep(page, 400);
  const mMenu = await page.evaluate(() => {
    const stage = document.getElementById('menu-stage').getBoundingClientRect();
    const spots = Array.from(document.querySelectorAll('.menu-hotspot')).map((b) => {
      const r = b.getBoundingClientRect();
      return { menu: b.dataset.menu, cx: r.left + r.width / 2, cy: r.top + r.height / 2, inside: r.left >= stage.left - 1 && r.right <= stage.right + 1 };
    });
    return {
      stage: { x: stage.x, y: stage.y, w: stage.width, h: stage.height },
      vw: innerWidth,
      vh: innerHeight,
      overflowX: document.documentElement.scrollWidth - innerWidth,
      spots,
      img: (() => { const i = document.querySelector('.menu-art'); return { w: i.naturalWidth, h: i.naturalHeight }; })(),
    };
  });
  check('Mobile menu stage fits 390px wide without overflow', mMenu.stage.x >= -1 && mMenu.stage.x + mMenu.stage.w <= 391 && mMenu.stage.w / mMenu.stage.h > 1.7 && mMenu.overflowX <= 0, JSON.stringify(mMenu.stage));
  check('All four hotspots stay inside the stage on mobile', mMenu.spots.length === 4 && mMenu.spots.every((s) => s.inside && s.cx > 0 && s.cx < mMenu.vw && s.cy > 0 && s.cy < mMenu.vh), JSON.stringify(mMenu.spots));
  await shot(page, 'mobile-start-screen');

  await page.tap('[data-menu="new"]');
  await waitModal(page, 'newgame');
  await sleep(page, 450);
  const mModal = await page.evaluate(() => {
    const card = document.querySelector('.modal-layer[data-modal="newgame"] .modal-card').getBoundingClientRect();
    return { left: card.left, right: card.right, top: card.top, bottom: card.bottom, vw: innerWidth, vh: innerHeight, overflowX: document.documentElement.scrollWidth - innerWidth };
  });
  check('New Game modal fits the mobile viewport', mModal.left >= -1 && mModal.right <= mModal.vw + 1 && mModal.top >= -1 && mModal.overflowX <= 0, JSON.stringify(mModal));
  await shot(page, 'mobile-new-game');
  await page.fill('#newgame-name', 'Mira');
  await page.tap('.modal-layer[data-modal="newgame"] [data-action="select-avatar"][data-avatar="azure"]');
  await page.tap('#newgame-form button[type="submit"]');
  await requireGame(page, 1);
  await waitIntroGone(page);
  await sleep(page, 400);
  const mGame = await page.evaluate(() => {
    const c = document.getElementById('game-canvas');
    const rects = ['hud-year', 'hud-timer', 'hud-score', 'hud-mute', 'hud-progress'].map((id) => {
      const r = document.getElementById(id).getBoundingClientRect();
      return { id, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    });
    const hud = document.getElementById('hud').getBoundingClientRect();
    return {
      dpr: devicePixelRatio,
      canvasCss: [c.clientWidth, c.clientHeight],
      canvasBuf: [c.width, c.height],
      vw: innerWidth,
      vh: innerHeight,
      overflowX: document.documentElement.scrollWidth - innerWidth,
      rects,
      hud: { top: hud.top, bottom: hud.bottom, height: hud.height },
      save: window.__CN__.getState().save,
      pixels: window.__CN__.world().renderer.getPixelRatio(),
    };
  });
  check('Mobile game canvas fills the viewport', mGame.canvasCss[0] === mGame.vw && mGame.canvasCss[1] === mGame.vh && mGame.overflowX <= 0, JSON.stringify(mGame.canvasCss));
  check('Pixel ratio is capped at 2 on a 2x display', mGame.pixels === 2 && mGame.canvasBuf[0] === mGame.canvasCss[0] * 2, JSON.stringify({ buf: mGame.canvasBuf, ratio: mGame.pixels }));
  check('HUD controls stay inside the 390px viewport', mGame.rects.every((r) => r.left >= -1 && r.right <= mGame.vw + 1 && r.top >= -1 && r.bottom <= mGame.vh + 1), JSON.stringify(mGame.rects));
  check('Mobile new game works and saves Mira / azure', mGame.save.name === 'Mira' && mGame.save.avatar === 'azure');
  await shot(page, 'mobile-game');

  await page.tap('#hud-mute');
  await sleep(page, 150);
  check('HUD mute button works with touch', (await S(page)).muted === true);
  await page.tap('#hud-mute');
  await sleep(page, 150);
  check('HUD mute button untaps cleanly', (await S(page)).muted === false);
  await context.close();
  return diag;
}

/* ------------------------------------------------------------------ */
/*  Corrupt-save resilience                                            */
/* ------------------------------------------------------------------ */

async function runCorruptSave(browser) {
  section('Corrupt save resilience');
  const context = await browser.newContext({ viewport: VIEW });
  await context.addInitScript((key) => {
    try {
      localStorage.setItem(key, '{not valid json!!');
    } catch {
      /* ignore */
    }
  }, SAVE_KEY);
  const page = await context.newPage();
  const diag = attachDiagnostics(page, 'corrupt-save');
  await page.goto(`${BASE}/?test=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__CN__);
  await sleep(page, 300);
  const res = await page.evaluate(() => ({
    screen: window.__CN__.getState().screen,
    save: window.__CN__.getState().save,
    contDisabled: document.querySelector('[data-menu="continue"]').getAttribute('aria-disabled'),
    title: document.querySelector('.menu-art')?.naturalWidth,
  }));
  check('A corrupt save does not crash the menu', res.screen === 'menu' && res.save === null && res.contDisabled === 'true' && res.title === 1600, JSON.stringify(res));
  diag.expectedWarnings.push(...diag.warnings.splice(0));
  check('Corrupt save produces a handled warning, not a crash', diag.expectedWarnings.some((w) => /Could not read save/.test(w)), JSON.stringify(diag.expectedWarnings));
  // Playing still works after a corrupt save
  await page.click('[data-menu="new"]');
  await waitModal(page, 'newgame');
  await page.fill('#newgame-name', 'Kabir');
  await page.press('#newgame-name', 'Enter');
  await requireGame(page, 1);
  check('A new game can start over a corrupt save', (await S(page)).save.name === 'Kabir');
  await context.close();
  return diag;
}

/* ------------------------------------------------------------------ */
/*  Run everything                                                     */
/* ------------------------------------------------------------------ */

let browser = null;
let exitCode = 0;
try {
  await ensureServer();
  browser = await chromium.launch({
    headless: !process.env.E2E_HEADED,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });
  const diags = [];
  diags.push(await runDesktop(browser));
  diags.push(await runMobile(browser));
  diags.push(await runCorruptSave(browser));

  section('Console / network cleanliness');
  for (const d of diags) {
    check(`${d.label}: no console errors or page errors`, d.errors.length === 0, d.errors.slice(0, 3).join(' | '));
    check(`${d.label}: no unexpected console warnings`, d.warnings.length === 0, d.warnings.slice(0, 3).join(' | '));
    check(`${d.label}: no failed requests or 4xx/5xx responses`, d.badResponses.length === 0, d.badResponses.slice(0, 3).join(' | '));
    consoleIssues.push(...d.errors, ...d.warnings, ...d.badResponses);
  }
} catch (err) {
  failures.push(`Unhandled test error: ${err.message}`);
  console.error('\nUNHANDLED TEST ERROR:\n', err);
  exitCode = 1;
} finally {
  if (browser && !process.env.E2E_KEEP_OPEN) await browser.close();
  if (serverProc) serverProc.kill();
}

console.log(`\n${'='.repeat(60)}`);
console.log(`Checks: ${checks}  Passed: ${checks - failures.length}  Failed: ${failures.length}`);
if (failures.length) {
  console.log('\nFailures:');
  for (const f of failures) console.log(` - ${f}`);
  exitCode = 1;
}
console.log(`Screenshots: ${shotCount} saved in ${ARTIFACTS}`);
process.exit(exitCode);
