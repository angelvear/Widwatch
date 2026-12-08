// Traducciones de WidWatch (English / Español) y detección automática del idioma.

export function normalizeLanguage(lang) {
  return String(lang || '').toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function detectLanguage() {
  const raw = navigator.language || navigator.languages?.[0] || 'en';
  return normalizeLanguage(raw);
}

const STRINGS = {
  en: {
    modeNavLabel: 'WidWatch mode',
    tabClock: 'Clock',
    tabClockTitle: 'Clock mode',
    tabPomodoro: 'Pomodoro',
    tabPomodoroTitle: 'Pomodoro mode',

    phaseListLabel: 'Pomodoro phase',
    phaseWork: 'Focus',
    phaseBreak: 'Break',
    phaseLongBreak: 'Long',

    editTimesTitle: 'Edit work & break durations',
    taskPlaceholder: 'What are you focusing on?',
    taskAriaLabel: 'Current focus task',

    nudgeMinusTitle: 'Subtract 1 min (Shift: -5 min)',
    nudgePlusTitle: 'Add 1 min (Shift: +5 min)',
    timeDisplayTitle: 'Double-click to edit durations',

    dotsTitle: 'Progress toward long break',
    statsToday: '🍅 {count} today',
    statsTitle: "Double-click to reset today's counter",

    resetTitle: 'Reset current phase',
    skipTitle: 'Skip to next phase',
    actionStart: 'Start',
    actionPause: 'Pause',
    actionResume: 'Resume',

    editorTitle: 'Pomodoro times',
    editorDone: 'Done ✓',
    labelWork: 'Work',
    labelBreak: 'Break',
    labelLong: 'Long',
    unitMin: 'min',
    unitLongEvery: 'm · /',
    cyclesTitle: 'Focus sessions before long break',
    presetsLabel: 'Quick presets',
    presetTitleClassic: 'Classic: 25m work / 5m break',
    presetTitleDeep: 'Deep work: 50m work / 10m break',
    presetTitleBlock: 'Block: 45m work / 15m break',
    presetTitleSprint: 'Sprint: 15m work / 3m break',
    toggleSound: '🔔 Sound',
    toggleAutoStart: '⚡ Auto-start',

    bannerWorkDone: 'Nice work! Time for a break',
    bannerLongDone: 'Round complete! Long break',
    bannerBreakDone: 'Break over! Back to focus',

    trayPhaseWork: 'Focus',
    trayPhaseBreak: 'Break',
    trayPhaseLongBreak: 'Long break',
  },
  es: {
    modeNavLabel: 'Modo de WidWatch',
    tabClock: 'Reloj',
    tabClockTitle: 'Modo reloj',
    tabPomodoro: 'Pomodoro',
    tabPomodoroTitle: 'Modo Pomodoro',

    phaseListLabel: 'Fase del Pomodoro',
    phaseWork: 'Trabajo',
    phaseBreak: 'Descanso',
    phaseLongBreak: 'Largo',

    editTimesTitle: 'Editar tiempo de trabajo y descanso',
    taskPlaceholder: '¿En qué te enfocas hoy?',
    taskAriaLabel: 'Tarea de enfoque actual',

    nudgeMinusTitle: 'Restar 1 min (Mayús: -5 min)',
    nudgePlusTitle: 'Sumar 1 min (Mayús: +5 min)',
    timeDisplayTitle: 'Doble clic para editar tiempos',

    dotsTitle: 'Progreso hacia el descanso largo',
    statsToday: '🍅 {count} hoy',
    statsTitle: 'Doble clic para reiniciar el contador de hoy',

    resetTitle: 'Reiniciar fase actual',
    skipTitle: 'Saltar a la siguiente fase',
    actionStart: 'Iniciar',
    actionPause: 'Pausar',
    actionResume: 'Reanudar',

    editorTitle: 'Tiempos de Pomodoro',
    editorDone: 'Listo ✓',
    labelWork: 'Trabajo',
    labelBreak: 'Descanso',
    labelLong: 'Largo',
    unitMin: 'min',
    unitLongEvery: 'm · c/',
    cyclesTitle: 'Pomodoros antes del descanso largo',
    presetsLabel: 'Preajustes rápidos',
    presetTitleClassic: 'Clásico: 25m trabajo / 5m descanso',
    presetTitleDeep: 'Profundo: 50m trabajo / 10m descanso',
    presetTitleBlock: 'Bloque: 45m trabajo / 15m descanso',
    presetTitleSprint: 'Sprint: 15m trabajo / 3m descanso',
    toggleSound: '🔔 Sonido',
    toggleAutoStart: '⚡ Auto-continuar',

    bannerWorkDone: '¡Bien hecho! Toca descansar',
    bannerLongDone: '¡Ronda completa! Descanso largo',
    bannerBreakDone: '¡Descanso listo! A enfocarse',

    trayPhaseWork: 'Trabajo',
    trayPhaseBreak: 'Descanso',
    trayPhaseLongBreak: 'Descanso largo',
  },
};

export function t(lang, key, vars = {}) {
  const code = normalizeLanguage(lang);
  let text = STRINGS[code]?.[key] ?? STRINGS.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}
