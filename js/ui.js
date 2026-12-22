/**
 * UI builders. Pure functions that return accessible HTML strings; app.js
 * renders them and handles clicks through delegated data-action handlers.
 */
import { WORLDS, AVATARS, GRADUATION } from './data.js';
import { formatCgpa, gradeFor, overallCgpa, scoreToCgpa } from './scoring.js';

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function hex(n) {
  return `#${Number(n).toString(16).padStart(6, '0')}`;
}

export function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function formatCountdown(sec) {
  const s = Math.max(0, Math.ceil(sec || 0));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export const ICON_SOUND_ON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.5 8.5a5 5 0 0 1 0 7"></path><path d="M18.5 5.5a9 9 0 0 1 0 13"></path></svg>';
export const ICON_SOUND_OFF =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="22" y1="9" x2="16" y2="15"></line><line x1="16" y1="9" x2="22" y2="15"></line></svg>';

function layer(kind, inner, { cardClass = '', clear = false, label = '' } = {}) {
  return `<div class="modal-layer${clear ? ' is-clear' : ''}" data-modal="${kind}">
    <div class="modal-card ${cardClass}" role="dialog" aria-modal="true"${label ? ` aria-label="${esc(label)}"` : ''}>${inner}</div>
  </div>`;
}

function closeBtn(label = 'Close') {
  return `<button class="modal-close" type="button" data-action="close-modal" aria-label="${esc(label)}">&times;</button>`;
}

export function overallFromSave(save) {
  const scores = WORLDS.map((w) => (save?.worlds?.[w.id]?.completed ? save.worlds[w.id].score : null));
  return overallCgpa(scores);
}

export function previewWorldScore(missionScores, currentPartial) {
  const list = Object.values(missionScores || {});
  if (Number.isFinite(currentPartial)) list.push(currentPartial);
  if (!list.length) return null;
  return Math.round(list.reduce((a, b) => a + b, 0) / list.length);
}

/* ------------------------------------------------------------------ */
/*  Main menu modals                                                   */
/* ------------------------------------------------------------------ */

export function newGameModal({ save, name = 'Student', avatarId = AVATARS[0].id }) {
  const options = AVATARS.map((a) => {
    const selected = a.id === avatarId;
    return `<button type="button" class="avatar-option${selected ? ' is-selected' : ''}" data-action="select-avatar" data-avatar="${esc(a.id)}" aria-pressed="${selected}" style="--swatch-robe:${hex(a.robe)};--swatch-trim:${hex(a.trim)};--swatch-hair:${hex(a.hair)}">
      <span class="avatar-swatch" aria-hidden="true"></span><span>${esc(a.name)}</span>
    </button>`;
  }).join('');

  const inner = `${closeBtn('Close new game')}
    <div class="modal-kicker">New Journey</div>
    <h2 class="modal-title" id="newgame-title">Enroll at Hexworth</h2>
    <p class="modal-sub">Four cursed years stand between you and graduation. Survive your classes, outsmart the Witch Queen and break the curse.</p>
    ${save ? `<div class="feedback-box is-wrong" style="margin-bottom:14px"><div class="feedback-title">Existing save detected</div>Starting a new game replaces ${esc(save.name)}'s saved progress (unlocked through Year ${save.unlocked}).</div>` : ''}
    <form id="newgame-form" novalidate autocomplete="off">
      <label class="field-label" for="newgame-name">Student name</label>
      <input class="text-input" id="newgame-name" name="name" type="text" maxlength="20" value="${esc(name)}" placeholder="Student" spellcheck="false" autocomplete="off" />
      <span class="field-label" id="avatar-label">Choose your house</span>
      <div class="avatar-grid" role="group" aria-labelledby="avatar-label">${options}</div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn-primary">${save ? 'Start Fresh' : 'Begin Journey'}</button>
      </div>
    </form>`;
  return layer('newgame', inner, { label: 'New game' });
}

export function settingsModal(settings, { save = null, from = 'menu' } = {}) {
  const inner = `${closeBtn('Close settings')}
    <div class="modal-kicker">Preferences</div>
    <h2 class="modal-title">Settings</h2>
    <p class="modal-sub">All sound is synthesized live in your browser &mdash; no audio files. Changes apply instantly.</p>
    <div class="setting-row">
      <div class="setting-info"><div class="setting-name">Mute all sound</div><div class="setting-hint">Silence music and sound effects.</div></div>
      <button type="button" class="toggle-btn${settings.muted ? ' is-on' : ''}" data-action="toggle-mute-setting" aria-pressed="${Boolean(settings.muted)}">${settings.muted ? 'Muted' : 'Sound On'}</button>
    </div>
    <div class="setting-row">
      <div class="setting-info"><div class="setting-name">Ambient music</div><div class="setting-hint">The eerie pad that follows each world.</div></div>
      <input type="range" min="0" max="100" step="1" value="${Math.round((settings.music ?? 0.45) * 100)}" data-setting="music" aria-label="Music volume" />
      <span class="hud-label" data-setting-value="music" style="min-width:38px;text-align:right">${Math.round((settings.music ?? 0.45) * 100)}%</span>
    </div>
    <div class="setting-row">
      <div class="setting-info"><div class="setting-name">Sound effects</div><div class="setting-hint">Pickups, answers, bells and victories.</div></div>
      <input type="range" min="0" max="100" step="1" value="${Math.round((settings.sfx ?? 0.7) * 100)}" data-setting="sfx" aria-label="Sound effects volume" />
      <span class="hud-label" data-setting-value="sfx" style="min-width:38px;text-align:right">${Math.round((settings.sfx ?? 0.7) * 100)}%</span>
    </div>
    ${save && from === 'menu' ? `<div class="setting-row">
      <div class="setting-info"><div class="setting-name">Erase saved progress</div><div class="setting-hint">Delete ${esc(save.name)}'s journey and locked worlds.</div></div>
      <button type="button" class="btn btn-danger btn-small" data-action="confirm-erase">Erase Save</button>
    </div>` : ''}
    <div class="modal-actions"><button type="button" class="btn btn-primary" data-action="close-modal">Done</button></div>`;
  return layer('settings', inner, { cardClass: 'is-narrow', label: 'Settings' });
}

export function confirmEraseModal(save) {
  const inner = `${closeBtn('Cancel erase')}
    <div class="modal-kicker">Danger Zone</div>
    <h2 class="modal-title">Erase your progress?</h2>
    <p class="modal-sub">This deletes ${esc(save?.name || 'your')}'s saved journey, scores, unlocked years and CGPA from this browser. It cannot be undone.</p>
    <div class="modal-actions">
      <button type="button" class="btn btn-secondary" data-action="cancel-erase">Keep My Save</button>
      <button type="button" class="btn btn-danger" data-action="erase-save">Erase Everything</button>
    </div>`;
  return layer('confirm-erase', inner, { cardClass: 'is-narrow is-danger', label: 'Confirm erase' });
}

export function exitModal() {
  const inner = `${closeBtn('Back to menu')}
    <div class="modal-kicker">Leaving Hexworth</div>
    <h2 class="modal-title">Exit the game?</h2>
    <p class="modal-sub">Your progress is saved automatically after every mission. If you are in the middle of a mission, you will restart that mission when you come back.</p>
    <div class="modal-actions">
      <button type="button" class="btn btn-secondary" data-action="close-modal">Stay in Game</button>
      <button type="button" class="btn btn-primary" data-action="exit-close-tab">Close Tab</button>
    </div>`;
  return layer('exit', inner, { cardClass: 'is-narrow', label: 'Exit game' });
}

/* ------------------------------------------------------------------ */
/*  Pause + World Map                                                  */
/* ------------------------------------------------------------------ */

export function pauseModal({ world, mission, missionIndex, stepIndex, elapsed, score }) {
  const inner = `${closeBtn('Resume game')}
    <div class="modal-kicker">Paused</div>
    <h2 class="modal-title">Take a Breath</h2>
    <p class="modal-sub">${esc(world.year)} &middot; ${esc(world.name)}<br />${esc(mission.title)}</p>
    <div class="pause-meta">
      <span class="meta-chip">Mission <strong>${missionIndex + 1} / ${world.missions.length}</strong></span>
      <span class="meta-chip">Step <strong>${stepIndex + 1} / ${mission.steps.length}</strong></span>
      <span class="meta-chip">Time <strong>${formatTime(elapsed)}</strong></span>
      <span class="meta-chip">Year score <strong>${score == null ? '&mdash;' : score}</strong></span>
    </div>
    <div class="pause-actions">
      <button type="button" class="btn btn-primary" data-action="resume-game">Resume</button>
      <button type="button" class="btn btn-secondary" data-action="restart-mission">Restart Mission</button>
      <button type="button" class="btn btn-secondary" data-action="open-map" data-from="pause">World Map</button>
      <button type="button" class="btn btn-secondary" data-action="open-settings" data-from="pause">Settings</button>
      <button type="button" class="btn btn-danger" data-action="quit-to-menu">Quit to Main Menu</button>
    </div>
    <p class="modal-sub" style="margin:14px 0 0;font-size:12px">Controls: <strong>WASD</strong> move &middot; <strong>Shift</strong> run &middot; <strong>E</strong> interact &middot; <strong>Esc</strong> pause &middot; drag to look around.</p>`;
  return layer('pause', inner, { cardClass: 'is-narrow', label: 'Pause menu' });
}

export function worldMapModal(save, { from = 'menu' } = {}) {
  const overall = overallFromSave(save);
  const completedCount = WORLDS.filter((w) => save.worlds[w.id]?.completed).length;
  const allDone = completedCount === WORLDS.length;

  const cards = WORLDS.map((w) => {
    const ws = save.worlds[w.id] || { completed: false, score: 0, cgpa: 0 };
    const run = save.runs?.[w.id] || null;
    const locked = w.id > save.unlocked;
    const runIndex = run ? Math.max(0, Math.min(w.missions.length - 1, run.missionIndex || 0)) : 0;
    const doneInRun = run ? Object.keys(run.missionScores || {}).length : 0;

    let status = 'Unlocked';
    let chipClass = '';
    if (locked) {
      status = 'Locked';
      chipClass = ' is-locked';
    } else if (run) {
      status = 'In Progress';
      chipClass = ' is-progress';
    } else if (ws.completed) {
      status = 'Completed';
      chipClass = ' is-done';
    }

    const stats = [];
    if (ws.completed) {
      stats.push(`<span class="meta-chip">Score <strong>${ws.score}</strong></span>`);
      stats.push(`<span class="meta-chip">CGPA <strong>${formatCgpa(ws.cgpa)}</strong></span>`);
      stats.push(`<span class="meta-chip">Grade <strong>${gradeFor(ws.cgpa)}</strong></span>`);
    }
    if (run) stats.push(`<span class="meta-chip">Next <strong>${esc(w.missions[runIndex]?.title || '')}</strong></span>`);
    if (run && doneInRun) stats.push(`<span class="meta-chip">Cleared <strong>${doneInRun} / ${w.missions.length}</strong></span>`);
    if (locked) stats.push(`<span class="meta-chip">Complete <strong>Year ${w.id - 1}</strong> to unlock</span>`);

    const actions = [];
    if (locked) {
      actions.push('<button type="button" class="btn btn-secondary btn-small" disabled>Locked</button>');
    } else if (run) {
      actions.push(`<button type="button" class="btn btn-primary btn-small" data-action="resume-run" data-world="${w.id}">Resume &middot; Mission ${runIndex + 1}/${w.missions.length}</button>`);
      if (ws.completed) {
        actions.push(`<button type="button" class="btn btn-secondary btn-small" data-action="start-world" data-world="${w.id}">Replay Fresh</button>`);
      } else if (runIndex > 0 || doneInRun > 0) {
        actions.push(`<button type="button" class="btn btn-secondary btn-small" data-action="restart-year" data-world="${w.id}">Restart Year</button>`);
      }
    } else if (ws.completed) {
      actions.push(`<button type="button" class="btn btn-primary btn-small" data-action="start-world" data-world="${w.id}">Replay ${esc(w.year)}</button>`);
    } else {
      actions.push(`<button type="button" class="btn btn-primary btn-small" data-action="start-world" data-world="${w.id}">Start ${esc(w.year)}</button>`);
    }

    const cls = ['world-card', locked ? 'is-locked' : 'is-unlocked'];
    if (run) cls.push('is-current');

    return `<article class="${cls.join(' ')}" data-world="${w.id}">
      <div class="world-card-top">
        <span class="world-card-year">${esc(w.year)} &middot; ${esc(w.yearLabel)}</span>
        <span class="status-chip${chipClass}">${status}</span>
      </div>
      <h3 class="world-card-name">${esc(w.name)}</h3>
      <p class="world-card-tag">${esc(locked ? 'A sealed year. Complete the previous year to break the seal.' : w.tagline)}</p>
      <div class="world-card-stats">${stats.join('')}</div>
      <div class="world-card-actions">${actions.join('')}</div>
    </article>`;
  }).join('');

  const closeLabel = from === 'pause' ? 'Back to Pause Menu' : from === 'graduation' ? 'Back to Graduation' : from === 'modal' ? 'Back' : 'Back to Main Menu';
  const gradBtn = allDone && from !== 'graduation'
    ? '<button type="button" class="btn btn-primary" data-action="map-graduation">Graduation Ceremony</button>'
    : '';

  const inner = `${closeBtn('Close world map')}
    <div class="worldmap-head">
      <div>
        <div class="modal-kicker">Your Journey</div>
        <h2 class="modal-title" style="padding-right:0">World Map</h2>
        <p class="modal-sub" style="margin-bottom:0">${esc(save.name)} &middot; ${esc(AVATARS.find((a) => a.id === save.avatar)?.name || 'Student')} &middot; ${completedCount} of ${WORLDS.length} years completed</p>
      </div>
      <div class="worldmap-summary">
        <div class="hud-stat"><span class="hud-label">Overall CGPA</span><span class="hud-stat-value">${overall == null ? '&mdash;' : formatCgpa(overall)}</span></div>
        <div class="hud-stat"><span class="hud-label">Grade</span><span class="hud-stat-value">${overall == null ? '&mdash;' : gradeFor(overall)}</span></div>
      </div>
    </div>
    <div class="world-grid">${cards}</div>
    <div class="modal-actions is-split">
      <button type="button" class="btn btn-secondary" data-action="close-modal">${closeLabel}</button>
      <span class="spacer"></span>
      ${gradBtn}
    </div>`;
  return layer('map', inner, { cardClass: 'is-wide', label: 'World map' });
}

/* ------------------------------------------------------------------ */
/*  Quiz modal                                                         */
/* ------------------------------------------------------------------ */

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function quizModal({ world, mission, step, session }) {
  const boss = Boolean(mission.boss);
  const trialNo = mission.steps.indexOf(step) + 1;
  const cardClass = boss ? 'is-boss' : '';
  const kicker = boss ? `${world.year} &middot; The Witch Queen &middot; Trial ${trialNo} of ${mission.steps.length}` : `${world.year} &middot; ${esc(mission.title)}`;
  const title = boss
    ? ['Trial of Riddles', 'Trial of Threads', 'Trial of Time'][trialNo - 1] || 'The Witch Queen'
    : step.stationName;

  if (session.finished) {
    const score = Number.isFinite(session.score) ? session.score : 0;
    const passed = session.passed !== false;
    const hasPass = Number.isFinite(step.passPercent);
    const need = hasPass ? step.passPercent : null;
    const label = hasPass ? `${need}%` : null;
    let resultTitle;
    if (passed) {
      if (boss) resultTitle = 'Trial Survived!';
      else if (hasPass) resultTitle = 'Exam Passed!';
      else resultTitle = score === 100 ? 'Perfect Score!' : 'Well Done!';
    } else {
      resultTitle = hasPass ? (step.passPercent >= 70 ? 'Exam Failed' : 'Trial Failed') : 'Not Quite';
    }
    const answeredCount = session.answers ? session.answers.length : 0;
    const total = step.questions.length;
    let text = `You answered ${session.correctCount} of ${total} questions correctly.`;
    if (passed && hasPass) text += ` You needed ${label} to pass.`;
    if (!passed) text += ` You need at least ${label} to pass this challenge.`;
    if (session.endedBy === 'timeout' && !passed) text += ' Time ran out before you finished.';
    if (session.endedBy === 'timeout' && passed) text = `Time ran out, but you still answered ${session.correctCount} of ${total} correctly &mdash; enough to pass.`;

    let note = '';
    if (passed && boss) note = '<div class="result-note">The Witch Queen&rsquo;s smirk fades. Her curse is weakening.</div>';
    else if (passed && hasPass) note = `<div class="result-note">Step score <strong>${score}%</strong> added to your Final Exam progression.</div>`;
    else if (passed) note = `<div class="result-note">Step score <strong>${score}%</strong></div>`;
    else if (answeredCount === 0) note = '<div class="result-note">Tip: the clock pauses while you read each explanation.</div>';

    const buttons = passed
      ? `<button type="button" class="btn btn-primary" data-action="quiz-continue">${boss ? 'Break the Curse' : hasPass ? 'Continue' : 'Continue Journey'}</button>`
      : `<button type="button" class="btn btn-primary" data-action="quiz-retry">Retry</button>
         <button type="button" class="btn btn-secondary" data-action="open-map-from-modal">World Map</button>`;

    const inner = `${closeBtn('Close quiz')}
      <div class="quiz-head"><div class="modal-kicker">${kicker}</div></div>
      <h2 class="modal-title">${esc(title)}</h2>
      <div class="result-view">
        <div class="result-ring${passed ? '' : ' is-fail'}" style="--pct:${score}">
          <div class="result-pct">${score}%<small>Score</small></div>
        </div>
        <h3 class="result-title ${passed ? 'is-pass' : 'is-fail'}">${resultTitle}</h3>
        <p class="result-text">${text}</p>
        ${note}
        <div class="modal-actions" style="justify-content:center">${buttons}</div>
      </div>`;
    return layer('quiz', inner, { cardClass, label: 'Quiz results' });
  }

  const q = step.questions[session.index];
  const n = step.questions.length;
  const answered = Boolean(session.answered);
  const selected = session.selected;
  const correctIndex = q.answer;
  const wasCorrect = answered && selected === correctIndex;
  const pct = Math.round(((session.index + (answered ? 1 : 0)) / n) * 100);

  const options = q.options.map((opt, i) => {
    let cls = 'option-btn';
    if (answered) {
      if (i === correctIndex) cls += ' is-correct';
      else if (i === selected) cls += ' is-wrong';
      else cls += ' is-dimmed';
    }
    return `<button type="button" class="${cls}" data-action="quiz-answer" data-index="${i}" ${answered ? 'disabled' : ''}>
      <span class="option-letter">${OPTION_LETTERS[i] || i + 1}</span><span>${esc(opt)}</span>
    </button>`;
  }).join('');

  const timer = Number.isFinite(step.timeLimit)
    ? `<span class="quiz-timer${session.timeLeft <= 10 ? ' is-urgent' : ''}" data-quiz-timer>${formatCountdown(session.timeLeft)}</span>`
    : '';
  const passChip = Number.isFinite(step.passPercent)
    ? `<span class="meta-chip" style="margin-left:8px">Pass mark <strong>${step.passPercent}%</strong></span>`
    : '';

  let feedback = '';
  if (answered) {
    feedback = `<div class="feedback-box ${wasCorrect ? 'is-correct' : 'is-wrong'}" role="status">
      <div class="feedback-title">${wasCorrect ? 'Correct!' : selected == null ? 'Time ran out on this one.' : `Not quite &mdash; the answer is ${OPTION_LETTERS[correctIndex]}.`}</div>
      ${esc(q.explain)}
    </div>
    <div class="modal-actions">
      ${Number.isFinite(step.timeLimit) ? '<span class="hud-label" style="align-self:center;margin-right:auto">Clock pauses while you read</span>' : ''}
      <button type="button" class="btn btn-primary" data-action="quiz-next">${session.index < n - 1 ? 'Next Question' : 'See Results'}</button>
    </div>`;
  } else {
    feedback = `<div class="modal-actions" style="justify-content:flex-start">
      <span class="hud-label">Choose the best answer${Number.isFinite(step.timeLimit) ? ' &middot; clock is running' : ''}</span>
    </div>`;
  }

  const inner = `${closeBtn('Close quiz')}
    <div class="quiz-head">
      <div class="modal-kicker">${kicker}</div>
      ${timer}
    </div>
    <h2 class="modal-title">${esc(title)}</h2>
    ${step.bossLine ? `<p class="modal-quote">${esc(step.bossLine)}</p>` : ''}
    ${step.intro ? `<p class="quiz-intro">${esc(step.intro)}</p>` : ''}
    <div class="quiz-progress">
      <div class="quiz-progress-bar"><div class="quiz-progress-fill" style="width:${pct}%"></div></div>
      <span class="quiz-progress-text">Question ${session.index + 1} of ${n}</span>
    </div>
    <h3 class="quiz-question">${esc(q.q)}</h3>
    <div class="option-list" role="group" aria-label="Answer options">${options}</div>
    ${Number.isFinite(step.passPercent) ? `<div style="margin-top:12px">${passChip}</div>` : ''}
    ${feedback}`;
  return layer('quiz', inner, { cardClass, label: 'Quiz' });
}

/* ------------------------------------------------------------------ */
/*  Order modal                                                        */
/* ------------------------------------------------------------------ */

export function orderModal({ world, mission, step, session }) {
  const boss = Boolean(mission.boss);
  const trialNo = mission.steps.indexOf(step) + 1;
  const cardClass = `is-order${boss ? ' is-boss' : ''}`;
  const kicker = boss ? `${world.year} &middot; The Witch Queen &middot; Trial ${trialNo} of ${mission.steps.length}` : `${world.year} &middot; ${esc(mission.title)}`;
  const title = boss ? 'Trial of Threads' : step.stationName;
  const items = step.items;
  const byId = new Map(items.map((it) => [it.id, it]));
  const n = items.length;
  const maxAttempts = step.maxAttempts || 3;

  if (session.solved) {
    const score = Number.isFinite(session.score) ? session.score : 0;
    const inner = `${closeBtn('Close order puzzle')}
      <div class="quiz-head"><div class="modal-kicker">${kicker}</div></div>
      <h2 class="modal-title">${esc(title)}</h2>
      <div class="result-view">
        <div class="result-ring" style="--pct:${score}">
          <div class="result-pct">${score}%<small>Score</small></div>
        </div>
        <h3 class="result-title is-pass">${boss ? 'Trial Survived!' : 'Perfect Order!'}</h3>
        <p class="result-text">You arranged all ${n} steps correctly on attempt ${session.attempts}. Fewer attempts earn a higher score.</p>
        <div class="result-note">Step score <strong>${score}%</strong></div>
        <div class="modal-actions" style="justify-content:center">
          <button type="button" class="btn btn-primary" data-action="order-continue">${boss ? 'Face the Next Trial' : 'Continue Journey'}</button>
        </div>
      </div>`;
    return layer('order', inner, { cardClass, label: 'Order puzzle solved' });
  }

  const slots = [];
  for (let i = 0; i < n; i++) {
    const id = session.placed[i];
    if (id) {
      slots.push(`<button type="button" class="order-slot is-filled" data-action="order-remove" data-slot="${i}" aria-label="Remove ${esc(byId.get(id).label)} from position ${i + 1}">
        <span class="slot-number">${i + 1}</span><span class="slot-label">${esc(byId.get(id).label)}</span><span class="slot-hint">Tap to remove</span>
      </button>`);
    } else {
      slots.push(`<div class="order-slot"><span class="slot-number">${i + 1}</span><span class="slot-label">${i === session.placed.length ? 'Next step goes here' : 'Empty slot'}</span></div>`);
    }
  }

  const pool = session.pool.map((id) => `<button type="button" class="order-item" data-action="order-add" data-id="${esc(id)}">
      <span class="order-item-grip">+</span><span>${esc(byId.get(id).label)}</span>
    </button>`).join('');

  const full = session.placed.length === n;
  const attemptLabel = session.attempts < maxAttempts
    ? `Attempt ${session.attempts + 1} of ${maxAttempts}`
    : 'Sudden death &middot; solving now earns 25%';
  let feedback = '';
  if (session.feedback) {
    feedback = `<div class="order-feedback is-${session.feedback.type}" role="status">${esc(session.feedback.text)}</div>`;
  }

  const inner = `${closeBtn('Close order puzzle')}
    <div class="quiz-head"><div class="modal-kicker">${kicker}</div></div>
    <h2 class="modal-title">${esc(title)}</h2>
    ${step.bossLine ? `<p class="modal-quote">${esc(step.bossLine)}</p>` : ''}
    <p class="order-prompt">${esc(step.prompt || 'Arrange the steps in the correct order.')}</p>
    <div class="order-slots" role="list" aria-label="Your arranged order">${slots.join('')}</div>
    <div class="order-pool-label">Available steps &middot; tap to place</div>
    <div class="order-pool">${pool || '<div class="order-empty">All steps placed. Submit your answer!</div>'}</div>
    ${feedback}
    <div class="modal-actions is-split" style="align-items:center;margin-top:16px">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <span class="meta-chip">${attemptLabel}</span>
        <button type="button" class="btn btn-ghost btn-small" data-action="order-undo" ${session.placed.length ? '' : 'disabled'}>Undo</button>
        <button type="button" class="btn btn-ghost btn-small" data-action="order-clear" ${session.placed.length ? '' : 'disabled'}>Clear</button>
      </div>
      <button type="button" class="btn btn-primary" data-action="order-submit" ${full ? '' : 'disabled'}>Submit Order</button>
    </div>`;
  return layer('order', inner, { cardClass, label: 'Order puzzle' });
}

/* ------------------------------------------------------------------ */
/*  Failure / completion modals                                        */
/* ------------------------------------------------------------------ */

export function failModal({ step }) {
  const inner = `${closeBtn('Close failure dialog')}
    <div class="modal-kicker">Time&rsquo;s Up</div>
    <h2 class="modal-title">${esc(step.failTitle || 'The Bell Rang!')}</h2>
    <p class="modal-sub">${esc(step.failText || 'You ran out of time. Give it another go!')}</p>
    <div class="modal-actions">
      <button type="button" class="btn btn-secondary" data-action="open-map-from-modal">World Map</button>
      <button type="button" class="btn btn-primary" data-action="retry-step">Try Again</button>
    </div>`;
  return layer('fail', inner, { cardClass: 'is-narrow is-danger', label: 'Challenge failed' });
}

export function missionCompleteModal({ world, mission, missionIndex, score, nextMission }) {
  const inner = `${closeBtn('Continue')}
    <div class="modal-kicker">${esc(world.year)} &middot; Mission ${missionIndex + 1} of ${world.missions.length} Complete</div>
    <h2 class="modal-title">${esc(mission.title)}</h2>
    <div class="result-view">
      <div class="result-ring" style="--pct:${score}">
        <div class="result-pct">${score}%<small>Mission</small></div>
      </div>
      <h3 class="result-title is-pass">Mission Complete!</h3>
      <p class="result-text">${esc(mission.brief)}</p>
      <div class="result-note">Saved automatically &middot; <strong>${esc(world.year)}</strong> progress updated</div>
    </div>
    ${nextMission ? `<div class="feedback-box" style="margin-top:16px">
      <div class="feedback-title">Next: ${esc(nextMission.title)}</div>${esc(nextMission.brief)}
    </div>` : ''}
    <div class="modal-actions is-split">
      <button type="button" class="btn btn-ghost" data-action="open-map-from-modal">World Map</button>
      <span class="spacer"></span>
      <button type="button" class="btn btn-primary" data-action="next-mission">Next Mission: ${esc(nextMission ? nextMission.title : 'Continue')}</button>
    </div>`;
  return layer('missioncomplete', inner, { cardClass: 'is-gold', label: 'Mission complete' });
}

export function worldCompleteModal(result) {
  const { world, score, cgpa, previousBest, best, newBest, nextWorld, isFinalWorld, breakdown } = result;
  const rows = breakdown.map((b) => `<div class="breakdown-row"><span>${esc(b.title)}</span><strong>${b.score}%</strong></div>`).join('');
  let title;
  let text;
  if (isFinalWorld) {
    title = 'The Witch Queen Is Defeated!';
    text = 'The Witch Queen dissolves into golden light. The curse that ruled Hexworth for generations is finally broken &mdash; and your graduation awaits.';
  } else {
    title = `${world.year} Cleared!`;
    text = `The curse loosens its grip on ${world.name}. ${nextWorld ? `${nextWorld.year}: ${nextWorld.name} is now unlocked.` : ''}`;
  }
  const bestNote = previousBest != null && !newBest
    ? `<div class="result-note">Best score kept: <strong>${best}</strong> (this run: ${score})</div>`
    : '<div class="result-note">New best score saved!</div>';
  let primary;
  if (isFinalWorld) {
    primary = '<button type="button" class="btn btn-primary" data-action="go-graduation">Attend Graduation</button>';
  } else if (nextWorld) {
    primary = `<button type="button" class="btn btn-primary" data-action="go-next-world" data-world="${nextWorld.id}">Travel to ${esc(nextWorld.year)}: ${esc(nextWorld.short)}</button>`;
  } else {
    primary = '<button type="button" class="btn btn-primary" data-action="open-map-from-modal">World Map</button>';
  }
  const inner = `${closeBtn('Close results')}
    <div class="complete-hero">
      <div class="modal-kicker">${esc(world.year)} &middot; ${esc(world.yearLabel)} Complete</div>
      <h2 class="modal-title" style="padding-right:0">${title}</h2>
      <p class="modal-sub">${text}</p>
      <div class="complete-score">
        <span class="complete-score-value">${cgpa.toFixed(2)}</span>
        <span class="complete-score-label">CGPA &middot; from score ${score} / 100</span>
      </div>
      <div class="complete-chips">
        <span class="meta-chip">Grade <strong>${gradeFor(cgpa)}</strong></span>
        <span class="meta-chip">Best <strong>${best}</strong></span>
        ${newBest ? '<span class="meta-chip">New best!</span>' : ''}
      </div>
      <div class="breakdown">${rows}</div>
      ${bestNote}
    </div>
    <div class="modal-actions is-split">
      <button type="button" class="btn btn-ghost" data-action="replay-world" data-world="${world.id}">Replay Year</button>
      <span class="spacer"></span>
      <button type="button" class="btn btn-secondary" data-action="open-map-from-modal">World Map</button>
      ${primary}
    </div>`;
  return layer('worldcomplete', inner, { cardClass: 'is-gold', label: 'Year complete' });
}

/* __PLAY_UI_END__ */

/* ------------------------------------------------------------------ */
/*  Graduation (golden sky)                                            */
/* ------------------------------------------------------------------ */

export function graduationHTML(save) {
  const scores = WORLDS.map((w) => (save.worlds?.[w.id]?.completed ? save.worlds[w.id].score : null));
  const overall = overallCgpa(scores) ?? 0;
  const grade = gradeFor(overall);

  const particles = Array.from({ length: 30 }, (_, i) => {
    const size = 4 + Math.round(Math.random() * 9);
    const left = Math.round(Math.random() * 100);
    const dur = 9 + Math.random() * 12;
    const delay = -(Math.random() * 18);
    const drift = Math.round((Math.random() - 0.5) * 160);
    return `<span class="grad-particle" style="left:${left}%;--size:${size}px;--dur:${dur.toFixed(1)}s;--delay:${delay.toFixed(1)}s;--drift:${drift}px"></span>`;
  }).join('');

  const yearCards = WORLDS.map((w) => {
    const ws = save.worlds?.[w.id] || { completed: false, score: 0, cgpa: 0 };
    const cgpa = ws.completed ? ws.cgpa : scoreToCgpa(ws.score);
    return `<article class="grad-year-card" data-year="${w.id}">
      <span class="grad-year-kicker">${esc(w.year)} &middot; ${esc(w.yearLabel)}</span>
      <span class="grad-year-name">${esc(w.name)}</span>
      <span class="grad-year-cgpa">${formatCgpa(cgpa)}</span>
      <span class="grad-year-meta">Score ${ws.score} &middot; Grade ${gradeFor(cgpa)}</span>
    </article>`;
  }).join('');

  return `<div class="grad-sky" aria-hidden="true">
      <div class="grad-rays"></div>
      <div class="grad-sun"></div>
      <div class="grad-clouds"></div>
      <div class="grad-particles">${particles}</div>
    </div>
    <div class="grad-content">
      <div class="grad-kicker">Hexworth College &middot; Commencement</div>
      <h1 class="grad-title" id="grad-title">${esc(GRADUATION.title)}</h1>
      <p class="grad-sub">${esc(GRADUATION.subtitle)} After four impossible years, you outsmarted every exam, every deadline and the Witch Queen herself.</p>
      <div class="grad-student">Graduate <strong>${esc(save.name)}</strong></div>
      <div class="grad-overview">
        <div class="grad-cgpa-medallion" id="grad-overall">
          <span>Overall CGPA</span>
          <strong>${formatCgpa(overall)}</strong>
          <em>Average of 4 years &middot; Grade ${grade} &middot; out of 10.00</em>
        </div>
      </div>
      <div class="grad-years" aria-label="Yearly CGPAs">${yearCards}</div>
      <section class="grad-certificate" aria-label="Graduation certificate">
        <div class="cert-kicker">Certificate of Graduation</div>
        <div class="cert-title">${esc(GRADUATION.program)}</div>
        <p class="cert-body">This is to certify that <strong>${esc(save.name)}</strong> has completed four cursed years at Hexworth College, defeated the Witch Queen, broken the curse, and earned an overall CGPA of <strong>${formatCgpa(overall)} / 10.00</strong> (Grade ${grade}).</p>
        <p class="cert-body" style="margin-top:8px"><em>${esc(GRADUATION.honour)}</em></p>
        <div class="cert-footer">
          <div class="cert-sign">
            <div class="cert-sign-line">Prof. A. Nightshade</div>
            <div class="cert-sign-label">Dean of Admissions &amp; Curses</div>
          </div>
          <div class="cert-seal" aria-hidden="true"><span>Hexworth</span><strong>1666</strong><span>Curse Broken</span></div>
          <div class="cert-sign" style="text-align:right">
            <div class="cert-sign-line">${esc(save.name)}</div>
            <div class="cert-sign-label">Graduate &middot; Class of the Curse-Breakers</div>
          </div>
        </div>
      </section>
      <div class="grad-actions">
        <button type="button" class="btn btn-primary" data-action="graduation-map">World Map</button>
        <button type="button" class="btn btn-secondary" data-action="graduation-menu">Return to Main Menu</button>
      </div>
    </div>`;
}
