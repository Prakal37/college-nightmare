/**
 * College Nightmare - The College Chronicles
 * Application controller: screens, save data, HUD, overlays and the four-year
 * mission flow. The 3D rendering itself lives in world.js.
 */
import '@fontsource/cinzel/700.css';
import '@fontsource/cinzel/800.css';
import '@fontsource/cinzel/900.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '../css/style.css';

import { WORLDS, AVATARS, getWorld } from './data.js';
import { createSave, loadSave, writeSave, clearSave, sanitizeName, DEFAULT_SETTINGS } from './storage.js';
import { quizScore, orderScore, collectScore, missionScore, worldScore, scoreToCgpa, formatCgpa, clampScore, shuffle } from './scoring.js';
import { GameWorld } from './world.js';
import { AudioSystem } from './audio.js';
import * as UI from './ui.js';

/* ------------------------------------------------------------------ */
/*  DOM + state                                                        */
/* ------------------------------------------------------------------ */

const $id = (id) => document.getElementById(id);

const els = {
  menu: $id('screen-menu'),
  game: $id('screen-game'),
  graduation: $id('screen-graduation'),
  canvas: $id('game-canvas'),
  modalRoot: $id('modal-root'),
  fatal: $id('fatal-error'),
  menuToast: $id('menu-toast'),
  screenFx: $id('screen-fx'),
  hudYear: $id('hud-year'),
  hudWorld: $id('hud-world'),
  hudMission: $id('hud-mission'),
  hudObjective: $id('hud-objective'),
  hudProgress: $id('hud-progress'),
  hudTimer: $id('hud-timer'),
  hudCountdown: $id('hud-countdown'),
  hudCountdownLabel: $id('hud-countdown-label'),
  hudCountdownValue: $id('hud-countdown-value'),
  hudScore: $id('hud-score'),
  hudCgpa: $id('hud-cgpa'),
  hudMute: $id('hud-mute'),
  interactPrompt: $id('interact-prompt'),
  interactText: $id('interact-text'),
  worldIntro: $id('world-intro'),
  introYear: $id('world-intro-year'),
  introName: $id('world-intro-name'),
  introLine: $id('world-intro-line'),
  toasts: $id('toasts'),
  gradContent: $id('grad-content'),
};

const state = {
  screen: 'menu',
  save: null,
  pendingSettings: { ...DEFAULT_SETTINGS },
  modal: null,
  paused: false,
  pausePrev: null,
  world: null,
  worldDef: null,
  worldId: 1,
  missionIndex: 0,
  stepIndex: 0,
  stepScores: [],
  missionScores: {},
  missionElapsed: 0,
  collectCountdown: null,
  quiz: null,
  order: null,
  outro: false,
  outroToken: 0,
  bannerToken: 0,
  keys: new Set(),
  newGameDraft: { name: 'Student', avatarId: AVATARS[0].id },
};

const audio = new AudioSystem(state.pendingSettings);

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

const currentMission = () => state.worldDef?.missions?.[state.missionIndex] || null;
const currentStep = () => currentMission()?.steps?.[state.stepIndex] || null;

function settingsRef() {
  return state.save ? state.save.settings : state.pendingSettings;
}

function previewScore() {
  const mission = currentMission();
  const partial = mission && state.stepScores.length ? missionScore(state.stepScores) : null;
  return UI.previewWorldScore(state.missionScores, partial);
}

function refreshMuteButtons() {
  const muted = Boolean(settingsRef().muted);
  els.hudMute.innerHTML = muted ? UI.ICON_SOUND_OFF : UI.ICON_SOUND_ON;
  els.hudMute.classList.toggle('is-muted', muted);
  els.hudMute.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  els.hudMute.title = `${muted ? 'Unmute' : 'Mute'} sound (M)`;
}

function syncSettingsModal() {
  const btn = els.modalRoot.querySelector('[data-action="toggle-mute-setting"]');
  if (!btn) return;
  const muted = Boolean(settingsRef().muted);
  btn.classList.toggle('is-on', muted);
  btn.setAttribute('aria-pressed', String(muted));
  btn.textContent = muted ? 'Muted' : 'Sound On';
}

function applySettings(patch) {
  const s = settingsRef();
  Object.assign(s, patch);
  audio.applySettings(s);
  if (state.save) writeSave(state.save);
  refreshMuteButtons();
  syncSettingsModal();
}

function toggleMute() {
  audio.unlock();
  applySettings({ muted: !settingsRef().muted });
  if (!settingsRef().muted) audio.play('click');
}

function flash(type) {
  els.screenFx.className = 'screen-fx';
  void els.screenFx.offsetWidth;
  els.screenFx.classList.add(`flash-${type}`);
  window.setTimeout(() => {
    if (els.screenFx.classList.contains(`flash-${type}`)) els.screenFx.className = 'screen-fx';
  }, 950);
}

let menuToastTimer = null;
let lastHover = null;

function showMenuToast(text) {
  els.menuToast.textContent = text;
  els.menuToast.classList.add('is-showing');
  window.clearTimeout(menuToastTimer);
  menuToastTimer = window.setTimeout(() => els.menuToast.classList.remove('is-showing'), 2800);
}

function toast(text, { type = '', big = false, duration = 2800 } = {}) {
  const node = document.createElement('div');
  node.className = `toast${big ? ' is-big' : ''}${type ? ` is-${type}` : ''}`;
  node.textContent = text;
  els.toasts.appendChild(node);
  while (els.toasts.children.length > 4) els.toasts.firstElementChild.remove();
  window.setTimeout(() => {
    node.classList.add('is-leaving');
    window.setTimeout(() => node.remove(), 330);
  }, duration);
}

/* ------------------------------------------------------------------ */
/*  Screens                                                            */
/* ------------------------------------------------------------------ */

function updateMenuState() {
  const cont = els.menu.querySelector('[data-menu="continue"]');
  if (!cont) return;
  const has = Boolean(state.save);
  cont.classList.toggle('is-disabled', !has);
  cont.classList.toggle('is-ready', has);
  cont.setAttribute('aria-disabled', String(!has));
}

function showScreen(name) {
  state.screen = name;
  els.menu.classList.toggle('is-active', name === 'menu');
  els.game.classList.toggle('is-active', name === 'game');
  els.graduation.classList.toggle('is-active', name === 'graduation');
  hidePrompt();
  if (name === 'menu') {
    document.body.dataset.theme = 'menu';
    audio.setTheme('menu');
    updateMenuState();
  } else if (name === 'graduation') {
    document.body.dataset.theme = 'graduation';
    audio.setTheme('graduation');
  } else if (name === 'game') {
    if (state.world) requestAnimationFrame(() => state.world?.resize());
  }
}

function showWorldIntro(worldDef) {
  els.introYear.textContent = `${worldDef.year} · ${worldDef.yearLabel}`;
  els.introName.textContent = worldDef.name;
  els.introLine.textContent = worldDef.intro;
  els.worldIntro.hidden = false;
  els.worldIntro.classList.remove('is-showing');
  void els.worldIntro.offsetWidth;
  els.worldIntro.classList.add('is-showing');
  const token = ++state.bannerToken;
  window.setTimeout(() => {
    if (token !== state.bannerToken) return;
    els.worldIntro.classList.remove('is-showing');
    els.worldIntro.hidden = true;
  }, 3650);
}

function hideWorldIntro() {
  state.bannerToken += 1;
  els.worldIntro.classList.remove('is-showing');
  els.worldIntro.hidden = true;
}

function showFatal(title, text) {
  els.fatal.innerHTML = `<strong>${UI.esc(title)}</strong><span>${UI.esc(text)}</span><button class="btn btn-secondary" type="button" data-action="fatal-back">Back to Main Menu</button>`;
  els.fatal.hidden = false;
}

/* ------------------------------------------------------------------ */
/*  HUD                                                                */
/* ------------------------------------------------------------------ */

function updateHudContext() {
  const world = state.worldDef;
  const mission = currentMission();
  const step = currentStep();
  if (!world || !mission || !step) return;
  els.hudYear.textContent = world.year;
  els.hudWorld.textContent = world.name;
  els.hudMission.textContent = mission.title;
  els.hudObjective.textContent = step.label;

  const pips = mission.steps.map((_, i) => `<span class="progress-pip${i < state.stepIndex ? ' is-done' : ''}"></span>`).join('');
  const chips = [`<span class="progress-chip">Mission ${state.missionIndex + 1}/${world.missions.length}</span>`];
  if (mission.steps.length > 1) chips.push(`<span class="progress-chip">Step ${state.stepIndex + 1}/${mission.steps.length}</span>`);
  if (step.kind === 'collect') {
    const remaining = state.world ? state.world.interactables.length : step.items.length;
    chips.push(`<span class="progress-chip" id="hud-remaining">${remaining} of ${step.items.length} left</span>`);
  }
  if (step.kind === 'quiz' && Number.isFinite(step.passPercent)) {
    chips.push(`<span class="progress-chip">Pass mark ${step.passPercent}%</span>`);
  }
  els.hudProgress.innerHTML = pips + chips.join('');
}

function updateHudScore() {
  const score = previewScore();
  els.hudScore.textContent = score == null ? '—' : String(score);
  els.hudCgpa.textContent = score == null ? '—' : formatCgpa(scoreToCgpa(score));
}

function updateHudTimer() {
  els.hudTimer.textContent = UI.formatTime(state.missionElapsed);
}

function updateHudCountdown() {
  const step = currentStep();
  let show = false;
  let remaining = 0;
  let label = '';
  if (state.screen === 'game' && step) {
    const quiz = state.quiz;
    if (state.modal?.kind === 'quiz' && quiz && !quiz.finished && Number.isFinite(quiz.timeLeft)) {
      show = true;
      remaining = quiz.timeLeft;
      label = step.timerLabel || 'Time left';
    } else if (step.kind === 'collect' && state.collectCountdown != null) {
      show = true;
      remaining = state.collectCountdown;
      label = step.timerLabel || 'Time left';
    }
  }
  els.hudCountdown.hidden = !show;
  if (!show) return;
  els.hudCountdownLabel.textContent = label;
  els.hudCountdownValue.textContent = UI.formatCountdown(remaining);
  els.hudCountdown.classList.toggle('is-urgent', remaining <= 10.05);
}

function hidePrompt() {
  els.interactPrompt.hidden = true;
}

function updatePrompt() {
  if (state.screen !== 'game' || state.paused || state.outro || state.modal || !state.world) {
    hidePrompt();
    return;
  }
  const it = state.world.nearestInteractable();
  if (!it) {
    hidePrompt();
    return;
  }
  const text = `${it.action} ${it.label}`;
  if (els.interactText.textContent !== text) els.interactText.textContent = text;
  els.interactPrompt.hidden = false;
}

/* ------------------------------------------------------------------ */
/*  Modal rendering                                                    */
/* ------------------------------------------------------------------ */

function modalHtml(m) {
  switch (m.kind) {
    case 'newgame':
      return UI.newGameModal({ save: state.save, ...state.newGameDraft });
    case 'settings':
      return UI.settingsModal(settingsRef(), { save: state.save, from: m.from });
    case 'confirm-erase':
      return UI.confirmEraseModal(state.save);
    case 'exit':
      return UI.exitModal();
    case 'map':
      return UI.worldMapModal(state.save, { from: m.from });
    case 'pause':
      return UI.pauseModal({
        world: state.worldDef,
        mission: currentMission(),
        missionIndex: state.missionIndex,
        stepIndex: state.stepIndex,
        elapsed: state.missionElapsed,
        score: previewScore(),
      });
    case 'quiz':
      return UI.quizModal({ world: state.worldDef, mission: currentMission(), step: currentStep(), session: state.quiz });
    case 'order':
      return UI.orderModal({ world: state.worldDef, mission: currentMission(), step: currentStep(), session: state.order });
    case 'fail':
      return UI.failModal({ step: currentStep() });
    case 'missioncomplete':
      return UI.missionCompleteModal({
        world: state.worldDef,
        mission: currentMission(),
        missionIndex: state.missionIndex,
        score: m.score,
        nextMission: m.nextMission,
      });
    case 'worldcomplete':
      return UI.worldCompleteModal(m.result);
    default:
      return '';
  }
}

function paintModal({ animate = true, focus = null } = {}) {
  if (!state.modal) {
    els.modalRoot.innerHTML = '';
    return;
  }
  els.modalRoot.innerHTML = modalHtml(state.modal);
  if (!animate) {
    els.modalRoot.querySelectorAll('.modal-layer, .modal-card').forEach((el) => {
      el.style.animation = 'none';
    });
  }
  if (state.modal.kind === 'newgame') {
    const input = els.modalRoot.querySelector('#newgame-name');
    if (input) {
      input.focus({ preventScroll: true });
      input.select();
    }
    return;
  }
  if (focus) {
    const target = els.modalRoot.querySelector(focus);
    if (target) target.focus({ preventScroll: true });
  }
}

/* ------------------------------------------------------------------ */
/*  Modal flow                                                         */
/* ------------------------------------------------------------------ */

function closeCurrentModal() {
  const m = state.modal;
  if (!m) return;
  audio.play('click');
  switch (m.kind) {
    case 'newgame':
    case 'exit':
      state.modal = null;
      els.modalRoot.innerHTML = '';
      break;
    case 'settings':
      closeSettings();
      break;
    case 'confirm-erase': {
      state.modal = { kind: 'settings', from: m.from || 'menu' };
      paintModal({ animate: false, focus: '[data-action="toggle-mute-setting"]' });
      break;
    }
    case 'map':
      closeMap();
      break;
    case 'pause':
      resumeGame();
      break;
    case 'quiz':
      cancelQuiz();
      break;
    case 'order':
      cancelOrder();
      break;
    case 'fail':
      retryStep();
      break;
    case 'missioncomplete':
      goNextMission();
      break;
    case 'worldcomplete': {
      const r = m.result;
      state.modal = null;
      els.modalRoot.innerHTML = '';
      if (r.isFinalWorld) goGraduation();
      else if (r.nextWorld) startWorld(r.nextWorld.id, { mode: 'fresh' });
      else openMap('menu');
      break;
    }
    default:
      state.modal = null;
      els.modalRoot.innerHTML = '';
  }
}

function openMap(from = 'menu', prev = null) {
  if (!state.save) return;
  state.modal = { kind: 'map', from, prev };
  hidePrompt();
  paintModal();
}

function closeMap() {
  const m = state.modal;
  if (!m || m.kind !== 'map') return;
  if (m.from === 'pause') {
    state.modal = { kind: 'pause' };
    paintModal({ focus: '[data-action="resume-game"]' });
  } else if (m.from === 'modal') {
    state.modal = m.prev || null;
    if (state.modal) paintModal({ animate: false });
    else els.modalRoot.innerHTML = '';
  } else {
    state.modal = null;
    els.modalRoot.innerHTML = '';
  }
}

function openSettings(from = 'menu') {
  state.modal = { kind: 'settings', from };
  paintModal({ focus: '[data-action="toggle-mute-setting"]' });
}

function closeSettings() {
  const m = state.modal;
  if (!m || m.kind !== 'settings') return;
  if (m.from === 'pause') {
    state.modal = { kind: 'pause' };
    paintModal({ focus: '[data-action="resume-game"]' });
  } else {
    state.modal = null;
    els.modalRoot.innerHTML = '';
  }
}

function eraseSave() {
  const keep = { ...settingsRef() };
  clearSave();
  state.pendingSettings = keep;
  state.save = null;
  audio.applySettings(keep);
  refreshMuteButtons();
  state.modal = null;
  state.quiz = null;
  state.order = null;
  state.outro = false;
  state.outroToken += 1;
  state.paused = false;
  state.pausePrev = null;
  els.modalRoot.innerHTML = '';
  els.toasts.innerHTML = '';
  hideWorldIntro();
  showScreen('menu');
  audio.play('click');
  showMenuToast('Saved progress erased. A fresh start awaits.');
}

function pauseGame() {
  if (state.screen !== 'game' || state.paused || state.outro) return;
  const k = state.modal?.kind;
  if (k && k !== 'quiz' && k !== 'order') return;
  state.pausePrev = state.modal;
  state.paused = true;
  state.modal = { kind: 'pause' };
  hidePrompt();
  paintModal({ focus: '[data-action="resume-game"]' });
  audio.play('click');
}

function resumeGame() {
  if (state.screen !== 'game' || !state.paused) return;
  if (state.modal?.kind !== 'pause') return;
  state.paused = false;
  state.modal = state.pausePrev || null;
  state.pausePrev = null;
  audio.play('click');
  if (state.modal?.kind === 'quiz') {
    paintModal({ animate: false, focus: state.quiz?.answered ? '[data-action="quiz-next"]' : '.option-btn' });
  } else if (state.modal?.kind === 'order') {
    paintModal({ animate: false, focus: '.order-item, [data-action="order-submit"]' });
  } else {
    els.modalRoot.innerHTML = '';
  }
  updateHudCountdown();
}

function restartCurrentMission() {
  if (state.screen !== 'game' || !currentMission()) return;
  state.paused = false;
  state.pausePrev = null;
  state.modal = null;
  state.quiz = null;
  state.order = null;
  state.outro = false;
  state.outroToken += 1;
  els.modalRoot.innerHTML = '';
  state.keys.clear();
  audio.play('click');
  startMission(state.missionIndex, { showToasts: true });
}

function quitToMenu() {
  state.paused = false;
  state.pausePrev = null;
  state.modal = null;
  state.quiz = null;
  state.order = null;
  state.outro = false;
  state.outroToken += 1;
  state.collectCountdown = null;
  state.keys.clear();
  els.modalRoot.innerHTML = '';
  els.toasts.innerHTML = '';
  hideWorldIntro();
  audio.applySettings(settingsRef());
  audio.play('click');
  showScreen('menu');
}

function goGraduation() {
  if (!state.save) return;
  state.modal = null;
  state.paused = false;
  state.pausePrev = null;
  state.quiz = null;
  state.order = null;
  state.outro = false;
  state.outroToken += 1;
  state.collectCountdown = null;
  state.keys.clear();
  els.modalRoot.innerHTML = '';
  els.toasts.innerHTML = '';
  hideWorldIntro();
  showScreen('graduation');
  els.gradContent.innerHTML = UI.graduationHTML(state.save);
  els.graduation.scrollTop = 0;
  audio.play('world');
}

function graduationToMenu() {
  audio.play('click');
  state.modal = null;
  els.modalRoot.innerHTML = '';
  showScreen('menu');
  els.graduation.scrollTop = 0;
}

/* ------------------------------------------------------------------ */
/*  World + mission flow                                               */
/* ------------------------------------------------------------------ */

function ensureWorld() {
  if (state.world) return state.world;
  try {
    state.world = new GameWorld(els.canvas, { avatar: state.save?.avatar });
    state.world.resize();
    return state.world;
  } catch (err) {
    console.error('[College Nightmare] Could not start the 3D world:', err);
    showFatal('The 3D world could not start', 'Your browser or device may have WebGL disabled. Try a recent browser with hardware acceleration enabled, then reload.');
    return null;
  }
}

function startWorld(worldId, { mode = 'fresh' } = {}) {
  const worldDef = getWorld(Number(worldId));
  if (!worldDef || !state.save) return;
  if (worldDef.id > state.save.unlocked) return;

  state.outroToken += 1;
  state.worldDef = worldDef;
  state.worldId = worldDef.id;
  state.quiz = null;
  state.order = null;
  state.outro = false;
  state.paused = false;
  state.pausePrev = null;
  state.modal = null;
  state.collectCountdown = null;
  state.missionElapsed = 0;
  state.keys.clear();
  els.modalRoot.innerHTML = '';
  els.toasts.innerHTML = '';
  hideWorldIntro();

  state.save.currentWorld = Math.max(state.save.currentWorld, worldDef.id);
  document.body.dataset.theme = worldDef.theme;
  showScreen('game');
  audio.setTheme(worldDef.theme);

  const world = ensureWorld();
  if (!world) {
    showScreen('menu');
    return;
  }
  world.setAvatar(state.save.avatar);
  world.loadWorld(worldDef);

  const existing = state.save.runs?.[worldDef.id];
  let missionIndex = 0;
  let missionScores = {};
  if (mode === 'resume' && existing) {
    missionIndex = Math.max(0, Math.min(worldDef.missions.length - 1, Math.floor(Number(existing.missionIndex)) || 0));
    for (let i = 0; i < missionIndex; i++) {
      const m = worldDef.missions[i];
      const prev = Number(existing.missionScores?.[m.id]);
      missionScores[m.id] = Number.isFinite(prev) ? clampScore(prev) : 0;
    }
  }
  state.missionIndex = missionIndex;
  state.missionScores = missionScores;
  state.stepIndex = 0;
  state.stepScores = [];
  state.save.runs[worldDef.id] = { missionIndex, missionScores: { ...missionScores } };
  writeSave(state.save);

  audio.play('unlock');
  showWorldIntro(worldDef);
  startMission(missionIndex, { showToasts: true, resumed: mode === 'resume' });
}

function startMission(index, { showToasts = true, resumed = false } = {}) {
  const worldDef = state.worldDef;
  const mission = worldDef?.missions?.[index];
  if (!mission) return;
  state.missionIndex = index;
  state.stepIndex = 0;
  state.stepScores = [];
  state.quiz = null;
  state.order = null;
  state.outro = false;
  state.collectCountdown = null;
  state.missionElapsed = 0;
  state.modal = null;
  state.paused = false;
  els.modalRoot.innerHTML = '';
  els.toasts.innerHTML = '';
  if (!state.missionScores || typeof state.missionScores !== 'object') state.missionScores = {};
  state.save.runs[state.worldId] = { missionIndex: index, missionScores: { ...state.missionScores } };
  writeSave(state.save);

  startStep(0);

  if (showToasts) {
    toast(`${resumed ? 'Resumed · ' : ''}Mission ${index + 1}: ${mission.title}`, { big: true, duration: 3200 });
    window.setTimeout(() => {
      if (state.screen === 'game' && currentMission() === mission && state.modal === null && !state.paused) {
        toast(mission.brief, { duration: 5600 });
      }
    }, 720);
  }
}

function startStep(index) {
  const mission = currentMission();
  const step = mission?.steps?.[index];
  if (!mission || !step) return;
  state.stepIndex = index;
  state.quiz = null;
  state.order = null;
  state.modal = null;
  state.collectCountdown = step.kind === 'collect' && Number.isFinite(step.timeLimit) ? step.timeLimit : null;
  els.modalRoot.innerHTML = '';
  if (state.world) state.world.loadStep(step, mission);
  updateHudContext();
  updateHudScore();
  updateHudTimer();
  updateHudCountdown();
  updatePrompt();
}

function finalizeMission(score) {
  const worldDef = state.worldDef;
  const mission = currentMission();
  if (!mission) return;
  state.missionScores[mission.id] = clampScore(score);
  const isLastMission = state.missionIndex >= worldDef.missions.length - 1;
  if (isLastMission) {
    completeWorld();
    return;
  }
  const nextMission = worldDef.missions[state.missionIndex + 1];
  state.save.runs[state.worldId] = { missionIndex: state.missionIndex + 1, missionScores: { ...state.missionScores } };
  writeSave(state.save);
  state.modal = { kind: 'missioncomplete', missionIndex: state.missionIndex, score: clampScore(score), nextMission };
  hidePrompt();
  paintModal({ focus: '[data-action="next-mission"]' });
  updateHudScore();
  audio.play('unlock');
}

function goNextMission() {
  const m = state.modal;
  if (!m || m.kind !== 'missioncomplete') return;
  const nextIdx = state.missionIndex + 1;
  audio.play('click');
  startMission(nextIdx, { showToasts: true });
}

function completeWorld() {
  const worldDef = state.worldDef;
  const save = state.save;
  if (!worldDef || !save) return;

  const missionScores = worldDef.missions.map((m) => (Number.isFinite(state.missionScores[m.id]) ? clampScore(state.missionScores[m.id]) : 0));
  const score = worldScore(missionScores);
  const prev = save.worlds[worldDef.id];
  const previousBest = prev?.completed ? prev.score : null;
  const newBest = previousBest == null || score > previousBest;
  const best = Math.max(previousBest ?? 0, score);
  save.worlds[worldDef.id] = { completed: true, score: best, cgpa: scoreToCgpa(best) };
  if (worldDef.id < WORLDS.length) save.unlocked = Math.max(save.unlocked, worldDef.id + 1);
  save.currentWorld = Math.max(save.currentWorld, Math.min(WORLDS.length, worldDef.id + 1));
  delete save.runs[worldDef.id];
  writeSave(save);

  const breakdown = worldDef.missions.map((m, i) => ({ title: m.title, score: missionScores[i] }));
  const result = {
    worldId: worldDef.id,
    world: worldDef,
    score,
    cgpa: scoreToCgpa(score),
    best,
    previousBest,
    newBest,
    nextWorld: getWorld(worldDef.id + 1),
    isFinalWorld: worldDef.id === WORLDS.length,
    breakdown,
  };
  state.modal = { kind: 'worldcomplete', result };
  state.collectCountdown = null;
  hidePrompt();
  audio.play('world');
  flash(result.isFinalWorld ? 'gold' : 'gold');
  paintModal({ focus: '.modal-actions .btn-primary' });
  updateHudScore();
  updateHudCountdown();
}

function retryStep() {
  if (state.screen !== 'game' || !currentStep()) return;
  audio.play('click');
  const idx = state.stepIndex;
  state.stepIndex = idx;
  state.quiz = null;
  state.order = null;
  state.modal = null;
  state.collectCountdown = null;
  els.modalRoot.innerHTML = '';
  startStep(idx);
  toast('Try again — you have got this!', { duration: 2000 });
}

/* ------------------------------------------------------------------ */
/*  COLLECT + step completion                                          */
/* ------------------------------------------------------------------ */

function tryInteract() {
  if (state.screen !== 'game' || state.paused || state.outro || state.modal || !state.world) return;
  const it = state.world.nearestInteractable();
  if (!it) return;
  const step = currentStep();
  if (!step) return;

  if (it.kind === 'collect') {
    const got = state.world.collectInteractable(it.id);
    if (!got) return;
    audio.play('collect');
    const remaining = state.world.interactables.length;
    if (remaining > 0) {
      toast(`${got.label} collected! ${remaining} of ${step.items.length} remaining.`, { type: 'good', duration: 2200 });
      updateHudContext();
    } else {
      completeStep(collectScore());
    }
    return;
  }

  if (it.kind === 'station') {
    if (step.kind === 'quiz') openQuiz();
    else if (step.kind === 'order') openOrder();
  }
}

function triggerTimeFail() {
  const step = currentStep();
  if (!step) return;
  state.collectCountdown = 0;
  state.modal = { kind: 'fail' };
  hidePrompt();
  audio.play('bell');
  paintModal({ focus: '[data-action="retry-step"]' });
  updateHudCountdown();
}

function completeStep(score) {
  const mission = currentMission();
  const step = currentStep();
  if (!mission || !step) return;
  const s = clampScore(score);
  state.stepScores.push(s);
  state.collectCountdown = null;
  state.quiz = null;
  state.order = null;
  state.modal = null;
  els.modalRoot.innerHTML = '';

  const isLast = state.stepIndex >= mission.steps.length - 1;
  if (!isLast) {
    const nextStep = mission.steps[state.stepIndex + 1];
    audio.play('step');
    startStep(state.stepIndex + 1);
    toast(`Step complete: ${s}% · Next: ${nextStep.label}`, { type: 'good', duration: 3000 });
    return;
  }

  const mScore = missionScore(state.stepScores);
  if (mission.boss) {
    state.outro = true;
    hidePrompt();
    if (state.world) state.world.setBossDefeated();
    audio.play('boss');
    flash('gold');
    updateHudCountdown();
    toast("The Witch Queen's curse is breaking!", { big: true, duration: 2600 });
    const token = ++state.outroToken;
    window.setTimeout(() => {
      if (token !== state.outroToken || state.screen !== 'game' || !state.outro) return;
      state.outro = false;
      finalizeMission(mScore);
    }, 1950);
    return;
  }

  audio.play('mission');
  finalizeMission(mScore);
}

/* ------------------------------------------------------------------ */
/*  QUIZ                                                               */
/* ------------------------------------------------------------------ */

function newQuizSession(step) {
  return {
    index: 0,
    selected: null,
    answered: false,
    correctCount: 0,
    answers: [],
    timeLeft: Number.isFinite(step.timeLimit) ? step.timeLimit : null,
    finished: false,
    score: null,
    passed: null,
    endedBy: null,
  };
}

function openQuiz() {
  const step = currentStep();
  const mission = currentMission();
  if (!step || step.kind !== 'quiz' || !mission) return;
  audio.unlock();
  audio.play(mission.boss ? 'boss' : 'step');
  if (mission.boss) flash('crimson');
  state.quiz = newQuizSession(step);
  state.modal = { kind: 'quiz' };
  hidePrompt();
  paintModal({ focus: '.option-btn' });
  updateHudCountdown();
}

function answerQuiz(index) {
  const s = state.quiz;
  const step = currentStep();
  if (!s || !step || s.finished || s.answered) return;
  const q = step.questions[s.index];
  if (!q || index < 0 || index >= q.options.length) return;
  s.selected = index;
  s.answered = true;
  const ok = index === q.answer;
  if (ok) s.correctCount += 1;
  s.answers.push(index);
  audio.play(ok ? 'correct' : 'wrong');
  paintModal({ animate: false, focus: '[data-action="quiz-next"]' });
  updateHudCountdown();
}

function nextQuiz() {
  const s = state.quiz;
  const step = currentStep();
  if (!s || !step || s.finished || !s.answered) return;
  if (s.index < step.questions.length - 1) {
    s.index += 1;
    s.selected = null;
    s.answered = false;
    audio.play('click');
    paintModal({ animate: false, focus: '.option-btn' });
    updateHudCountdown();
  } else {
    finishQuiz('complete');
  }
}

function finishQuiz(reason) {
  const s = state.quiz;
  const step = currentStep();
  if (!s || !step || s.finished) return;
  s.finished = true;
  s.endedBy = reason;
  const total = step.questions.length;
  s.score = quizScore(s.correctCount, total);
  const need = Number.isFinite(step.passPercent) ? step.passPercent : null;
  s.passed = need == null ? true : s.score >= need;
  if (reason === 'timeout') audio.play('bell');
  if (s.passed) {
    if (reason !== 'timeout') audio.play('correct');
  } else {
    audio.play('fail');
  }
  paintModal({ animate: false, focus: s.passed ? '[data-action="quiz-continue"]' : '[data-action="quiz-retry"]' });
  updateHudCountdown();
}

function retryQuiz() {
  const step = currentStep();
  if (!step || step.kind !== 'quiz') return;
  audio.play('click');
  state.quiz = newQuizSession(step);
  paintModal({ animate: false, focus: '.option-btn' });
  updateHudCountdown();
}

function continueQuiz() {
  const s = state.quiz;
  if (!s || !s.finished || s.passed === false) return;
  const score = s.score;
  audio.play('click');
  completeStep(score);
}

function cancelQuiz() {
  state.quiz = null;
  state.modal = null;
  els.modalRoot.innerHTML = '';
  updateHudCountdown();
}

/* ------------------------------------------------------------------ */
/*  ORDER                                                              */
/* ------------------------------------------------------------------ */

function shuffledOrder(ids, correct) {
  let pool = shuffle(ids);
  for (let i = 0; i < 12 && pool.join('|') === correct.join('|'); i++) pool = shuffle(ids);
  return pool;
}

function openOrder() {
  const step = currentStep();
  const mission = currentMission();
  if (!step || step.kind !== 'order' || !mission) return;
  audio.unlock();
  audio.play(mission.boss ? 'boss' : 'step');
  if (mission.boss) flash('crimson');
  const ids = step.items.map((i) => i.id);
  const correct = step.correct || ids;
  state.order = {
    placed: [],
    pool: shuffledOrder(ids, correct),
    attempts: 0,
    feedback: null,
    solved: false,
    score: null,
  };
  state.modal = { kind: 'order' };
  hidePrompt();
  paintModal({ focus: '.order-item' });
}

function orderFocusTarget() {
  const o = state.order;
  if (!o) return null;
  if (o.pool.length) return '[data-action="order-add"]';
  return '[data-action="order-submit"]';
}

function orderAdd(id) {
  const o = state.order;
  if (!o || o.solved) return;
  const idx = o.pool.indexOf(id);
  if (idx < 0) return;
  o.pool.splice(idx, 1);
  o.placed.push(id);
  o.feedback = null;
  audio.play('click');
  paintModal({ animate: false, focus: orderFocusTarget() });
}

function orderRemove(slot) {
  const o = state.order;
  if (!o || o.solved) return;
  if (!Number.isInteger(slot) || slot < 0 || slot >= o.placed.length) return;
  const [id] = o.placed.splice(slot, 1);
  o.pool.push(id);
  o.feedback = null;
  audio.play('click');
  paintModal({ animate: false, focus: `[data-action="order-add"][data-id="${id}"]` });
}

function orderUndo() {
  const o = state.order;
  if (!o || o.solved || !o.placed.length) return;
  const id = o.placed.pop();
  o.pool.push(id);
  o.feedback = null;
  audio.play('click');
  paintModal({ animate: false, focus: orderFocusTarget() });
}

function orderClear() {
  const o = state.order;
  const step = currentStep();
  if (!o || o.solved || !step) return;
  const ids = step.items.map((i) => i.id);
  o.placed = [];
  o.pool = shuffledOrder(ids, step.correct || ids);
  o.feedback = null;
  audio.play('click');
  paintModal({ animate: false, focus: '.order-item' });
}

function orderSubmit() {
  const o = state.order;
  const step = currentStep();
  if (!o || !step || o.solved) return;
  const n = step.items.length;
  if (o.placed.length !== n) return;
  const correct = step.correct || step.items.map((i) => i.id);
  o.attempts += 1;
  let right = 0;
  for (let i = 0; i < n; i++) if (o.placed[i] === correct[i]) right += 1;

  if (right === n) {
    o.solved = true;
    o.score = orderScore(o.attempts);
    o.feedback = null;
    audio.play('correct');
    paintModal({ animate: false, focus: '[data-action="order-continue"]' });
    return;
  }

  const maxAttempts = step.maxAttempts || 3;
  let msg = `${right} of ${n} steps are in the right place. `;
  if (o.attempts < maxAttempts) {
    msg += `Try again — solving on attempt ${o.attempts + 1} scores ${orderScore(o.attempts + 1)}%.`;
  } else {
    msg += 'That was your final counted attempt — you can keep trying, but a solve now earns 25%.';
  }
  o.feedback = { type: 'bad', text: msg };
  audio.play('wrong');
  paintModal({ animate: false, focus: '[data-action="order-undo"]' });
}

function orderContinue() {
  const o = state.order;
  if (!o || !o.solved) return;
  const score = o.score;
  audio.play('click');
  completeStep(score);
}

function cancelOrder() {
  state.order = null;
  state.modal = null;
  els.modalRoot.innerHTML = '';
  updateHudCountdown();
}

/* ------------------------------------------------------------------ */
/*  Timers                                                             */
/* ------------------------------------------------------------------ */

function updateQuizTimerDom(remaining) {
  const el = els.modalRoot.querySelector('[data-quiz-timer]');
  if (!el) return;
  el.textContent = UI.formatCountdown(remaining);
  el.classList.toggle('is-urgent', remaining <= 10.05);
}

function tickTimers(dt) {
  if (state.screen !== 'game' || state.paused) return;
  state.missionElapsed += dt;
  const step = currentStep();
  if (!step) return;

  if (step.kind === 'collect' && state.collectCountdown != null && !state.modal) {
    state.collectCountdown -= dt;
    if (state.collectCountdown <= 0) {
      state.collectCountdown = 0;
      triggerTimeFail();
      return;
    }
  }

  const s = state.quiz;
  if (state.modal?.kind === 'quiz' && s && !s.finished && s.timeLeft != null && !s.answered) {
    s.timeLeft -= dt;
    if (s.timeLeft <= 0) {
      s.timeLeft = 0;
      finishQuiz('timeout');
    } else {
      updateQuizTimerDom(s.timeLeft);
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Actions + menu                                                     */
/* ------------------------------------------------------------------ */

function handleAction(action, data) {
  switch (action) {
    case 'close-modal':
      closeCurrentModal();
      break;
    case 'select-avatar': {
      const id = data.avatar;
      if (!AVATARS.some((a) => a.id === id)) return;
      state.newGameDraft.avatarId = id;
      els.modalRoot.querySelectorAll('.avatar-option').forEach((btn) => {
        const sel = btn.dataset.avatar === id;
        btn.classList.toggle('is-selected', sel);
        btn.setAttribute('aria-pressed', String(sel));
      });
      audio.play('click');
      break;
    }
    case 'toggle-mute-setting':
      toggleMute();
      break;
    case 'confirm-erase': {
      const from = state.modal?.from || 'menu';
      audio.play('click');
      state.modal = { kind: 'confirm-erase', from };
      paintModal({ focus: '[data-action="cancel-erase"]' });
      break;
    }
    case 'cancel-erase': {
      const from = state.modal?.from || 'menu';
      audio.play('click');
      state.modal = { kind: 'settings', from };
      paintModal({ focus: '[data-action="toggle-mute-setting"]' });
      break;
    }
    case 'erase-save':
      eraseSave();
      break;
    case 'exit-close-tab': {
      audio.play('click');
      try {
        window.close();
      } catch {
        /* browsers usually block this for tabs they did not open */
      }
      window.setTimeout(() => {
        const sub = els.modalRoot.querySelector('.modal-sub');
        if (sub) sub.textContent = 'Your browser blocked closing this tab automatically. You can close it manually — your progress is saved.';
      }, 200);
      break;
    }
    case 'resume-game':
      resumeGame();
      break;
    case 'restart-mission':
      restartCurrentMission();
      break;
    case 'open-map':
      audio.play('click');
      openMap(data.from || 'pause');
      break;
    case 'open-map-from-modal': {
      const prev = state.modal;
      audio.play('click');
      openMap('modal', prev);
      break;
    }
    case 'open-settings':
      audio.play('click');
      openSettings(data.from || 'pause');
      break;
    case 'quit-to-menu':
      quitToMenu();
      break;
    case 'map-graduation':
      audio.unlock();
      goGraduation();
      break;
    case 'start-world':
    case 'restart-year':
    case 'replay-world':
    case 'go-next-world':
      audio.unlock();
      startWorld(Number(data.world), { mode: 'fresh' });
      break;
    case 'resume-run':
      audio.unlock();
      startWorld(Number(data.world), { mode: 'resume' });
      break;
    case 'go-graduation':
      audio.unlock();
      goGraduation();
      break;
    case 'graduation-map':
      audio.play('click');
      openMap('graduation');
      break;
    case 'graduation-menu':
      graduationToMenu();
      break;
    case 'fatal-back':
      els.fatal.hidden = true;
      els.fatal.innerHTML = '';
      showScreen('menu');
      break;
    case 'quiz-answer':
      audio.unlock();
      answerQuiz(Number(data.index));
      break;
    case 'quiz-next':
      nextQuiz();
      break;
    case 'quiz-retry':
      retryQuiz();
      break;
    case 'quiz-continue':
      continueQuiz();
      break;
    case 'order-add':
      orderAdd(data.id);
      break;
    case 'order-remove':
      orderRemove(Number(data.slot));
      break;
    case 'order-undo':
      orderUndo();
      break;
    case 'order-clear':
      orderClear();
      break;
    case 'order-submit':
      orderSubmit();
      break;
    case 'order-continue':
      orderContinue();
      break;
    case 'retry-step':
      retryStep();
      break;
    case 'next-mission':
      goNextMission();
      break;
    default:
      break;
  }
}

function handleMenu(which, target) {
  audio.unlock();
  if (which === 'new') {
    audio.play('click');
    const existing = state.save;
    state.newGameDraft = {
      name: existing ? existing.name : 'Student',
      avatarId: existing ? existing.avatar : AVATARS[0].id,
    };
    state.modal = { kind: 'newgame' };
    paintModal();
    return;
  }
  if (which === 'continue') {
    if (!state.save) {
      target.classList.remove('is-denied');
      void target.offsetWidth;
      target.classList.add('is-denied');
      audio.play('wrong');
      showMenuToast('No saved journey yet — choose New Game to enroll.');
      return;
    }
    audio.play('click');
    openMap('menu');
    return;
  }
  if (which === 'settings') {
    audio.play('click');
    openSettings('menu');
    return;
  }
  if (which === 'exit') {
    audio.play('click');
    state.modal = { kind: 'exit' };
    paintModal({ focus: '[data-action="close-modal"]' });
  }
}

/* ------------------------------------------------------------------ */
/*  Keyboard                                                           */
/* ------------------------------------------------------------------ */

const MOVE_KEYS = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

function trapFocus(e) {
  const focusables = Array.from(
    els.modalRoot.querySelectorAll('button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])')
  ).filter((el) => el.offsetParent !== null);
  if (!focusables.length) {
    e.preventDefault();
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;
  if (e.shiftKey) {
    if (active === first || !els.modalRoot.contains(active)) {
      e.preventDefault();
      last.focus();
    }
  } else if (active === last || !els.modalRoot.contains(active)) {
    e.preventDefault();
    first.focus();
  }
}

function onKeyDown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target;
  const typing = Boolean(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable));

  if (e.key === 'Tab' && state.modal) {
    trapFocus(e);
    return;
  }

  if (e.key === 'Escape') {
    if (state.modal) {
      const k = state.modal.kind;
      if (k === 'quiz' || k === 'order') {
        e.preventDefault();
        pauseGame();
        return;
      }
      if (k === 'missioncomplete' || k === 'worldcomplete' || k === 'fail') return;
      e.preventDefault();
      if (typing && typeof t.blur === 'function') t.blur();
      closeCurrentModal();
      return;
    }
    if (state.screen === 'game') {
      e.preventDefault();
      pauseGame();
    }
    return;
  }

  if (typing) return;

  if (e.code === 'KeyM' && !e.repeat) {
    toggleMute();
    return;
  }

  if (state.modal?.kind === 'quiz' && state.quiz) {
    const s = state.quiz;
    const step = currentStep();
    if (!step) return;
    const active = document.activeElement;
    const onButton = Boolean(active && (active.tagName === 'BUTTON' || active.tagName === 'A'));
    if (!s.finished) {
      if (!s.answered) {
        let idx = -1;
        if (/^[1-4]$/.test(e.key)) idx = Number(e.key) - 1;
        else if (/^[a-dA-D]$/.test(e.key)) idx = e.key.toLowerCase().charCodeAt(0) - 97;
        const q = step.questions[s.index];
        if (idx >= 0 && q && idx < q.options.length) {
          e.preventDefault();
          audio.unlock();
          answerQuiz(idx);
        }
      } else if ((e.code === 'Enter' || e.code === 'Space') && !onButton) {
        e.preventDefault();
        nextQuiz();
      }
    } else if (e.code === 'Enter' && !onButton) {
      e.preventDefault();
      if (s.passed) continueQuiz();
      else retryQuiz();
    }
    return;
  }

  if (state.modal?.kind === 'order' && state.order) {
    const o = state.order;
    const step = currentStep();
    if (!step) return;
    const active = document.activeElement;
    const onButton = Boolean(active && (active.tagName === 'BUTTON' || active.tagName === 'A'));
    if (e.code === 'Enter' && !onButton && !o.solved && o.placed.length === step.items.length) {
      e.preventDefault();
      orderSubmit();
    } else if (e.code === 'Backspace' && !o.solved) {
      e.preventDefault();
      orderUndo();
    }
    return;
  }

  if (state.modal) return;

  if (state.screen === 'game') {
    const dir = MOVE_KEYS[e.code];
    if (dir) {
      state.keys.add(dir);
      e.preventDefault();
      return;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      state.keys.add('run');
      return;
    }
    if (e.code === 'KeyE' && !e.repeat) {
      e.preventDefault();
      audio.unlock();
      tryInteract();
    }
  }
}

function onKeyUp(e) {
  const dir = MOVE_KEYS[e.code];
  if (dir) state.keys.delete(dir);
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.keys.delete('run');
}

/* ------------------------------------------------------------------ */
/*  Events                                                             */
/* ------------------------------------------------------------------ */

function wireEvents() {
  window.addEventListener('pointerdown', () => audio.unlock(), { capture: true, once: true });
  window.addEventListener('keydown', () => audio.unlock(), { capture: true, once: true });

  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      handleAction(actionEl.dataset.action, actionEl.dataset, e);
      return;
    }
    const menuEl = e.target.closest('[data-menu]');
    if (menuEl) handleMenu(menuEl.dataset.menu, menuEl);
  });

  document.addEventListener('pointerover', (e) => {
    const btn = e.target.closest?.('button:not(:disabled), .menu-hotspot');
    if (!btn) return;
    if (btn === lastHover) return;
    lastHover = btn;
    audio.play('hover');
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'newgame-form') return;
    e.preventDefault();
    const input = document.getElementById('newgame-name');
    const name = sanitizeName(input ? input.value : state.newGameDraft.name);
    const avatarId = AVATARS.some((a) => a.id === state.newGameDraft.avatarId) ? state.newGameDraft.avatarId : AVATARS[0].id;
    const keepSettings = { ...settingsRef() };
    const fresh = createSave(name, avatarId);
    fresh.settings = keepSettings;
    state.save = fresh;
    state.pendingSettings = { ...keepSettings };
    writeSave(fresh);
    audio.applySettings(keepSettings);
    refreshMuteButtons();
    state.newGameDraft = { name: 'Student', avatarId: AVATARS[0].id };
    audio.unlock();
    audio.play('unlock');
    startWorld(1, { mode: 'fresh' });
  });

  els.modalRoot.addEventListener('input', (e) => {
    const t = e.target;
    if (!t || !t.dataset || !t.dataset.setting) return;
    const key = t.dataset.setting;
    if (key !== 'music' && key !== 'sfx') return;
    const pct = Math.max(0, Math.min(100, Number(t.value) || 0));
    const val = pct / 100;
    applySettings({ [key]: val });
    const label = els.modalRoot.querySelector(`[data-setting-value="${key}"]`);
    if (label) label.textContent = `${Math.round(pct)}%`;
  });

  els.hudMute.addEventListener('click', () => toggleMute());

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => state.keys.clear());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) state.keys.clear();
  });
  window.addEventListener('resize', () => {
    if (state.screen === 'game' && state.world) state.world.resize();
  });
}

/* ------------------------------------------------------------------ */
/*  Main loop                                                          */
/* ------------------------------------------------------------------ */

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
  lastTime = now;
  if (state.screen === 'game' && state.world) {
    if (!state.paused) {
      const input = {
        allowMove: !state.modal && !state.outro,
        forward: state.keys.has('forward'),
        back: state.keys.has('back'),
        left: state.keys.has('left'),
        right: state.keys.has('right'),
        run: state.keys.has('run'),
      };
      tickTimers(dt);
      state.world.update(dt, input);
      updateHudTimer();
      updateHudCountdown();
      updatePrompt();
    }
    state.world.render();
  }
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ */
/*  Test hooks (only with ?test=1)                                     */
/* ------------------------------------------------------------------ */

function installTestHooks() {
  if (new URLSearchParams(window.location.search).get('test') !== '1') return;
  window.__CN__ = {
    getState() {
      const step = currentStep();
      const worldState = state.world ? state.world.getState() : null;
      return {
        screen: state.screen,
        modal: state.modal?.kind || null,
        paused: state.paused,
        outro: state.outro,
        worldId: state.worldId,
        worldName: state.worldDef?.name || null,
        unlocked: state.save?.unlocked ?? 1,
        missionIndex: state.missionIndex,
        missionTitle: currentMission()?.title || null,
        stepIndex: state.stepIndex,
        stepKind: step?.kind || null,
        stepLabel: step?.label || null,
        stepScores: [...state.stepScores],
        missionScores: { ...state.missionScores },
        elapsed: state.missionElapsed,
        collectCountdown: state.collectCountdown,
        previewScore: previewScore(),
        player: worldState?.player || null,
        camera: worldState?.camera || null,
        interactables: worldState?.interactables || [],
        bossDefeatT: worldState?.bossDefeatT ?? null,
        quiz: state.quiz
          ? {
              index: state.quiz.index,
              answered: state.quiz.answered,
              finished: state.quiz.finished,
              passed: state.quiz.passed,
              score: state.quiz.score,
              timeLeft: state.quiz.timeLeft,
              correctCount: state.quiz.correctCount,
              total: step?.questions?.length ?? 0,
              answer: step?.questions?.[state.quiz.index]?.answer ?? null,
            }
          : null,
        order: state.order
          ? {
              placed: [...state.order.placed],
              pool: [...state.order.pool],
              attempts: state.order.attempts,
              solved: state.order.solved,
              score: state.order.score,
              correct: step?.correct ? [...step.correct] : [],
            }
          : null,
        save: state.save ? JSON.parse(JSON.stringify(state.save)) : null,
        muted: Boolean(settingsRef().muted),
      };
    },
    teleport(x, z) {
      state.world?.teleport(Number(x), Number(z));
    },
    teleportTo(id = 'collect-0', standoff = 1.6) {
      return state.world?.teleportToInteractable(id, Number(standoff)) ?? null;
    },
    interact() {
      tryInteract();
    },
    setTimers(seconds) {
      const s = Math.max(0, Number(seconds) || 0);
      if (state.collectCountdown != null) state.collectCountdown = s;
      if (state.quiz && state.quiz.timeLeft != null) state.quiz.timeLeft = s;
    },
    goGraduation() {
      goGraduation();
    },
    openMap(from = 'menu') {
      openMap(from);
    },
    world() {
      return state.world;
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Boot                                                               */
/* ------------------------------------------------------------------ */

function init() {
  state.save = loadSave();
  state.pendingSettings = state.save ? { ...state.save.settings } : { ...DEFAULT_SETTINGS };
  audio.applySettings(state.pendingSettings);
  audio.setTheme('menu');
  refreshMuteButtons();
  updateMenuState();
  wireEvents();
  installTestHooks();
  showScreen('menu');
  lastTime = performance.now();
  requestAnimationFrame(frame);
}

init();
