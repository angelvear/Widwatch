// Anfitrión de temas y modo Pomodoro de WidWatch.
//
// Carga el tema elegido, reparte el "tick" al reloj, obtiene el clima local,
// gestiona la pestaña de Pomodoro y reacciona a los cambios de ajustes del menú.
// Funciona igual dentro de Tauri que en un navegador normal.

import { detectLanguage, normalizeLanguage, t } from './i18n.js';
import { createPomodoro, POMODORO_SIZE } from './pomodoro.js';
import { createWeatherService } from './weather.js';

const TAURI = window.__TAURI__ ?? null;
const invoke = (cmd, args) => (TAURI ? TAURI.core.invoke(cmd, args) : Promise.resolve());

const STORAGE_SETTINGS_KEY = 'widwatch:settings';
const TAB_BAR_HEIGHT = 34;
const INTERACTIVE_SELECTOR = 'button, input, textarea, select, a, label, [data-no-drag]';

const widget = document.getElementById('widget');
const modeNav = document.getElementById('mode-tabs');
const stage = document.getElementById('stage');
const pomoStage = document.getElementById('pomodoro-stage');
const themeCss = document.getElementById('theme-css');
const pomoBadge = document.getElementById('pomo-tab-badge');
const modeTabBtns = [...document.querySelectorAll('.mode-tab')];

const params = new URLSearchParams(location.search);
const hideTabs = params.get('notabs') === '1';
const isIsolatedPreview = params.get('preview') === '1';

if (hideTabs) widget.classList.add('no-tabs');

function loadBrowserSettings() {
  if (TAURI || isIsolatedPreview) return {};
  try {
    return JSON.parse(localStorage.getItem(STORAGE_SETTINGS_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveBrowserSettings(next) {
  if (TAURI || isIsolatedPreview) return;
  try {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignorar si localStorage no está disponible
  }
}

const savedBrowser = loadBrowserSettings();
const systemLanguage = detectLanguage();

/** Ajustes activos (en navegador usa URL > localStorage > valores por defecto). */
let settings = {
  language: params.has('lang')
    ? normalizeLanguage(params.get('lang'))
    : savedBrowser.language
      ? normalizeLanguage(savedBrowser.language)
      : systemLanguage,
  mode: params.get('mode') ?? savedBrowser.mode ?? 'clock',
  theme: params.get('theme') ?? savedBrowser.theme ?? 'dotmatrix',
  scale: Number(params.get('scale') ?? savedBrowser.scale ?? 1),
  locked: Boolean(savedBrowser.locked ?? false),
  hour24: params.has('hour24') ? params.get('hour24') !== '0' : (savedBrowser.hour24 ?? true),
  showSeconds: params.has('seconds')
    ? params.get('seconds') !== '0'
    : (savedBrowser.showSeconds ?? true),
  showWeather: params.has('weather')
    ? params.get('weather') !== '0'
    : (savedBrowser.showWeather ?? true),
  tempUnit: params.get('unit') === 'f' ? 'f' : (savedBrowser.tempUnit ?? 'c'),
  pomoWorkMins: Number(params.get('work') ?? savedBrowser.pomoWorkMins ?? 25),
  pomoBreakMins: Number(params.get('break') ?? savedBrowser.pomoBreakMins ?? 5),
  pomoLongBreakMins: Number(savedBrowser.pomoLongBreakMins ?? 15),
  pomoCyclesBeforeLong: Number(savedBrowser.pomoCyclesBeforeLong ?? 4),
  pomoAutoStart: Boolean(savedBrowser.pomoAutoStart ?? false),
  pomoSound: savedBrowser.pomoSound ?? true,
};

let manifests = new Map();
let current = null; // { id, manifest, module, root, ctx }
let pomodoro = null;
let weatherService = null;
let rafId = 0;
let timerId = 0;
let lastTooltip = 'WidWatch';
let lastPomoState = null;

async function loadManifests() {
  const ids = await fetch('themes/themes.json').then((r) => r.json());
  const list = await Promise.all(
    ids.map(async (id) => {
      try {
        const m = await fetch(`themes/${id}/manifest.json`).then((r) => r.json());
        return { ...m, id };
      } catch (err) {
        console.warn(`[WidWatch] El tema "${id}" no tiene manifest.json válido`, err);
        return null;
      }
    }),
  );
  return new Map(list.filter(Boolean).map((m) => [m.id, m]));
}

function makeContext(manifest) {
  return {
    settings: { ...settings },
    manifest,
    weather: weatherService?.getCurrent() ?? null,
    /** Ruta a un recurso dentro de la carpeta del tema (imágenes, fuentes…). */
    asset: (path) => `themes/${manifest.id}/${path}`,
    /** true si el usuario pidió menos animaciones en Windows. */
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}

function stopTicking() {
  cancelAnimationFrame(rafId);
  clearTimeout(timerId);
}

function startTicking() {
  stopTicking();
  if (!current || settings.mode !== 'clock' || document.hidden) return;
  const { module, ctx, manifest } = current;

  if (manifest.tick === 'frame') {
    const loop = () => {
      module.update?.(new Date(), ctx);
      rafId = requestAnimationFrame(loop);
    };
    loop();
  } else {
    // Un tick por segundo, alineado con el cambio real de segundo.
    const loop = () => {
      const now = new Date();
      module.update?.(now, ctx);
      timerId = setTimeout(loop, 1000 - now.getMilliseconds() + 5);
    };
    loop();
  }
}

function updateTooltip(text) {
  if (!TAURI || text === lastTooltip) return;
  lastTooltip = text;
  invoke('set_tray_tooltip', { text });
}

function refreshTooltip(pomoState = lastPomoState) {
  if (!pomoState) return;
  const lang = settings.language || systemLanguage;
  if (pomoState.running) {
    const key =
      pomoState.phase === 'work'
        ? 'trayPhaseWork'
        : pomoState.phase === 'break'
          ? 'trayPhaseBreak'
          : 'trayPhaseLongBreak';
    updateTooltip(`WidWatch · ${t(lang, key)} ${pomoState.formatted}`);
  } else {
    updateTooltip('WidWatch');
  }
}

function syncChrome() {
  const isPomo = settings.mode === 'pomodoro';
  const lang = normalizeLanguage(settings.language || systemLanguage);

  document.documentElement.lang = lang;
  widget.dataset.mode = settings.mode;
  widget.dataset.skin = settings.theme;
  widget.classList.toggle('is-locked', Boolean(settings.locked));
  modeNav.setAttribute('aria-label', t(lang, 'modeNavLabel'));

  modeTabBtns.forEach((btn) => {
    const isClock = btn.dataset.mode === 'clock';
    btn.classList.toggle('active', btn.dataset.mode === settings.mode);
    btn.title = t(lang, isClock ? 'tabClockTitle' : 'tabPomodoroTitle');
    const lbl = btn.querySelector('.tab-label');
    if (lbl) lbl.textContent = t(lang, isClock ? 'tabClock' : 'tabPomodoro');
  });

  stage.hidden = isPomo;
  pomoStage.hidden = !isPomo;
}

function clockSizeFor(manifest) {
  if (settings.showWeather && manifest?.weatherSize) {
    return manifest.weatherSize;
  }
  return manifest?.size ?? { width: 340, height: 140 };
}

function applySize() {
  const tabH = hideTabs ? 0 : TAB_BAR_HEIGHT;
  const scale = settings.scale || 1;
  let contentW;
  let contentH;

  if (settings.mode === 'pomodoro') {
    contentW = POMODORO_SIZE.width;
    contentH = POMODORO_SIZE.height;
  } else {
    const size = clockSizeFor(current?.manifest);
    contentW = size.width;
    contentH = size.height;
    stage.style.width = `${contentW}px`;
    stage.style.height = `${contentH}px`;
  }

  const totalW = Math.max(contentW, hideTabs ? 0 : 200);
  const totalH = contentH + tabH;

  widget.style.width = `${totalW}px`;
  widget.style.height = `${totalH}px`;
  widget.style.transform = `scale(${scale})`;

  return invoke('resize_window', { width: totalW * scale, height: totalH * scale });
}

function animateEnter(target) {
  target.classList.remove('entering');
  void target.offsetWidth;
  target.classList.add('entering');
}

async function mountTheme(id) {
  const manifest = manifests.get(id) ?? manifests.values().next().value;
  if (!manifest) throw new Error('No hay ningún tema disponible');

  stopTicking();
  current?.module.unmount?.(current.ctx);
  stage.replaceChildren();

  themeCss.href = `themes/${manifest.id}/${manifest.style ?? 'style.css'}`;
  const module = (await import(`./themes/${manifest.id}/${manifest.script ?? 'clock.js'}`)).default;

  const root = document.createElement('div');
  root.className = `theme theme-${manifest.id}`;
  stage.append(root);

  const ctx = makeContext(manifest);
  current = { id: manifest.id, manifest, module, root, ctx };
  module.mount(root, ctx);
  module.update?.(new Date(), ctx);

  syncChrome();
  await applySize();

  if (settings.mode === 'clock') {
    animateEnter(stage);
    startTicking();
  }
}

async function patchSettings(patch) {
  const prev = { ...settings };
  settings = { ...settings, ...patch };
  saveBrowserSettings(settings);

  if (TAURI) {
    const saved = await invoke('update_settings', { patch });
    if (saved) settings = { ...settings, ...saved };
  }

  await handleSettingsTransition(prev);
}

async function applySettings(next) {
  const prev = { ...settings };
  settings = {
    ...settings,
    ...next,
    language: next.language ? normalizeLanguage(next.language) : settings.language,
  };
  saveBrowserSettings(settings);
  await handleSettingsTransition(prev);
}

async function handleSettingsTransition(prev) {
  if (!current || prev.theme !== settings.theme) {
    await mountTheme(settings.theme);
    pomodoro?.settingsChanged();
    refreshTooltip();
    return;
  }

  current.ctx.settings = { ...settings };
  current.ctx.weather = weatherService?.getCurrent() ?? current.ctx.weather;
  syncChrome();

  if (
    prev.mode !== settings.mode ||
    prev.scale !== settings.scale ||
    prev.showWeather !== settings.showWeather
  ) {
    await applySize();
  }

  if (prev.showWeather !== settings.showWeather) {
    if (settings.showWeather) weatherService?.start();
    else weatherService?.stop();
  }

  if (prev.mode !== settings.mode) {
    if (settings.mode === 'pomodoro') {
      stopTicking();
      animateEnter(pomoStage);
    } else {
      current.module.update?.(new Date(), current.ctx);
      animateEnter(stage);
      startTicking();
    }
  } else if (settings.mode === 'clock') {
    current.module.settingsChanged?.(current.ctx);
    current.module.update?.(new Date(), current.ctx);
  }

  pomodoro?.settingsChanged();
  refreshTooltip();
}

// Cambio de pestaña (Reloj <-> Pomodoro)
modeTabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const nextMode = btn.dataset.mode;
    if (nextMode && nextMode !== settings.mode) {
      patchSettings({ mode: nextMode });
    }
  });
});

// Arrastrar la ventana con clic izquierdo fuera de botones y campos editables.
widget.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || !TAURI) return;
  if (e.target.closest(INTERACTIVE_SELECTOR)) return;
  TAURI.window.getCurrentWindow().startDragging();
});

// Menú contextual con clic derecho (excepto dentro de campos de texto para permitir copiar/pegar).
window.addEventListener('contextmenu', (e) => {
  if (e.target.closest('input, textarea')) return;
  e.preventDefault();
  invoke('show_context_menu');
});

// Ahorra batería en las animaciones del reloj cuando la ventana está oculta.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopTicking();
  else startTicking();
});

async function boot() {
  manifests = await loadManifests();

  if (TAURI) {
    const remote = await invoke('get_settings');
    settings = {
      ...settings,
      ...remote,
      language: remote?.language ? normalizeLanguage(remote.language) : systemLanguage,
    };
    await invoke('register_themes', {
      themes: [...manifests.values()].map((m) => ({
        id: m.id,
        name: m.name,
        nameEn: m.nameEn ?? null,
      })),
      detectedLanguage: systemLanguage,
    });
    await TAURI.event.listen('settings-changed', (e) => applySettings(e.payload));
    await TAURI.event.listen('weather-refresh', () => weatherService?.refresh());
  }

  weatherService = createWeatherService({
    disabled: params.get('weather') === 'off',
    onUpdate: (data) => {
      if (!current) return;
      current.ctx.weather = data;
      if (settings.mode === 'clock') {
        current.module.update?.(new Date(), current.ctx);
      }
    },
  });
  if (settings.showWeather) weatherService.start();

  pomodoro = createPomodoro({
    root: pomoStage,
    getSettings: () => settings,
    onPatchSettings: (patch) => {
      patchSettings(patch);
    },
    onStateChange: (state) => {
      lastPomoState = state;
      widget.classList.toggle('pomo-running', state.running);
      const showBadge = settings.mode === 'clock' && state.activeSession;
      pomoBadge.hidden = !showBadge;
      if (showBadge) pomoBadge.textContent = state.formatted;
      refreshTooltip(state);
    },
  });

  await mountTheme(settings.theme);
  if (settings.mode === 'pomodoro') {
    stopTicking();
    animateEnter(pomoStage);
  }
  await invoke('clock_ready');
}

boot().catch((err) => {
  console.error('[WidWatch]', err);
  invoke('clock_ready');
});
