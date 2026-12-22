/**
 * The College Nightmare — main app
 * Boots Three.js, wires screens/overlays, runs the World 1 flow.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { WORLD_1, WORLD_1_MISSIONS } from './world1-data.js';
import { AcademyWorld } from './world-academy.js';
import { GATE_TRIGGER_Z, PLAYER_START, CURSED_START } from './world-core.js';
import { Player } from './world1-player.js';
import { createMissionController } from './world1-missions.js';
import { clampScore, computeCgpa, formatCgpa, buildWorld1Results, WORLD_1_AWARD } from './world1-score.js';
import { loadSave, writeSave, clearSave, loadSettings, writeSettings } from './world1-save.js';

const $ = (id) => document.getElementById(id);
const screens = ['screen-menu', 'screen-name', 'screen-settings', 'screen-exit', 'overlay-map', 'overlay-rune', 'overlay-mission-intro', 'overlay-mission-complete', 'overlay-failure', 'overlay-world-complete', 'overlay-pause', 'fatal-error'].map($);

function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function init() {
  const canvas = $('game-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 700);
  const world = new AcademyWorld(scene);
  // Bloom pipeline: render -> UnrealBloom -> output (tone mapping + sRGB).
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.55, 0.65, 0.82);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  let settings = loadSettings();
  const player = new Player(camera, canvas, world, settings.sensitivity);

  const hud = $('hud');
  const el = {
    title: $('hud-title'), world: $('hud-world'), timer: $('hud-timer'), timerLabel: $('hud-timer-label'),
    timerBox: document.querySelector('.hud-timer'), score: $('hud-score'), cgpa: $('hud-cgpa'),
    objectives: $('hud-objectives'), objectiveList: $('objective-list'), prompt: $('interact-prompt'),
    promptText: $('interact-prompt-text'), clickHint: $('click-hint'), controlsHint: $('controls-hint'),
    nameInput: $('player-name'), nameError: $('name-error'), fade: $('scene-fade'), fadeText: $('scene-fade-text'),
    hearts: $('hearts-row'), spellStatus: $('spell-status'), vignette: $('danger-vignette'),
  };
  const toast = document.createElement('div');
  toast.id = 'game-toast';
  toast.style.cssText = 'position:absolute;left:50%;bottom:136px;transform:translateX(-50%);padding:9px 18px;border-radius:999px;background:rgba(13,7,24,.92);border:1px solid rgba(245,196,94,.5);color:#ffe6a1;font-size:13.5px;opacity:0;transition:opacity .3s ease;white-space:nowrap;max-width:calc(100vw - 32px);overflow:hidden;text-overflow:ellipsis;';
  hud.appendChild(toast);

  let state = 'menu'; // menu | opening | transition | map | intro | playing | paused | complete | failure | worldcomplete
  let resumeState = 'playing';
  let modalMode = null;
  let save = null;
  let missionIndex = 0;
  let controller = null;
  let nearest = null;
  let transitionElapsed = 0;
  let transitionToken = 0;
  let toastTimer = 0;
  let pointerWasLocked = false;
  let settingsFromPause = false;
  let elapsed = 0;
  let lastTime = performance.now();

  /* ---------- Professor Morrigan (chaser) state ---------- */
  const MORRIGAN_TAUNTS = [
    'The academy devours the unprepared.',
    'You cannot outrun the curriculum.',
    'Your name will fade from the register.',
    'Every corridor ends in my shadow.',
    'Kneel. The lesson is over.',
    'Another first-year, lost to the dark.',
  ];
  const MORRIGAN_SPEED = 5.4 * 0.35; // 35% of the player's walking speed
  const MORRIGAN_WAIT = 5;
  let chaseDelay = MORRIGAN_WAIT;
  let runeTimers = [];
  let runeState = null;
  let hearts = 3;
  let invuln = 0;
  let freezeTimer = 0;
  let spellCooldown = 0;
  let tauntTimer = 5;
  let danger = 0;
  let heartbeatTimer = 0;
  let audioCtx = null;
  let lastSpellHtml = '';

  function updateHearts() {
    el.hearts.innerHTML = '';
    for (let i = 0; i < 3; i += 1) {
      const span = document.createElement('span');
      span.className = `heart${i < hearts ? '' : ' is-lost'}`;
      span.textContent = '♥';
      el.hearts.appendChild(span);
    }
  }
  function updateSpellHud() {
    let html = '<kbd>Q</kbd> Light Spell ready';
    let cls = 'is-ready';
    if (freezeTimer > 0) { html = `Frozen ${freezeTimer.toFixed(1)}s`; cls = 'is-frozen'; }
    else if (spellCooldown > 0) { html = `<kbd>Q</kbd> Light Spell ${spellCooldown.toFixed(1)}s`; cls = 'is-cooling'; }
    if (html === lastSpellHtml) return;
    lastSpellHtml = html;
    el.spellStatus.innerHTML = html;
    el.spellStatus.className = `spell-chip ${cls}`;
  }
  function playHeartbeat(intensity = 0.6) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const vol = 0.06 + 0.12 * intensity;
      for (const [offset, freq, peak] of [[0, 58, vol], [0.16, 46, vol * 0.7]]) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + offset);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(peak, now + offset + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.22);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now + offset); osc.stop(now + offset + 0.26);
      }
    } catch { /* audio is optional */ }
  }
  function resetMorriganState() {
    hearts = 3; invuln = 0; freezeTimer = 0; spellCooldown = 0; tauntTimer = 4.5; danger = 0; heartbeatTimer = 0;
    chaseDelay = MORRIGAN_WAIT;
    lastSpellHtml = '';
    updateHearts(); updateSpellHud();
    el.vignette.style.opacity = '0';
    world.removeSpeech('morrigan');
    if (world.professor) {
      world.professor.group.position.set(0, 0, -6);
      world.professor.setFrozen?.(false);
      world.professor.setCasting?.(false);
    }
  }

  /* ---------- overlay helpers ---------- */
  function hideScreens() { for (const s of screens) if (s) s.hidden = true; }
  function showScreen(id) { hideScreens(); const s = $(id); if (s) s.hidden = false; }
  function showToast(text) {
    if (!text) return;
    toast.textContent = text;
    toast.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.style.opacity = '0'; }, 2300);
  }
  function setPrompt(text) {
    if (!text) { el.prompt.hidden = true; return; }
    el.promptText.textContent = text;
    el.prompt.hidden = false;
  }
  function setObjectives(list) {
    el.objectiveList.innerHTML = '';
    for (const obj of list) {
      const li = document.createElement('li');
      if (obj.done) li.classList.add('is-done');
      const mark = document.createElement('span');
      mark.className = 'obj-mark';
      mark.textContent = '✓';
      const label = document.createElement('span');
      label.textContent = obj.label;
      li.append(mark, label);
      el.objectiveList.appendChild(li);
    }
    el.objectives.hidden = list.length === 0;
  }
  function setHudCgpa() {
    const cgpa = currentCgpa();
    el.cgpa.textContent = cgpa === null ? 'CGPA —' : `CGPA ${formatCgpa(cgpa)}`;
  }
  function missionScores() { return save?.worlds?.[1]?.missionScores ?? {}; }
  function currentCgpa() {
    const scores = missionScores();
    return Object.keys(scores).length ? computeCgpa(scores) : null;
  }
  function updateHud(data) {
    el.title.textContent = data.title;
    if (data.timerText !== undefined) el.timer.textContent = data.timerText;
    el.timerLabel.textContent = data.timerLabel ?? 'TIME';
    el.timerBox.classList.toggle('is-urgent', Boolean(data.timerUrgent));
    el.score.textContent = String(clampScore(data.score ?? 0));
    setHudCgpa();
    if (data.objectives) setObjectives(data.objectives);
  }
  function fillMissionHud(mission) {
    const hudData = controller.getHud();
    updateHud({
      title: mission.title,
      timerLabel: mission.timerMode === 'down' ? 'TIME LEFT' : 'TIME',
      ...hudData,
    });
  }

  /* ---------- menu ---------- */
  function updateMenuNote(message) {
    const note = $('menu-save-note');
    if (message) { note.textContent = message; note.hidden = false; return; }
    if (save) {
      const cgpa = currentCgpa();
      note.textContent = `Saved journey: ${save.playerName}${cgpa === null ? '' : ` — CGPA ${formatCgpa(cgpa)}`}`;
      note.hidden = false;
    } else note.hidden = true;
  }
  function professorAnchor() {
    const p = world.quizProfessor?.group?.position ?? world.professor?.group?.position ?? { x: -3.5, z: -12.5 };
    return new THREE.Vector3(p.x, 4.35 + Math.sin(elapsed * 1.6) * 0.05, p.z);
  }
  function professorSpeak(text, duration = 0) {
    if (!world.professor) return;
    world.setSpeech('professor', text, professorAnchor(), duration);
  }
  function clearSpeeches() {
    for (const key of [...world.speech.keys()]) world.removeSpeech(key);
  }
  function resetWorldGolden() {
    player.clearFocus();
    clearSpeeches();
    world.resetToGolden();
    for (const m of WORLD_1_MISSIONS) {
      world.setMissionActive(m, false);
      world.setItemHidden(m, '__none__', false);
    }
    world.professorMarker.group.visible = false;
    player.setPosition(PLAYER_START.x, PLAYER_START.z, 0);
  }
  function showMenu(message) {
    if (controller) { controller.stop(); controller = null; }
    hideRunePuzzle();
    modalMode = null;
    nearest = null;
    state = 'menu';
    player.setEnabled(false);
    player.exitPointerLock();
    danger = 0; heartbeatTimer = 0; freezeTimer = 0; el.vignette.style.opacity = '0';
    hideScreens();
    hud.hidden = true;
    el.fade.hidden = true;
    setPrompt(null);
    save = loadSave();
    resetWorldGolden();
    $('screen-menu').hidden = false;
    updateMenuNote(message);
  }
  function openNameScreen() {
    save = loadSave();
    el.nameError.textContent = '';
    el.nameInput.value = save?.playerName ?? '';
    const overwrite = $('name-overwrite-note');
    if (save) { $('name-overwrite-name').textContent = save.playerName; overwrite.hidden = false; }
    else overwrite.hidden = true;
    showScreen('screen-name');
    setTimeout(() => el.nameInput.focus(), 30);
  }

  /* ---------- journey start & opening ---------- */
  function hideFade() {
    el.fade.hidden = true;
    el.fade.style.opacity = '0';
    el.fadeText.classList.remove('is-visible');
  }
  function startNewJourney(name) {
    clearSave();
    save = {
      version: 1,
      playerName: name,
      worlds: { 1: { missionScores: {}, completed: false, cgpa: 0, award: null } },
    };
    writeSave(save);
    startOpening();
  }
  function startOpening() {
    hideScreens();
    hideFade();
    if (controller) { controller.stop(); controller = null; }
    modalMode = null;
    transitionToken += 1;
    resetWorldGolden();
    hud.hidden = false;
    el.controlsHint.hidden = false;
    state = 'opening';
    missionIndex = 0;
    danger = 0; heartbeatTimer = 0; freezeTimer = 0; el.vignette.style.opacity = '0';
    player.setEnabled(true);
    updateHud({
      title: 'The Golden Gate',
      timerLabel: 'TIME',
      timerText: '00:00',
      timerUrgent: false,
      score: 0,
      objectives: [{ id: 'gate', label: 'Walk through the golden gate into the academy', done: false }],
    });
    el.cgpa.textContent = 'CGPA —';
    setPrompt(null);
    player.startFlyIn(3.0);
  }
  function triggerTransformation() {
    if (state !== 'opening') return;
    state = 'transition';
    transitionElapsed = 0;
    transitionToken += 1;
    const token = transitionToken;
    player.setEnabled(false);
    player.exitPointerLock();
    setPrompt(null);
    el.clickHint.hidden = true;
    world.startTransformation();
    updateHud({
      title: 'The Gate Seals Shut',
      timerText: '00:00',
      timerLabel: 'TIME',
      score: 0,
      objectives: [{ id: 'gate', label: 'Walk through the golden gate into the academy', done: true }],
    });
    el.fade.style.transition = 'opacity 0.5s ease';
    el.fade.style.opacity = '0.18';
    el.fade.hidden = false;
    el.fadeText.textContent = 'The gate seals shut behind you…';
    el.fadeText.classList.add('is-visible');
    setTimeout(() => {
      if (transitionToken === token && state === 'transition' && transitionElapsed > 0.8) {
        el.fadeText.textContent = 'Welcome to the Cursed Academy.';
      }
    }, 1600);
  }
  function finishTransformation() {
    transitionToken += 1;
    el.fade.style.opacity = '0';
    setTimeout(hideFade, 380);
    el.fadeText.classList.remove('is-visible');
    player.setPosition(CURSED_START.x, CURSED_START.z, 0);
    world.professor?.setCasting?.(false);
    if (save) { writeSave(save); }
    showMap();
  }

  /* ---------- academy map (all levels unlocked) ---------- */
  function blurFocus() {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
  function showMap() {
    if (controller) { controller.stop(); controller = null; }
    hideRunePuzzle();
    modalMode = null;
    nearest = null;
    state = 'map';
    player.setEnabled(false);
    player.exitPointerLock();
    player.clearFocus();
    clearSpeeches();
    world.professor?.setCasting?.(false);
    world.professor?.setFrozen?.(false);
    danger = 0; heartbeatTimer = 0; freezeTimer = 0; el.vignette.style.opacity = '0';
    for (const m of WORLD_1_MISSIONS) world.setMissionActive(m, false);
    hideScreens();
    hideFade();
    hud.hidden = true;
    setPrompt(null);
    el.clickHint.hidden = true;
    el.controlsHint.hidden = true;
    blurFocus();
    const scores = missionScores();
    const grid = $('map-levels');
    grid.innerHTML = '';
    WORLD_1_MISSIONS.forEach((mission, index) => {
      const done = Number.isFinite(scores[mission.id]);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `map-card${done ? ' is-done' : ''}`;
      card.dataset.level = String(index);
      const top = document.createElement('span');
      top.className = 'map-card-top';
      const num = document.createElement('span');
      num.className = 'map-num';
      num.textContent = `Level ${mission.number}`;
      const chip = document.createElement('span');
      chip.className = 'map-chip';
      chip.textContent = done ? `Cleared • ${scores[mission.id]}/100` : 'Unlocked';
      top.append(num, chip);
      const title = document.createElement('strong');
      title.textContent = mission.title;
      const desc = document.createElement('span');
      desc.className = 'map-desc';
      desc.textContent = mission.summary;
      const cta = document.createElement('span');
      cta.className = 'map-cta';
      cta.textContent = done ? 'Replay Level →' : 'Start Level →';
      card.append(top, title, desc, cta);
      grid.appendChild(card);
    });
    const cgpa = currentCgpa();
    $('map-sub').textContent = `${save?.playerName ?? 'Student'} • ${WORLD_1_MISSIONS.length} levels • all unlocked`;
    $('map-cgpa').textContent = cgpa === null ? '—' : formatCgpa(cgpa);
    $('overlay-map').hidden = false;
  }
  function selectLevel(index) {
    if (state !== 'map' || !Number.isFinite(index)) return;
    const mission = WORLD_1_MISSIONS[index];
    if (!mission) return;
    $('overlay-map').hidden = true;
    world.setCursedInstant();
    for (const m of WORLD_1_MISSIONS) world.setMissionActive(m, false);
    player.setPosition(CURSED_START.x, CURSED_START.z, 0);
    beginMission(index);
  }

  /* ---------- missions ---------- */
  const ctx = {
    world,
    onComplete(score, detail) {
      const mission = WORLD_1_MISSIONS[missionIndex];
      if (mission?.type === 'quiz') { startRunePuzzle(score, detail); return; }
      handleMissionComplete(score, detail);
    },
    onFail(reason, detail) { handleMissionFail(reason, detail); },
    onModal(open, mode) {
      if (open) {
        modalMode = mode || 'modal';
        player.setEnabled(false);
        player.exitPointerLock();
        setPrompt(null);
        const speaker = mode === 'quiz' ? (world.quizProfessor ?? world.professor) : null;
        if (speaker) {
          const p = speaker.group.position;
          speaker.setCasting?.(true);
          player.startFocus(new THREE.Vector3(p.x, 2.5, p.z), 9999);
          professorSpeak('Pop quiz, first-year! Score 60 or above to keep your enrolment.', 0);
        }
      } else {
        modalMode = null;
        if (state === 'playing') player.setEnabled(true);
        if (mode === 'quiz') {
          player.clearFocus();
          world.removeSpeech('professor');
          world.quizProfessor?.setCasting?.(false);
          world.professor?.setCasting?.(false);
        }
      }
    },
  };

  /* ---------- rune sequence puzzle (after the Surprise Test) ---------- */
  function clearRuneTimers() { for (const t of runeTimers) clearTimeout(t); runeTimers = []; }
  function runeLater(fn, ms) { runeTimers.push(setTimeout(fn, ms)); }
  function runeButtons() { return [...document.querySelectorAll('#rune-grid .rune-btn')]; }
  function setRuneButtonsDisabled(disabled) { for (const b of runeButtons()) { b.disabled = disabled; b.classList.remove('is-lit'); } }
  function hideRunePuzzle() {
    clearRuneTimers();
    runeState = null;
    const overlay = $('overlay-rune');
    if (overlay) overlay.hidden = true;
    if (modalMode === 'rune') modalMode = null;
  }
  function startRunePuzzle(score, detail) {
    clearRuneTimers();
    modalMode = 'rune';
    player.setEnabled(false);
    player.exitPointerLock();
    player.clearFocus();
    setPrompt(null);
    world.professor?.setCasting?.(false);
    world.professor?.setFrozen?.(false);
    world.quizProfessor?.setCasting?.(false);
    danger = 0; heartbeatTimer = 0; el.vignette.style.opacity = '0';
    hideScreens();
    $('overlay-rune').hidden = false;
    blurFocus();
    runeState = { score, detail, round: 1, rounds: 3, sequence: [], input: 0, phase: 'show' };
    startRuneRound();
  }
  function startRuneRound() {
    const st = runeState;
    if (!st) return;
    clearRuneTimers();
    const length = st.round + 1;
    st.sequence = Array.from({ length }, () => Math.floor(Math.random() * 4));
    st.input = 0;
    st.phase = 'show';
    $('rune-round').textContent = `Round ${st.round} of ${st.rounds}`;
    $('rune-status').textContent = 'Watch the runes light up…';
    $('rune-step').textContent = `${st.sequence.length} runes — memorize the order`;
    setRuneButtonsDisabled(true);
    const buttons = runeButtons();
    st.sequence.forEach((rune, i) => {
      runeLater(() => {
        if (!runeState) return;
        buttons[rune].classList.add('is-lit');
        runeLater(() => buttons[rune].classList.remove('is-lit'), 420);
      }, 550 + i * 700);
    });
    runeLater(() => {
      if (!runeState) return;
      st.phase = 'input';
      st.input = 0;
      setRuneButtonsDisabled(false);
      $('rune-status').textContent = 'Your turn — repeat the order.';
      $('rune-step').textContent = `0 / ${st.sequence.length}`;
    }, 550 + st.sequence.length * 700 + 250);
  }
  function handleRuneClick(index) {
    const st = runeState;
    if (!st || st.phase !== 'input') return;
    const buttons = runeButtons();
    if (index === st.sequence[st.input]) {
      buttons[index].classList.add('is-lit');
      runeLater(() => buttons[index].classList.remove('is-lit'), 220);
      st.input += 1;
      $('rune-step').textContent = `${st.input} / ${st.sequence.length}`;
      if (st.input >= st.sequence.length) {
        st.phase = 'feedback';
        setRuneButtonsDisabled(true);
        if (st.round >= st.rounds) {
          $('rune-status').textContent = 'The rune lock shatters. Well done.';
          runeLater(() => {
            if (!runeState) return;
            const { score, detail } = st;
            hideRunePuzzle();
            handleMissionComplete(score, detail);
          }, 750);
        } else {
          $('rune-status').textContent = 'Correct — the next runes are stirring…';
          st.round += 1;
          runeLater(() => { if (runeState) startRuneRound(); }, 900);
        }
      }
    } else {
      st.phase = 'feedback';
      setRuneButtonsDisabled(true);
      buttons[index].classList.add('is-wrong');
      $('rune-status').textContent = 'Wrong rune — watch the pattern again.';
      $('rune-step').textContent = 'Repeating round';
      runeLater(() => {
        buttons[index].classList.remove('is-wrong');
        if (runeState) startRuneRound();
      }, 1300);
    }
  }
  function beginMission(index) {
    if (controller) { controller.stop(); controller = null; }
    modalMode = null;
    hideScreens();
    hideFade();
    missionIndex = index;
    const mission = WORLD_1_MISSIONS[index];
    controller = createMissionController(mission, ctx);
    controller.start();
    state = 'intro';
    player.setEnabled(false);
    player.exitPointerLock();
    setPrompt(null);
    hud.hidden = false;
    el.controlsHint.hidden = false;
    el.world.textContent = 'World 1 — Cursed Academy';
    fillMissionHud(mission);

    $('intro-number').textContent = `World 1 • Mission ${mission.number} of ${WORLD_1_MISSIONS.length}`;
    $('intro-title').textContent = mission.title;
    $('intro-summary').textContent = mission.summary;
    $('intro-story').textContent = mission.intro;
    $('intro-scoring').textContent = mission.scoring;
    const list = $('intro-objectives');
    list.innerHTML = '';
    for (const text of mission.objectives) {
      const li = document.createElement('li');
      li.textContent = text;
      list.appendChild(li);
    }
    $('btn-begin-mission').textContent = 'Begin Mission';
    if (mission.type === 'quiz') {
      world.quizProfessor?.setCasting?.(false);
      professorSpeak('Pop quiz, first-year! Score 60 or above to keep your enrolment.', 0);
    }
    showScreen('overlay-mission-intro');
  }
  function tryCastSpell() {
    if (state !== 'playing' || modalMode || !controller) return;
    if (freezeTimer > 0 || spellCooldown > 0) return;
    freezeTimer = 3;
    spellCooldown = 8;
    world.lightBurst(player.position.x, player.position.z);
    const p = world.professor.group.position;
    world.professor.setFrozen?.(true);
    world.setSpeech('morrigan', 'Light... how quaint. It will not last.', new THREE.Vector3(p.x, 4.3, p.z), 2.6);
    tauntTimer = 4.5;
    updateSpellHud();
  }
  function catchPlayer(morrigan, nx, nz) {
    hearts -= 1;
    updateHearts();
    const g = morrigan.group;
    if (hearts <= 0) {
      world.setSpeech('morrigan', 'Class dismissed — permanently.', new THREE.Vector3(g.position.x, 4.3, g.position.z), 3);
      handleMissionFail('Professor Morrigan caught you. Your last heart is gone.', { mission: WORLD_1_MISSIONS[missionIndex], title: 'Caught by Morrigan' });
      return;
    }
    invuln = 2.6;
    player.position.x = Math.max(-21, Math.min(21, player.position.x + nx * 5.5));
    player.position.z = Math.max(-32, Math.min(14.0, player.position.z + nz * 5.5));
    player.resolveCollisions(player.position);
    player.snapCamera();
    g.position.x = Math.max(-21, Math.min(21, player.position.x - nx * 9));
    g.position.z = Math.max(-32, Math.min(14.0, player.position.z - nz * 9));
    world.setSpeech('morrigan', 'Pathetic. The dark takes you.', new THREE.Vector3(g.position.x, 4.3, g.position.z), 2.4);
    tauntTimer = 5;
    showToast(`Morrigan caught you! ${hearts} heart${hearts === 1 ? '' : 's'} left.`);
  }
  function updateMorrigan(dt) {
    const morrigan = world.professor;
    if (!morrigan) return;
    if (invuln > 0) invuln = Math.max(0, invuln - dt);
    if (spellCooldown > 0) spellCooldown = Math.max(0, spellCooldown - dt);
    if (freezeTimer > 0) { freezeTimer = Math.max(0, freezeTimer - dt); morrigan.setFrozen?.(true); }
    else morrigan.setFrozen?.(false);
    const g = morrigan.group;
    const px = player.position.x, pz = player.position.z;
    let dx = px - g.position.x, dz = pz - g.position.z;
    const dist = Math.hypot(dx, dz) || 0.0001;
    if (chaseDelay > 0) chaseDelay = Math.max(0, chaseDelay - dt);
    if (freezeTimer <= 0 && chaseDelay <= 0) {
      // 35% of the player's walking speed, after a 5 second opening pause.
      const speed = MORRIGAN_SPEED;
      const step = Math.min(dist, speed * dt);
      g.position.x = Math.max(-21, Math.min(21, g.position.x + (dx / dist) * step));
      g.position.z = Math.max(-32, Math.min(14.2, g.position.z + (dz / dist) * step));
      g.rotation.y = Math.atan2(dx, dz);
    }
    dx = px - g.position.x; dz = pz - g.position.z;
    const d2 = Math.hypot(dx, dz) || 0.0001;
    const near = Math.max(0, Math.min(1, (8 - d2) / 6));
    danger = near * (freezeTimer > 0 ? 0.3 : 1);
    el.vignette.style.opacity = (danger * (0.7 + 0.18 * Math.sin(elapsed * 9))).toFixed(3);
    if (danger > 0.22) {
      heartbeatTimer -= dt;
      if (heartbeatTimer <= 0) { playHeartbeat(danger); heartbeatTimer = 1.15 - 0.55 * danger; }
    } else heartbeatTimer = 0;
    tauntTimer -= dt;
    if (tauntTimer <= 0 && freezeTimer <= 0) {
      const line = MORRIGAN_TAUNTS[Math.floor(Math.random() * MORRIGAN_TAUNTS.length)];
      world.setSpeech('morrigan', line, new THREE.Vector3(g.position.x, 4.3, g.position.z), 3.2);
      tauntTimer = 6.5 + Math.random() * 3.5;
    }
    if (invuln <= 0 && freezeTimer <= 0 && d2 < 1.5) catchPlayer(morrigan, dx / d2, dz / d2);
    updateSpellHud();
  }
  function startPlaying() {
    if (state !== 'intro') return;
    hideScreens();
    blurFocus();
    state = 'playing';
    player.keys.clear();
    player.setEnabled(true);
    player.snapCamera();
    player.startFlyIn(2.4);
    resetMorriganState();
    const mission = WORLD_1_MISSIONS[missionIndex];
    if (mission.type === 'quiz') professorSpeak('Pop quiz, first-year! Score 60 or above to keep your enrolment.', 6);
    else if (missionIndex === 0) world.setSpeech('morrigan', 'Welcome to my academy, first-year.', new THREE.Vector3(0, 4.3, -6), 3.6);
  }
  function handleMissionComplete(score, detail) {
    const mission = WORLD_1_MISSIONS[missionIndex];
    const safeScore = clampScore(score);
    state = 'complete';
    player.setEnabled(false);
    player.exitPointerLock();
    setPrompt(null);
    player.clearFocus();
    world.removeSpeech('professor');
    world.removeSpeech('morrigan');
    world.professor?.setCasting?.(false);
    world.professor?.setFrozen?.(false);
    danger = 0; heartbeatTimer = 0; freezeTimer = 0; el.vignette.style.opacity = '0';
    player.playAction('Cheer');
    if (save) {
      save.worlds[1].missionScores[mission.id] = safeScore;
      const cgpa = computeCgpa(save.worlds[1].missionScores);
      save.worlds[1].cgpa = cgpa;
      writeSave(save);
    }
    for (const m of WORLD_1_MISSIONS) world.setMissionActive(m, false);
    world.setExitUnlocked(mission, mission.exit ?? {}, false);
    if (controller && mission.type === 'collect') {
      const hudData = controller.getHud();
      updateHud({ title: mission.title, ...hudData, score: safeScore });
    } else {
      updateHud({ title: mission.title, timerText: formatClock(detail?.elapsed ?? 0), timerUrgent: false, score: safeScore, objectives: controller ? controller.getHud().objectives : [] });
    }
    $('complete-title').textContent = mission.title;
    $('complete-score').textContent = String(safeScore);
    let detailText = `You completed "${mission.title}" in ${formatClock(detail?.elapsed ?? 0)}.`;
    if (mission.type === 'quiz' && detail) detailText = `You answered ${detail.correct} of ${detail.total} questions correctly.`;
    if (mission.type === 'collect' && mission.exit) detailText = `All rune keys found and the Library Exit opened. Time: ${formatClock(detail?.elapsed ?? 0)}.`;
    $('complete-detail').textContent = detailText;
    $('complete-cgpa').textContent = formatCgpa(computeCgpa(missionScores()));
    const isLast = missionIndex >= WORLD_1_MISSIONS.length - 1;
    $('btn-complete-next').textContent = isLast ? 'See World 1 Results' : 'Back to the Map';
    showScreen('overlay-mission-complete');
  }
  function handleMissionFail(reason, detail) {
    hideRunePuzzle();
    state = 'failure';
    player.setEnabled(false);
    player.exitPointerLock();
    setPrompt(null);
    player.clearFocus();
    clearSpeeches();
    world.professor?.setCasting?.(false);
    world.professor?.setFrozen?.(false);
    danger = 0; heartbeatTimer = 0; el.vignette.style.opacity = '0'; freezeTimer = 0;
    const mission = WORLD_1_MISSIONS[missionIndex];
    world.setMissionActive(mission, false);
    $('failure-title').textContent = detail?.title ?? (mission.type === 'quiz' ? 'Test Failed' : "Time's Up");
    $('failure-reason').textContent = reason;
    const scoreEl = $('failure-score');
    if (detail?.showScore) { scoreEl.textContent = `Score: ${clampScore(detail.score)} / 100`; scoreEl.hidden = false; }
    else scoreEl.hidden = true;
    showScreen('overlay-failure');
  }
  function showWorldComplete() {
    if (controller) { controller.stop(); controller = null; }
    modalMode = null;
    const w1 = save.worlds[1];
    const cgpa = computeCgpa(w1.missionScores);
    w1.completed = true;
    w1.cgpa = cgpa;
    w1.award = WORLD_1_AWARD;
    const saved = writeSave(save);
    state = 'worldcomplete';
    player.setEnabled(false);
    player.exitPointerLock();
    setPrompt(null);
    player.clearFocus();
    clearSpeeches();
    danger = 0; heartbeatTimer = 0; freezeTimer = 0; el.vignette.style.opacity = '0';
    world.professor?.setFrozen?.(false);
    for (const m of WORLD_1_MISSIONS) world.setMissionActive(m, false);
    $('world-complete-name').textContent = `Well fought, ${save.playerName}. You survived your first year at the Cursed Academy.`;
    const rows = $('world-results-rows');
    rows.innerHTML = '';
    for (const row of buildWorld1Results(w1.missionScores)) {
      const tr = document.createElement('tr');
      const a = document.createElement('td');
      a.textContent = `Mission ${row.number}: ${row.title}`;
      const b = document.createElement('td');
      b.textContent = `${row.score} / 100`;
      tr.append(a, b);
      rows.appendChild(tr);
    }
    $('world-cgpa').textContent = formatCgpa(cgpa);
    $('world-award').textContent = WORLD_1_AWARD;
    $('world-save-note').textContent = saved ? 'Progress saved to this browser.' : 'Browser storage is unavailable, so progress could not be saved — but your results stand.';
    showScreen('overlay-world-complete');
  }
  function continueJourney() {
    const loaded = loadSave();
    if (!loaded) { showMenu('No saved journey found. Start a New Game.'); return; }
    save = loaded;
    hideScreens();
    hideFade();
    if (controller) { controller.stop(); controller = null; }
    modalMode = null;
    world.resetToGolden();
    for (const m of WORLD_1_MISSIONS) world.setMissionActive(m, false);
    world.setCursedInstant();
    player.setPosition(CURSED_START.x, CURSED_START.z, 0);
    el.cgpa.textContent = 'CGPA —';
    showMap();
  }

  /* ---------- pause & settings ---------- */
  function isActivePlay() { return state === 'playing' || state === 'opening'; }
  function openPause() {
    if (!isActivePlay() || modalMode) return;
    resumeState = state;
    state = 'paused';
    player.setEnabled(false);
    player.exitPointerLock();
    setPrompt(null);
    el.clickHint.hidden = true;
    const mission = WORLD_1_MISSIONS[missionIndex];
    $('pause-subtitle').textContent = resumeState === 'opening' ? 'The golden gate awaits.' : `Mission ${mission?.number ?? 1}: ${mission?.title ?? ''}`;
    $('btn-restart-mission').hidden = resumeState === 'opening';
    showScreen('overlay-pause');
  }
  function resumeFromPause() {
    if (state !== 'paused') return;
    $('overlay-pause').hidden = true;
    state = resumeState;
    player.setEnabled(true);
  }
  function restartMissionFromPause() {
    if (resumeState === 'opening') return;
    hideScreens();
    beginMission(missionIndex);
  }
  function openSettings(fromPause) {
    settingsFromPause = Boolean(fromPause);
    const slider = $('setting-sensitivity');
    slider.value = String(settings.sensitivity);
    $('sensitivity-value').textContent = `${settings.sensitivity.toFixed(2)}×`;
    showScreen('screen-settings');
  }
  function closeSettings() {
    if (settingsFromPause) {
      state = 'paused';
      $('screen-settings').hidden = true;
      $('overlay-pause').hidden = false;
    } else {
      showMenu();
    }
  }

  /* ---------- interactions ---------- */
  function updateInteractions() {
    if (modalMode || !controller) { nearest = null; setPrompt(null); return; }
    const list = controller.getInteractables();
    let best = null;
    let bestDist = Infinity;
    for (const entry of list) {
      const d = Math.hypot(player.position.x - entry.x, player.position.z - entry.z);
      if (d <= entry.radius && d < bestDist) { best = entry; bestDist = d; }
    }
    nearest = best;
    setPrompt(nearest ? nearest.prompt : null);
  }
  function tryInteract() {
    if (state !== 'playing' || modalMode || !controller || !nearest) return;
    const result = controller.interact(nearest.id);
    if (result?.toast) {
      showToast(result.toast);
      const blocked = /sealed|missing|find all/i.test(result.toast);
      player.playAction(blocked ? 'Interact' : 'PickUp');
    }
    if (state === 'playing' && !modalMode) {
      updateHud({ title: WORLD_1_MISSIONS[missionIndex].title, timerLabel: WORLD_1_MISSIONS[missionIndex].timerMode === 'down' ? 'TIME LEFT' : 'TIME', ...controller.getHud() });
    }
    updateInteractions();
  }

  /* ---------- events ---------- */
  $('screen-menu').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'new') openNameScreen();
    else if (action === 'continue') continueJourney();
    else if (action === 'settings') openSettings(false);
    else if (action === 'exit') { save = loadSave(); showScreen('screen-exit'); }
  });
  $('name-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.nameInput.value.trim().replace(/\s+/g, ' ');
    if (!name) { el.nameError.textContent = 'Please enter a name before entering the academy.'; el.nameInput.focus(); return; }
    if (name.length > 20) { el.nameError.textContent = 'Names can be at most 20 characters.'; return; }
    el.nameError.textContent = '';
    startNewJourney(name);
  });
  el.nameInput.addEventListener('input', () => { el.nameError.textContent = ''; });
  $('setting-sensitivity').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    settings = { sensitivity: v };
    writeSettings(settings);
    player.setSensitivity(v);
    $('sensitivity-value').textContent = `${v.toFixed(2)}×`;
  });
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'menu' || action === 'map-menu' || action === 'intro-quit' || action === 'complete-quit' || action === 'failure-quit' || action === 'world-menu') showMenu();
    else if (action === 'intro-map' || action === 'failure-map') showMap();
    else if (action === 'settings-back') closeSettings();
    else if (action === 'exit-back') showMenu();
  });
  $('map-levels').addEventListener('click', (e) => {
    const card = e.target.closest('.map-card');
    if (!card) return;
    selectLevel(Number(card.dataset.level));
  });
  $('rune-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('.rune-btn');
    if (!btn || btn.disabled) return;
    handleRuneClick(Number(btn.dataset.rune));
  });
  $('btn-begin-mission').addEventListener('click', startPlaying);
  $('btn-complete-next').addEventListener('click', () => {
    if (state !== 'complete') return;
    if (missionIndex >= WORLD_1_MISSIONS.length - 1) showWorldComplete();
    else showMap();
  });
  $('btn-retry-mission').addEventListener('click', () => {
    if (state !== 'failure') return;
    hideRunePuzzle();
    beginMission(missionIndex);
  });
  $('btn-resume').addEventListener('click', resumeFromPause);
  $('btn-restart-mission').addEventListener('click', restartMissionFromPause);
  $('btn-pause-settings').addEventListener('click', () => openSettings(true));
  $('btn-pause-quit').addEventListener('click', () => showMenu());

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyQ' && !e.repeat) { tryCastSpell(); return; }
    if (e.code === 'KeyE' && !e.repeat) { tryInteract(); return; }
    if (e.code === 'Escape') {
      if (state === 'paused' && $('overlay-pause').hidden) { closeSettings(); return; }
      if (isActivePlay()) { e.preventDefault(); openPause(); }
      return;
    }
    if (e.code === 'Enter') {
      if (state === 'intro') { e.preventDefault(); startPlaying(); }
      else if (state === 'complete') { e.preventDefault(); $('btn-complete-next').click(); }
    }
  });
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (locked) { pointerWasLocked = true; return; }
    const justUnlocked = pointerWasLocked;
    pointerWasLocked = false;
    if (justUnlocked && isActivePlay() && !modalMode) openPause();
  });
  document.addEventListener('pointerlockerror', () => { pointerWasLocked = false; });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ---------- main loop ---------- */
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - lastTime) / 1000;
    lastTime = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0.016;
    dt = Math.min(dt, 0.05);
    elapsed += dt;

    world.update(dt, elapsed, camera);

    if (state === 'transition') {
      transitionElapsed += dt;
      if (!world.transforming && world.themeT >= 1) finishTransformation();
    }

    if (state === 'opening') {
      player.update(dt);
      if (state === 'opening' && player.position.z < GATE_TRIGGER_Z) triggerTransformation();
    } else if (state === 'playing' || state === 'paused' || state === 'intro' || state === 'complete' || state === 'failure' || state === 'worldcomplete') {
      player.update(dt, { motion: state === 'playing' && !modalMode });
      if (state === 'playing' && controller) {
        controller.update(dt);
        if (state === 'playing') {
          if (!modalMode) updateMorrigan(dt);
          updateInteractions();
          const mission = WORLD_1_MISSIONS[missionIndex];
          updateHud({
            title: mission.title,
            timerLabel: mission.timerMode === 'down' ? 'TIME LEFT' : 'TIME',
            ...controller.getHud(),
          });
        }
      }
      if (state !== 'playing') setPrompt(null);
    } else if (state === 'transition') {
      player.update(dt, { motion: false });
    } else {
      player.update(dt, { motion: false });
    }

    if (state !== 'playing' || modalMode) { danger = 0; heartbeatTimer = 0; el.vignette.style.opacity = '0'; }
    const needHint = isActivePlay() && !modalMode && !player.isPointerLocked();
    el.clickHint.hidden = !needHint;
    el.controlsHint.hidden = !isActivePlay() && state !== 'paused';

    renderer.toneMappingExposure = world.exposure;
    bloomPass.strength = 0.3 + 0.4 * world.themeT;
    composer.render();
  }

  // Initial boot
  save = loadSave();
  resetWorldGolden();
  showMenu();
  window.__collegeNightmare = {
    getState: () => ({ state, missionIndex, playerName: save?.playerName ?? null, scores: missionScores(), modalMode }),
    world, player, camera, renderer, scene,
  };
  window.__collegeNightmareBooted = true;
  requestAnimationFrame(frame);
}

try {
  init();
} catch (error) {
  console.error(error);
  const fatal = $('fatal-error');
  const menu = $('screen-menu');
  const msg = $('fatal-message');
  if (fatal) fatal.hidden = false;
  if (menu) menu.hidden = true;
  if (msg) msg.textContent = `The game could not start: ${error?.message ?? error}`;
}
