/**
 * Reusable level mechanics shared by Worlds 1-4:
 *   - CollectController: find/collect items with E, optional countdown timer, optional locked exit
 *   - QuizController:    multiple-choice questions, pass mark, optional timer
 *   - OrderController:   arrange items in the correct order
 *
 * Each controller exposes:
 *   start(), update(dt), getInteractables(), interact(id), getHud(), stop()
 * and reports outcomes through ctx.onComplete(score, detail) / ctx.onFail(reason, detail).
 */
import { clampScore, scoreCollect, scoreQuiz, scoreOrder } from './world1-score.js';

function formatClock(seconds) {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60).toString().padStart(2, '0');
  const secs = (safe % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

function shuffleCopy(list, seed = 1) {
  const arr = list.slice();
  let state = seed >>> 0 || 1;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function timerHud(controller) {
  const mission = controller.mission;
  if (mission.timerMode === 'down' && Number.isFinite(mission.timeLimit)) {
    const left = Math.max(0, controller.timeLeft ?? mission.timeLimit);
    return { timerText: formatClock(left), timerUrgent: left <= 15 };
  }
  return { timerText: formatClock(controller.elapsed), timerUrgent: false };
}

/* ============================================================
   COLLECT — find objects, press E. Optional timer + locked exit.
   ============================================================ */
export class CollectController {
  constructor(mission, ctx) {
    this.mission = mission;
    this.ctx = ctx;
    this.items = mission.items ?? [];
    this.exit = mission.exit ?? null;
    this.collected = new Set();
    this.elapsed = 0;
    this.timeLeft = mission.timerMode === 'down' && Number.isFinite(mission.timeLimit) ? mission.timeLimit : null;
    this.score = 0;
    this.completed = false;
    this.failed = false;
    this.active = false;
  }

  start() {
    this.active = true;
    this.collected.clear();
    this.elapsed = 0;
    this.timeLeft = this.mission.timerMode === 'down' && Number.isFinite(this.mission.timeLimit) ? this.mission.timeLimit : null;
    this.score = 0;
    this.ctx.world.setMissionActive(this.mission, true);
    if (this.exit) this.ctx.world.setExitUnlocked(this.mission, this.exit, false);
  }

  stop() {
    this.active = false;
    this.ctx.world.setMissionActive(this.mission, false);
  }

  getInteractables() {
    if (!this.active || this.completed || this.failed) return [];
    const list = [];
    for (const item of this.items) {
      if (!this.collected.has(item.id)) {
        list.push({
          id: item.id,
          x: item.x,
          z: item.z,
          radius: item.radius ?? 2.6,
          prompt: item.prompt ?? `Interact with ${item.label}`,
          kind: 'item',
        });
      }
    }
    if (this.exit) {
      const unlocked = this.items.every((item) => this.collected.has(item.id));
      list.push({
        id: this.exit.id,
        x: this.exit.x,
        z: this.exit.z,
        radius: this.exit.radius ?? 2.8,
        prompt: unlocked ? this.exit.prompt : this.exit.lockedPrompt ?? this.exit.prompt,
        kind: 'exit',
      });
    }
    return list;
  }

  interact(id) {
    if (!this.active || this.completed || this.failed) return null;

    if (this.exit && id === this.exit.id) {
      const unlocked = this.items.every((item) => this.collected.has(item.id));
      if (!unlocked) {
        const remaining = this.items.filter((item) => !this.collected.has(item.id)).length;
        return { toast: this.exit.lockedPrompt ?? `Sealed — ${remaining} item(s) still missing.` };
      }
      if (!this.collected.has(this.exit.id)) {
        this.collected.add(this.exit.id);
        this.ctx.world.setItemHidden(this.mission, this.exit.id, true);
        this.score = scoreCollect(this.items, this.collected, this.exit);
        this.complete();
        return { toast: `${this.exit.objectName ?? this.exit.label} opened (+${this.exit.points ?? 0} pts)` };
      }
      return null;
    }

    const item = this.items.find((entry) => entry.id === id);
    if (!item || this.collected.has(id)) return null;

    this.collected.add(id);
    this.ctx.world.setItemHidden(this.mission, id, true);
    this.score = scoreCollect(this.items, this.collected, this.exit);

    const count = this.items.filter((entry) => this.collected.has(entry.id)).length;
    const total = this.items.length;
    const allFound = count === total;

    if (this.exit) {
      if (allFound) this.ctx.world.setExitUnlocked(this.mission, this.exit, true);
    }

    if (allFound && !this.exit) {
      this.complete();
    }

    let toast = `${item.objectName ?? item.label} found (+${item.points ?? 0} pts)`;
    if (item.kind === 'page') toast = `Assignment page collected (${count}/${total})`;
    else if (item.kind === 'key') {
      toast = allFound
        ? `Rune key collected (${count}/${total}) — the Library Exit is now open!`
        : `Rune key collected (${count}/${total})`;
    } else if (item.kind === 'card') toast = `Student ID Card collected (${count}/${total})`;
    else if (item.kind === 'classroom') toast = 'Classroom 1 located!';

    return { toast };
  }

  complete() {
    if (this.completed) return;
    this.completed = true;
    this.active = false;
    this.score = scoreCollect(this.items, this.collected, this.exit);
    this.ctx.onComplete(this.score, {
      mission: this.mission,
      elapsed: this.elapsed,
      collected: new Set(this.collected),
    });
  }

  update(dt) {
    if (!this.active || this.completed || this.failed) return;
    this.elapsed += dt;
    if (this.timeLeft !== null) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.failed = true;
        this.active = false;
        this.ctx.onFail(
          `The deadline bell rang with ${this.items.length - this.collected.size} page(s) still missing.`,
          { mission: this.mission, score: this.score },
        );
      }
    }
  }

  getHud() {
    const count = this.items.filter((item) => this.collected.has(item.id)).length;
    const total = this.items.length;
    let objectives;
    if (this.exit) {
      objectives = [
        { id: 'keys', label: `${this.mission.groupedLabel ?? 'Find items'} (${count}/${total})`, done: count === total },
        { id: 'exit', label: this.exit.label, done: this.collected.has(this.exit.id) },
      ];
    } else if (this.mission.objectiveMode === 'items') {
      objectives = this.items.map((item) => ({
        id: item.id,
        label: item.label,
        done: this.collected.has(item.id),
      }));
    } else {
      objectives = [
        {
          id: 'group',
          label: `${this.mission.groupedLabel ?? 'Collect items'} (${count}/${total})`,
          done: count === total,
        },
      ];
    }
    const { timerText, timerUrgent } = timerHud(this);
    return {
      timerText,
      timerUrgent,
      score: clampScore(this.score),
      objectives,
    };
  }
}

/* ============================================================
   QUIZ — multiple-choice questions, pass mark, optional timer.
   ============================================================ */
export class QuizController {
  constructor(mission, ctx) {
    this.mission = mission;
    this.ctx = ctx;
    this.questions = mission.questions ?? [];
    this.passScore = mission.passScore ?? 60;
    this.results = [];
    this.current = 0;
    this.correct = 0;
    this.score = 0;
    this.elapsed = 0;
    this.timeLeft = mission.timerMode === 'down' && Number.isFinite(mission.timeLimit) ? mission.timeLimit : null;
    this.completed = false;
    this.failed = false;
    this.active = false;
    this.inQuiz = false;
    this.hasTalked = false;
    this.overlay = document.getElementById('overlay-quiz');
    this.content = document.getElementById('quiz-content');
    this.onKeyDown = (event) => this.handleKeyDown(event);
  }

  start() {
    this.active = true;
    this.elapsed = 0;
    this.timeLeft = this.mission.timerMode === 'down' && Number.isFinite(this.mission.timeLimit) ? this.mission.timeLimit : null;
    this.ctx.world.setMissionActive(this.mission, true);
  }

  stop() {
    this.active = false;
    this.closeQuiz(true);
    this.ctx.world.setMissionActive(this.mission, false);
  }

  getInteractables() {
    if (!this.active || this.completed || this.failed || this.inQuiz) return [];
    const npc = this.mission.npc;
    if (!npc) return [];
    return [
      {
        id: npc.id,
        x: npc.x,
        z: npc.z,
        radius: npc.radius ?? 3.2,
        prompt: npc.prompt,
        kind: 'npc',
      },
    ];
  }

  interact(id) {
    if (!this.active || this.completed || this.failed || this.inQuiz) return null;
    if (this.mission.npc && id === this.mission.npc.id) {
      this.openQuiz();
      return { toast: null };
    }
    return null;
  }

  openQuiz() {
    if (this.inQuiz) return;
    this.inQuiz = true;
    this.hasTalked = true;
    this.current = 0;
    this.results = [];
    this.correct = 0;
    this.score = 0;
    this.shuffleOptions = this.questions.map((q, index) => shuffleCopy(q.options.map((_, i) => i), hashString(`${this.mission.id}-${q.id ?? index}`)));
    this.overlay.hidden = false;
    this.ctx.onModal(true, 'quiz');
    document.addEventListener('keydown', this.onKeyDown);
    this.renderQuestion();
  }

  closeQuiz(silent = false) {
    if (!this.inQuiz && this.overlay.hidden) return;
    this.inQuiz = false;
    document.removeEventListener('keydown', this.onKeyDown);
    this.overlay.hidden = true;
    this.content.innerHTML = '';
    if (!silent) this.ctx.onModal(false, 'quiz');
  }

  handleKeyDown(event) {
    if (!this.inQuiz) return;
    if (event.key === 'Enter' && !this.nextButton?.hidden) {
      event.preventDefault();
      this.nextButton.click();
    }
  }

  renderQuestion() {
    const q = this.questions[this.current];
    const answer = this.results[this.current];
    const optionOrder = this.shuffleOptions[this.current];
    const perQuestion = this.questions.length ? 100 / this.questions.length : 0;

    const dots = this.questions
      .map((_, i) => {
        const done = this.results[i];
        let cls = 'quiz-dot';
        if (done) cls += done.correct ? ' is-correct' : ' is-wrong';
        else if (i === this.current) cls += ' is-current';
        return `<span class="${cls}"></span>`;
      })
      .join('');

    this.content.innerHTML = `
      <p class="eyebrow">${this.mission.title}</p>
      <div class="quiz-progress">
        <span>Question ${this.current + 1} of ${this.questions.length}</span>
        <div class="quiz-dots" aria-hidden="true">${dots}</div>
      </div>
      <h2 class="quiz-question"></h2>
      <div class="quiz-options" role="group" aria-label="Answer options"></div>
      <p class="quiz-feedback" role="status"></p>
      <div class="quiz-footer">
        <span class="hud-eyebrow">${Math.round(perQuestion)} pts each • Pass mark ${this.passScore}/100</span>
        <button type="button" class="btn btn-gold" id="quiz-next" hidden>Next Question</button>
      </div>
    `;

    const questionEl = this.content.querySelector('.quiz-question');
    questionEl.textContent = q.question;

    const optionsEl = this.content.querySelector('.quiz-options');
    const feedbackEl = this.content.querySelector('.quiz-feedback');
    const nextButton = this.content.querySelector('#quiz-next');
    this.nextButton = nextButton;

    optionOrder.forEach((originalIndex, displayIndex) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quiz-option';
      button.textContent = q.options[originalIndex];
      button.dataset.index = String(originalIndex);

      if (answer) {
        button.disabled = true;
        if (originalIndex === q.answer) button.classList.add('is-correct');
        else if (originalIndex === answer.selected) button.classList.add('is-wrong');
      } else {
        button.addEventListener('click', () => this.answerQuestion(originalIndex));
      }
      optionsEl.appendChild(button);
    });

    if (answer) {
      feedbackEl.classList.add(answer.correct ? 'is-correct' : 'is-wrong');
      feedbackEl.innerHTML = `<strong>${answer.correct ? 'Correct!' : 'Not quite.'}</strong> ${escapeHtml(q.explanation ?? '')}`;
      nextButton.hidden = false;
      nextButton.textContent = this.current === this.questions.length - 1 ? 'See Results' : 'Next Question';
    } else {
      feedbackEl.textContent = 'Choose the best answer.';
    }

    nextButton.addEventListener('click', () => this.nextQuestion());
  }

  answerQuestion(selectedIndex) {
    if (this.results[this.current]) return;
    const q = this.questions[this.current];
    const correct = selectedIndex === q.answer;
    this.results[this.current] = { selected: selectedIndex, correct };
    if (correct) this.correct += 1;
    this.score = scoreQuiz(this.questions, this.correct);
    this.renderQuestion();
    this.content.querySelector('#quiz-next')?.focus();
  }

  nextQuestion() {
    if (this.current < this.questions.length - 1) {
      this.current += 1;
      this.renderQuestion();
    } else {
      this.finishQuiz();
    }
  }

  finishQuiz() {
    this.score = scoreQuiz(this.questions, this.correct);
    const passed = this.score >= this.passScore;
    this.closeQuiz(false);
    if (passed) {
      this.completed = true;
      this.active = false;
      this.ctx.onComplete(this.score, {
        mission: this.mission,
        correct: this.correct,
        total: this.questions.length,
        elapsed: this.elapsed,
      });
    } else {
      this.failed = true;
      this.active = false;
      this.ctx.onFail(
        `You scored ${this.score}/100 on the surprise test. Professor Morrigan requires at least ${this.passScore}/100 to pass.`,
        { mission: this.mission, score: this.score, showScore: true },
      );
    }
  }

  update(dt) {
    if (!this.active || this.completed || this.failed) return;
    this.elapsed += dt;
    if (this.timeLeft !== null) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.failed = true;
        this.active = false;
        this.closeQuiz(false);
        this.ctx.onFail('Time ran out before the test was finished.', { mission: this.mission, score: this.score });
      }
    }
  }

  getHud() {
    const answered = this.results.filter(Boolean).length;
    const total = this.questions.length;
    const { timerText, timerUrgent } = timerHud(this);
    return {
      timerText,
      timerUrgent,
      score: clampScore(this.score),
      objectives: [
        { id: 'talk', label: `Talk to ${this.mission.npc?.name ?? 'the examiner'}`, done: this.hasTalked },
        { id: 'answer', label: `Answer the questions (${answered}/${total})`, done: answered === total },
        { id: 'pass', label: `Score ${this.passScore}/100 or higher`, done: this.completed },
      ],
    };
  }
}

/* ============================================================
   ORDER — arrange items in the correct order (Worlds 2-4).
   ============================================================ */
export class OrderController {
  constructor(mission, ctx) {
    this.mission = mission;
    this.ctx = ctx;
    this.items = mission.items ?? [];
    this.passScore = mission.passScore ?? 60;
    this.elapsed = 0;
    this.timeLeft = mission.timerMode === 'down' && Number.isFinite(mission.timeLimit) ? mission.timeLimit : null;
    this.score = 0;
    this.completed = false;
    this.failed = false;
    this.active = false;
    this.inOrder = false;
    this.evaluated = false;
    this.passed = false;
    this.pool = [];
    this.placed = [];
    this.overlay = document.getElementById('overlay-order');
    this.content = document.getElementById('order-content');
  }

  start() {
    this.active = true;
    this.elapsed = 0;
    this.timeLeft = this.mission.timerMode === 'down' && Number.isFinite(this.mission.timeLimit) ? this.mission.timeLimit : null;
    this.ctx.world.setMissionActive(this.mission, true);
    if (!this.mission.npc) this.openOrder();
  }

  stop() {
    this.active = false;
    this.closeOrder(true);
    this.ctx.world.setMissionActive(this.mission, false);
  }

  getInteractables() {
    if (!this.active || this.completed || this.failed || this.inOrder) return [];
    const npc = this.mission.npc;
    if (!npc) return [];
    return [{ id: npc.id, x: npc.x, z: npc.z, radius: npc.radius ?? 3.2, prompt: npc.prompt, kind: 'npc' }];
  }

  interact(id) {
    if (!this.active || this.completed || this.failed || this.inOrder) return null;
    if (this.mission.npc && id === this.mission.npc.id) {
      this.openOrder();
      return { toast: null };
    }
    return null;
  }

  openOrder() {
    if (this.inOrder) return;
    this.inOrder = true;
    this.evaluated = false;
    this.passed = false;
    this.score = 0;
    this.placed = [];
    this.pool = shuffleCopy(this.items, hashString(this.mission.id));
    this.overlay.hidden = false;
    this.ctx.onModal(true, 'order');
    this.renderOrder();
  }

  closeOrder(silent = false) {
    if (!this.inOrder && this.overlay.hidden) {
      this.inOrder = false;
      return;
    }
    this.inOrder = false;
    this.overlay.hidden = true;
    this.content.innerHTML = '';
    if (!silent) this.ctx.onModal(false, 'order');
  }

  renderOrder() {
    const title = escapeHtml(this.mission.title ?? 'Order Challenge');
    const instructions = escapeHtml(
      this.mission.instructions ?? 'Click the items in the correct order. Click an item in Your Order to send it back.',
    );

    this.content.innerHTML = `
      <p class="eyebrow">Order Challenge</p>
      <h1>${title}</h1>
      <p class="order-instructions">${instructions}</p>
      <h3>Items</h3>
      <div class="order-pool" id="order-pool"></div>
      <h3>Your Order</h3>
      <div class="order-answer" id="order-answer"></div>
      <p class="order-feedback" role="status"></p>
      <div class="button-row">
        <button type="button" class="btn btn-ghost" id="order-reset" ${this.evaluated ? 'disabled' : ''}>Reset</button>
        <button type="button" class="btn btn-gold" id="order-submit" ${this.evaluated || this.pool.length > 0 ? 'disabled' : ''}>${this.evaluated ? 'Continue' : 'Submit Order'}</button>
      </div>
    `;

    const poolEl = this.content.querySelector('#order-pool');
    const answerEl = this.content.querySelector('#order-answer');

    if (this.pool.length === 0) {
      poolEl.innerHTML = '<span class="order-empty">All items placed.</span>';
    } else {
      this.pool.forEach((item) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'order-item';
        button.textContent = item.label;
        button.disabled = this.evaluated;
        button.addEventListener('click', () => {
          if (this.evaluated) return;
          this.pool = this.pool.filter((entry) => entry.id !== item.id);
          this.placed.push(item.id);
          this.renderOrder();
        });
        poolEl.appendChild(button);
      });
    }

    if (this.placed.length === 0) {
      answerEl.innerHTML = '<span class="order-empty">Click items above to place them here in order.</span>';
    } else {
      this.placed.forEach((id, index) => {
        const item = this.items.find((entry) => entry.id === id);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'order-item';
        const idx = document.createElement('span');
        idx.className = 'order-index';
        idx.textContent = `${index + 1}.`;
        button.appendChild(idx);
        button.appendChild(document.createTextNode(item ? item.label : id));
        button.disabled = this.evaluated;
        button.addEventListener('click', () => {
          if (this.evaluated) return;
          this.placed = this.placed.filter((entry) => entry !== id);
          this.pool.push(item);
          this.renderOrder();
        });
        answerEl.appendChild(button);
      });
    }

    const feedbackEl = this.content.querySelector('.order-feedback');
    if (this.evaluated) {
      feedbackEl.classList.add(this.passed ? 'is-correct' : 'is-wrong');
      feedbackEl.textContent = this.passed
        ? `Correct order! You scored ${this.score}/100.`
        : `Score: ${this.score}/100 — you need ${this.passScore}/100 to pass. Review the correct sequence and try again.`;
    }

    const resetButton = this.content.querySelector('#order-reset');
    const submitButton = this.content.querySelector('#order-submit');

    resetButton.addEventListener('click', () => {
      if (this.evaluated) return;
      this.pool = shuffleCopy(this.items, hashString(this.mission.id));
      this.placed = [];
      this.renderOrder();
    });

    submitButton.addEventListener('click', () => {
      if (this.evaluated) {
        this.finishOrder();
      } else {
        this.evaluateOrder();
      }
    });
  }

  evaluateOrder() {
    if (this.placed.length !== this.items.length) return;
    this.score = scoreOrder(this.items, this.placed);
    this.passed = this.score >= this.passScore;
    this.evaluated = true;
    this.renderOrder();
  }

  finishOrder() {
    const passed = this.passed;
    const score = this.score;
    this.closeOrder(false);
    if (passed) {
      this.completed = true;
      this.active = false;
      this.ctx.onComplete(score, { mission: this.mission, elapsed: this.elapsed });
    } else {
      this.failed = true;
      this.active = false;
      this.ctx.onFail(`Your order scored ${score}/100 — you need ${this.passScore}/100 to pass.`, {
        mission: this.mission,
        score,
        showScore: true,
      });
    }
  }

  update(dt) {
    if (!this.active || this.completed || this.failed) return;
    this.elapsed += dt;
    if (this.timeLeft !== null) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.failed = true;
        this.active = false;
        this.closeOrder(false);
        this.ctx.onFail('Time ran out before the order was submitted.', { mission: this.mission, score: this.score });
      }
    }
  }

  getHud() {
    const { timerText, timerUrgent } = timerHud(this);
    return {
      timerText,
      timerUrgent,
      score: clampScore(this.score),
      objectives: [
        {
          id: 'order',
          label: this.mission.objectiveLabel ?? 'Arrange the items in the correct order',
          done: this.completed,
        },
      ],
    };
  }
}

/* ============================================================
   Factory
   ============================================================ */
export function createMissionController(mission, ctx) {
  switch (mission.type) {
    case 'collect':
      return new CollectController(mission, ctx);
    case 'quiz':
      return new QuizController(mission, ctx);
    case 'order':
      return new OrderController(mission, ctx);
    default:
      throw new Error(`Unknown mission type: ${mission.type}`);
  }
}

function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
