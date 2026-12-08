// Módulo Pomodoro de WidWatch.
//
// Gestiona las fases de trabajo, descanso corto y descanso largo, renderiza la
// cuenta atrás con matriz de puntos LED 5×7 (horas y segundos en blanco,
// minutos en rojo), permite editar cualquier duración al vuelo, soporta
// inglés y español y emite aviso sonoro sintetizado (Web Audio API).

import { t } from './i18n.js';

export const POMODORO_SIZE = { width: 384, height: 268 };

const NS = 'http://www.w3.org/2000/svg';
const STORAGE_STATS_KEY = 'widwatch:pomoStats';
const STORAGE_TASK_KEY = 'widwatch:pomoTask';

/** Fuente LED 5×7 idéntica a la del reloj Matriz de puntos. */
const FONT = {
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  ':': ['0', '0', '1', '0', '1', '0', '0'],
};

const ROWS = 7;
const PITCH = 9;
const RADIUS = 3.25;
const PAD_X = 8;
const PAD_Y = 7;

const pad = (n) => String(n).padStart(2, '0');

class PomoDotChar {
  constructor(svg, col, width, role) {
    this.dots = [];
    const cls = `pdot pdot-${role}`;
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < width; c++) {
        const dot = document.createElementNS(NS, 'circle');
        dot.setAttribute('cx', PAD_X + (col + c) * PITCH + PITCH / 2);
        dot.setAttribute('cy', PAD_Y + r * PITCH + PITCH / 2);
        dot.setAttribute('r', RADIUS);
        dot.setAttribute('class', cls);
        svg.append(dot);
        row.push(dot);
      }
      this.dots.push(row);
    }
    this.value = null;
  }

  set(char) {
    if (char === this.value) return;
    this.value = char;
    const glyph = FONT[char] ?? FONT[' '];
    this.dots.forEach((row, r) =>
      row.forEach((dot, c) => dot.classList.toggle('on', glyph[r][c] === '1')),
    );
  }
}

/** Pantalla de matriz de puntos para la cuenta atrás (HH blanco, MM rojo, SS blanco). */
class PomoDotDisplay {
  constructor(container) {
    this.container = container;
    this.hasHours = null;
    this.digits = [];
    this.colons = [];
  }

  build(hasHours) {
    this.hasHours = hasHours;
    const layout = hasHours ? 'hh:mm:ss' : 'mm:ss';
    const roleMap = { h: 'hour', m: 'minute', s: 'second' };

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', `pomo-matrix ${hasHours ? 'with-hours' : 'no-hours'}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    this.digits = [];
    this.colons = [];
    let col = 0;

    for (const [i, token] of [...layout].entries()) {
      if (i > 0) col += 1;
      if (token === ':') {
        const colon = new PomoDotChar(svg, col, 1, 'colon');
        colon.set(':');
        this.colons.push(colon);
        col += 1;
      } else {
        this.digits.push(new PomoDotChar(svg, col, 5, roleMap[token]));
        col += 5;
      }
    }

    const w = col * PITCH + PAD_X * 2;
    const h = ROWS * PITCH + PAD_Y * 2;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.container.replaceChildren(svg);
  }

  render(ms, blinkColon = false) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const showHours = hrs > 0;

    if (showHours !== this.hasHours) this.build(showHours);

    const text = showHours ? `${pad(hrs)}${pad(mins)}${pad(secs)}` : `${pad(mins)}${pad(secs)}`;
    this.digits.forEach((d, i) => d.set(text[i]));
    for (const c of this.colons) c.set(blinkColon ? ' ' : ':');
  }
}

function formatMs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function loadTodayCount() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_STATS_KEY) || '{}');
    return raw.date === todayKey() ? Number(raw.count) || 0 : 0;
  } catch {
    return 0;
  }
}

function saveTodayCount(count) {
  try {
    localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify({ date: todayKey(), count }));
  } catch {
    // Ignorar si el almacenamiento está restringido
  }
}

/** Tono armónico suave con Web Audio API (cero dependencias ni recursos externos). */
function playChime(kind = 'workDone') {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const notes = kind === 'workDone' ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 523.25, 659.25];
    const now = ctx.currentTime;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.13);

      gain.gain.setValueAtTime(0.0001, now + i * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.16, now + i * 0.13 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.13 + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.13);
      osc.stop(now + i * 0.13 + 0.6);
    });

    setTimeout(() => ctx.close().catch(() => {}), 1500);
  } catch {
    // Ignorar si el sistema no tiene salida de audio
  }
}

export function createPomodoro({ root, getSettings, onPatchSettings, onStateChange }) {
  let phase = 'work'; // 'work' | 'break' | 'longBreak'
  let running = false;
  let editing = false;
  let cycleInRound = 0; // pomodoros completados en la ronda actual
  let completedToday = loadTodayCount();
  let tickTimer = 0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const phaseDurationMs = (p = phase, s = getSettings()) => {
    const mins =
      p === 'work'
        ? s.pomoWorkMins || 25
        : p === 'break'
          ? s.pomoBreakMins || 5
          : s.pomoLongBreakMins || 15;
    return mins * 60 * 1000;
  };

  let totalMs = phaseDurationMs('work');
  let remainingMs = totalMs;
  let endAt = 0;
  let bannerKey = ''; // '' | 'bannerWorkDone' | 'bannerLongDone' | 'bannerBreakDone'

  root.innerHTML = `
    <div class="pomo-card" data-phase="work">
      <!-- Vista principal del temporizador -->
      <div class="pomo-view pomo-timer-view">
        <div class="pomo-top">
          <div class="pomo-phases" role="tablist">
            <button type="button" class="phase-btn active" data-phase="work"></button>
            <button type="button" class="phase-btn" data-phase="break"></button>
            <button type="button" class="phase-btn" data-phase="longBreak"></button>
          </div>
          <button type="button" class="edit-times-btn">
            <span class="cfg-summary">25/5m</span>
            <span aria-hidden="true">✎</span>
          </button>
        </div>

        <input type="text" class="pomo-task" maxlength="48" />

        <div class="pomo-center">
          <button type="button" class="nudge-btn" data-nudge="-1">−1m</button>
          <div class="pomo-time-wrap"></div>
          <button type="button" class="nudge-btn" data-nudge="1">+1m</button>
        </div>

        <div class="pomo-progress-block">
          <div class="pomo-track"><div class="pomo-fill"></div></div>
          <div class="pomo-meta">
            <div class="pomo-dots"></div>
            <button type="button" class="pomo-stats"></button>
          </div>
        </div>

        <div class="pomo-actions">
          <button type="button" class="icon-btn reset-btn">
            <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
              <path d="M3.2 5.2A5.5 5.5 0 1 1 2.6 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
              <path d="M2.8 2.4v3.2H6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
          <button type="button" class="primary-btn toggle-btn">
            <span class="toggle-icon">▶</span>
            <span class="toggle-label"></span>
          </button>
          <button type="button" class="icon-btn skip-btn">
            <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
              <path d="M3.5 3.5l6 4.5-6 4.5V3.5z" fill="currentColor" />
              <path d="M12 3.8v8.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <!-- Vista de edición de tiempos -->
      <div class="pomo-view pomo-editor-view" hidden>
        <div class="editor-head">
          <span class="editor-title"></span>
          <button type="button" class="done-btn"></button>
        </div>

        <div class="editor-rows">
          <div class="editor-row">
            <span class="editor-label"><i class="dot-tag work"></i><span data-i18n="labelWork"></span></span>
            <div class="stepper-group">
              <button type="button" class="step-btn" data-field="pomoWorkMins" data-delta="-1">−</button>
              <input type="number" class="num-input" data-field="pomoWorkMins" min="1" max="240" />
              <span class="unit-txt" data-i18n="unitMin"></span>
              <button type="button" class="step-btn" data-field="pomoWorkMins" data-delta="1">+</button>
            </div>
          </div>

          <div class="editor-row">
            <span class="editor-label"><i class="dot-tag break"></i><span data-i18n="labelBreak"></span></span>
            <div class="stepper-group">
              <button type="button" class="step-btn" data-field="pomoBreakMins" data-delta="-1">−</button>
              <input type="number" class="num-input" data-field="pomoBreakMins" min="1" max="120" />
              <span class="unit-txt" data-i18n="unitMin"></span>
              <button type="button" class="step-btn" data-field="pomoBreakMins" data-delta="1">+</button>
            </div>
          </div>

          <div class="editor-row">
            <span class="editor-label"><i class="dot-tag long"></i><span data-i18n="labelLong"></span></span>
            <div class="stepper-group">
              <button type="button" class="step-btn" data-field="pomoLongBreakMins" data-delta="-1">−</button>
              <input type="number" class="num-input" data-field="pomoLongBreakMins" min="1" max="180" />
              <span class="unit-txt" data-i18n="unitLongEvery"></span>
              <input type="number" class="num-input cycles-input" data-field="pomoCyclesBeforeLong" min="1" max="12" style="width:30px" />
              <button type="button" class="step-btn" data-field="pomoCyclesBeforeLong" data-delta="1">+</button>
            </div>
          </div>
        </div>

        <div class="editor-presets">
          <button type="button" class="preset-chip" data-work="25" data-break="5" data-long="15" data-preset-key="presetTitleClassic">25 / 5</button>
          <button type="button" class="preset-chip" data-work="50" data-break="10" data-long="20" data-preset-key="presetTitleDeep">50 / 10</button>
          <button type="button" class="preset-chip" data-work="45" data-break="15" data-long="25" data-preset-key="presetTitleBlock">45 / 15</button>
          <button type="button" class="preset-chip" data-work="15" data-break="3" data-long="10" data-preset-key="presetTitleSprint">15 / 3</button>
        </div>

        <div class="editor-toggles">
          <button type="button" class="toggle-chip" data-toggle="pomoSound" data-i18n="toggleSound"></button>
          <button type="button" class="toggle-chip" data-toggle="pomoAutoStart" data-i18n="toggleAutoStart"></button>
        </div>
      </div>
    </div>
  `;

  const el = {
    card: root.querySelector('.pomo-card'),
    timerView: root.querySelector('.pomo-timer-view'),
    editorView: root.querySelector('.pomo-editor-view'),
    phasesList: root.querySelector('.pomo-phases'),
    phaseBtns: [...root.querySelectorAll('.phase-btn')],
    editBtn: root.querySelector('.edit-times-btn'),
    doneBtn: root.querySelector('.done-btn'),
    editorTitle: root.querySelector('.editor-title'),
    cfgSummary: root.querySelector('.cfg-summary'),
    taskInput: root.querySelector('.pomo-task'),
    timeWrap: root.querySelector('.pomo-time-wrap'),
    fill: root.querySelector('.pomo-fill'),
    dots: root.querySelector('.pomo-dots'),
    stats: root.querySelector('.pomo-stats'),
    toggleBtn: root.querySelector('.toggle-btn'),
    toggleIcon: root.querySelector('.toggle-icon'),
    toggleLabel: root.querySelector('.toggle-label'),
    resetBtn: root.querySelector('.reset-btn'),
    skipBtn: root.querySelector('.skip-btn'),
    nudgeBtns: [...root.querySelectorAll('.nudge-btn')],
    numInputs: [...root.querySelectorAll('.num-input')],
    cyclesInput: root.querySelector('.cycles-input'),
    stepBtns: [...root.querySelectorAll('.step-btn')],
    presetsWrap: root.querySelector('.editor-presets'),
    presetChips: [...root.querySelectorAll('.preset-chip')],
    toggleChips: [...root.querySelectorAll('.toggle-chip')],
    i18nNodes: [...root.querySelectorAll('[data-i18n]')],
  };

  const dotDisplay = new PomoDotDisplay(el.timeWrap);

  // Cargar tarea guardada
  try {
    el.taskInput.value = localStorage.getItem(STORAGE_TASK_KEY) || '';
  } catch {
    // sin acceso a localStorage
  }

  el.taskInput.addEventListener('input', () => {
    try {
      localStorage.setItem(STORAGE_TASK_KEY, el.taskInput.value);
    } catch {
      // ignorar
    }
  });

  function applyLocale(lang) {
    el.phasesList.setAttribute('aria-label', t(lang, 'phaseListLabel'));
    const phaseKeyMap = { work: 'phaseWork', break: 'phaseBreak', longBreak: 'phaseLongBreak' };
    el.phaseBtns.forEach((b) => {
      b.textContent = t(lang, phaseKeyMap[b.dataset.phase]);
    });

    el.editBtn.title = t(lang, 'editTimesTitle');
    el.taskInput.placeholder = t(lang, 'taskPlaceholder');
    el.taskInput.setAttribute('aria-label', t(lang, 'taskAriaLabel'));

    el.nudgeBtns.forEach((b) => {
      const isMinus = Number(b.dataset.nudge) < 0;
      b.title = t(lang, isMinus ? 'nudgeMinusTitle' : 'nudgePlusTitle');
    });
    el.timeWrap.title = t(lang, 'timeDisplayTitle');
    el.dots.title = t(lang, 'dotsTitle');
    el.stats.title = t(lang, 'statsTitle');
    el.resetBtn.title = t(lang, 'resetTitle');
    el.skipBtn.title = t(lang, 'skipTitle');

    el.editorTitle.textContent = t(lang, 'editorTitle');
    el.doneBtn.textContent = t(lang, 'editorDone');
    el.cyclesInput.title = t(lang, 'cyclesTitle');
    el.presetsWrap.setAttribute('aria-label', t(lang, 'presetsLabel'));

    el.presetChips.forEach((chip) => {
      chip.title = t(lang, chip.dataset.presetKey);
    });
    el.i18nNodes.forEach((node) => {
      node.textContent = t(lang, node.dataset.i18n);
    });
  }

  function notifyState() {
    onStateChange?.({
      running,
      phase,
      remainingMs,
      totalMs,
      formatted: formatMs(remainingMs),
      activeSession: running || remainingMs < totalMs,
    });
  }

  function render() {
    const s = getSettings();
    const lang = s.language || 'en';
    applyLocale(lang);

    el.card.dataset.phase = phase;
    el.timerView.hidden = editing;
    el.editorView.hidden = !editing;

    el.phaseBtns.forEach((b) => b.classList.toggle('active', b.dataset.phase === phase));
    el.cfgSummary.textContent = `${s.pomoWorkMins}/${s.pomoBreakMins}m`;

    const sec = Math.max(0, Math.ceil(remainingMs / 1000));
    const blink = running && !reducedMotion && sec % 2 === 1;
    dotDisplay.render(remainingMs, blink);

    const progress = totalMs > 0 ? Math.min(100, Math.max(0, ((totalMs - remainingMs) / totalMs) * 100)) : 0;
    el.fill.style.width = `${progress.toFixed(1)}%`;

    // Puntos de la ronda hacia el descanso largo
    const targetCycles = Math.max(1, Number(s.pomoCyclesBeforeLong) || 4);
    if (el.dots.childElementCount !== targetCycles) {
      el.dots.replaceChildren(
        ...Array.from({ length: targetCycles }, () => {
          const i = document.createElement('i');
          i.className = 'cycle-dot';
          return i;
        }),
      );
    }
    [...el.dots.children].forEach((dot, idx) => {
      dot.classList.toggle('done', idx < cycleInRound);
      dot.classList.toggle('current', phase === 'work' && idx === cycleInRound);
    });

    completedToday = loadTodayCount();
    el.stats.textContent = bannerKey ? t(lang, bannerKey) : t(lang, 'statsToday', { count: completedToday });

    el.toggleIcon.textContent = running ? '⏸' : '▶';
    el.toggleLabel.textContent = t(
      lang,
      running ? 'actionPause' : remainingMs < totalMs ? 'actionResume' : 'actionStart',
    );

    // Sincronizar campos del editor
    for (const input of el.numInputs) {
      if (document.activeElement !== input) {
        input.value = s[input.dataset.field] ?? '';
      }
    }
    for (const chip of el.presetChips) {
      chip.classList.toggle(
        'active',
        Number(chip.dataset.work) === s.pomoWorkMins && Number(chip.dataset.break) === s.pomoBreakMins,
      );
    }
    for (const chip of el.toggleChips) {
      chip.classList.toggle('on', Boolean(s[chip.dataset.toggle]));
    }

    notifyState();
  }

  function stopInterval() {
    clearInterval(tickTimer);
    tickTimer = 0;
  }

  function setEditorOpen(open) {
    editing = open;
    render();
  }

  function switchPhase(nextPhase, { autoRun = false, banner = '' } = {}) {
    stopInterval();
    running = false;
    phase = nextPhase;
    totalMs = phaseDurationMs(nextPhase);
    remainingMs = totalMs;
    bannerKey = banner;
    if (autoRun) start();
    else render();
  }

  function completePhase(fromSkip = false) {
    const s = getSettings();
    stopInterval();
    running = false;

    const wasWork = phase === 'work';
    if (wasWork && !fromSkip) {
      completedToday = loadTodayCount() + 1;
      saveTodayCount(completedToday);
    }
    if (wasWork) {
      const targetCycles = Math.max(1, Number(s.pomoCyclesBeforeLong) || 4);
      cycleInRound += 1;
      const isLong = cycleInRound >= targetCycles;
      if (isLong) cycleInRound = 0;

      if (!fromSkip) {
        if (s.pomoSound) playChime('workDone');
        triggerFlash();
      }
      switchPhase(isLong ? 'longBreak' : 'break', {
        autoRun: !fromSkip && Boolean(s.pomoAutoStart),
        banner: fromSkip ? '' : isLong ? 'bannerLongDone' : 'bannerWorkDone',
      });
    } else {
      if (!fromSkip) {
        if (s.pomoSound) playChime('breakDone');
        triggerFlash();
      }
      switchPhase('work', {
        autoRun: !fromSkip && Boolean(s.pomoAutoStart),
        banner: fromSkip ? '' : 'bannerBreakDone',
      });
    }
  }

  function triggerFlash() {
    el.card.classList.remove('completed-flash');
    void el.card.offsetWidth;
    el.card.classList.add('completed-flash');
  }

  function tick() {
    if (!running) return;
    remainingMs = Math.max(0, endAt - Date.now());
    if (remainingMs <= 0) {
      completePhase(false);
      return;
    }
    render();
  }

  function start() {
    if (running) return;
    if (remainingMs <= 0) remainingMs = phaseDurationMs(phase);
    bannerKey = '';
    running = true;
    endAt = Date.now() + remainingMs;
    stopInterval();
    tickTimer = setInterval(tick, 250);
    render();
  }

  function pause() {
    if (!running) return;
    remainingMs = Math.max(0, endAt - Date.now());
    running = false;
    stopInterval();
    render();
  }

  function reset() {
    stopInterval();
    running = false;
    bannerKey = '';
    totalMs = phaseDurationMs(phase);
    remainingMs = totalMs;
    render();
  }

  function nudgeMinutes(deltaMins) {
    const deltaMs = deltaMins * 60 * 1000;
    const next = Math.max(10_000, Math.min(240 * 60 * 1000, remainingMs + deltaMs));
    const diff = next - remainingMs;
    remainingMs = next;
    totalMs = Math.max(totalMs + diff, remainingMs);
    if (running) endAt += diff;
    bannerKey = '';
    render();
  }

  function applyDurationPatch(patch) {
    const prevDuration = phaseDurationMs(phase);
    const wasUntouched = !running && remainingMs === prevDuration;
    onPatchSettings(patch);
    const nextDuration = phaseDurationMs(phase);
    if (wasUntouched) {
      totalMs = nextDuration;
      remainingMs = nextDuration;
    } else if (!running && remainingMs > nextDuration) {
      totalMs = nextDuration;
      remainingMs = nextDuration;
    }
    render();
  }

  // --- Eventos de la interfaz ------------------------------------------

  el.phaseBtns.forEach((btn) =>
    btn.addEventListener('click', () => switchPhase(btn.dataset.phase)),
  );

  el.editBtn.addEventListener('click', () => setEditorOpen(true));
  el.doneBtn.addEventListener('click', () => setEditorOpen(false));
  el.timeWrap.addEventListener('dblclick', () => setEditorOpen(true));

  el.toggleBtn.addEventListener('click', () => (running ? pause() : start()));
  el.resetBtn.addEventListener('click', reset);
  el.skipBtn.addEventListener('click', () => completePhase(true));

  el.nudgeBtns.forEach((btn) =>
    btn.addEventListener('click', (e) => {
      const base = Number(btn.dataset.nudge) || 1;
      nudgeMinutes(e.shiftKey ? base * 5 : base);
    }),
  );

  el.stats.addEventListener('dblclick', () => {
    completedToday = 0;
    saveTodayCount(0);
    bannerKey = '';
    render();
  });

  const bounds = {
    pomoWorkMins: [1, 240],
    pomoBreakMins: [1, 120],
    pomoLongBreakMins: [1, 180],
    pomoCyclesBeforeLong: [1, 12],
  };

  function clampField(field, val) {
    const [min, max] = bounds[field] || [1, 180];
    return Math.min(max, Math.max(min, Math.round(Number(val) || min)));
  }

  el.stepBtns.forEach((btn) =>
    btn.addEventListener('click', () => {
      const field = btn.dataset.field;
      const delta = Number(btn.dataset.delta) || 0;
      const curr = Number(getSettings()[field]) || 1;
      applyDurationPatch({ [field]: clampField(field, curr + delta) });
    }),
  );

  el.numInputs.forEach((input) => {
    const commit = () => {
      const field = input.dataset.field;
      const val = clampField(field, input.value);
      input.value = val;
      applyDurationPatch({ [field]: val });
    };
    input.addEventListener('change', commit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        commit();
        input.blur();
      }
    });
    input.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const field = input.dataset.field;
        const curr = Number(getSettings()[field]) || 1;
        const delta = e.deltaY < 0 ? 1 : -1;
        const val = clampField(field, curr + delta);
        input.value = val;
        applyDurationPatch({ [field]: val });
      },
      { passive: false },
    );
  });

  el.presetChips.forEach((chip) =>
    chip.addEventListener('click', () => {
      applyDurationPatch({
        pomoWorkMins: Number(chip.dataset.work),
        pomoBreakMins: Number(chip.dataset.break),
        pomoLongBreakMins: Number(chip.dataset.long),
      });
    }),
  );

  el.toggleChips.forEach((chip) =>
    chip.addEventListener('click', () => {
      const key = chip.dataset.toggle;
      onPatchSettings({ [key]: !getSettings()[key] });
      render();
    }),
  );

  // Atajo de teclado: barra espaciadora para iniciar/pausar cuando estamos en Pomodoro
  window.addEventListener('keydown', (e) => {
    if (getSettings().mode !== 'pomodoro') return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space' && !editing) {
      e.preventDefault();
      if (running) pause();
      else start();
    } else if (e.key === 'Escape' && editing) {
      setEditorOpen(false);
    }
  });

  render();

  return {
    settingsChanged() {
      const nextDuration = phaseDurationMs(phase);
      if (!running && remainingMs === totalMs) {
        totalMs = nextDuration;
        remainingMs = nextDuration;
      }
      render();
    },
    isRunning: () => running,
  };
}
