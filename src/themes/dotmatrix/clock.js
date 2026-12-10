// Tema "Matriz de puntos": cada dígito es una rejilla de 5×7 puntos LED,
// con horas y segundos en blanco, minutos en rojo y clima LED integrado.

import { DOT_WEATHER_GLYPHS, formatTemp, weatherText } from '../../weather.js';

const NS = 'http://www.w3.org/2000/svg';

/** Fuente 5×7 (números, letras mayúsculas y símbolos): "1" = punto encendido. */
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
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['000', '000', '000', '000', '000', '010', '000'],
  '°': ['010', '101', '010', '000', '000', '000', '000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  ':': ['0', '0', '1', '0', '1', '0', '0'],
};

const ROWS = 7;
const PITCH = 10; // distancia entre centros de puntos
const RADIUS = 3.6;
const PAD_X = 18;
const PAD_Y = 22;

const pad = (n) => String(n).padStart(2, '0');

function normalizeCity(city) {
  return String(city || 'LOCAL')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 .-]/g, '')
    .trim()
    .slice(0, 10) || 'LOCAL';
}

function el(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.append(n);
  return n;
}

/** Un carácter de la matriz: guarda sus puntos para encenderlos/apagarlos. */
class DotChar {
  constructor(svg, x0, y0, width, role = '', pitch = PITCH, radius = RADIUS) {
    this.dots = [];
    const cls = role ? `dot dot-${role}` : 'dot';
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < width; c++) {
        const dot = el(
          'circle',
          {
            cx: x0 + c * pitch + pitch / 2,
            cy: y0 + r * pitch + pitch / 2,
            r: radius,
            class: cls,
          },
          svg,
        );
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
      row.forEach((dot, c) => dot.classList.toggle('on', glyph[r]?.[c] === '1')),
    );
  }
}

/** Dibuja texto estático de puntos LED (temperatura, ciudad) en la fila de clima. */
function renderDotText(parent, text, xStart, yCenter, pitch, radius, roleFn) {
  const y0 = yCenter - (ROWS * pitch) / 2;
  let x = xStart;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const glyph = FONT[ch] ?? FONT[' '];
    const cols = glyph[0].length;
    const role = roleFn ? roleFn(ch, i) : 'wx';
    const dc = new DotChar(parent, x, y0, cols, role, pitch, radius);
    dc.set(ch);
    x += (cols + 1) * pitch;
  }
  return x - pitch;
}

function measureDotCols(text) {
  let cols = 0;
  for (let i = 0; i < text.length; i++) {
    if (i > 0) cols += 1;
    const glyph = FONT[text[i]] ?? FONT[' '];
    cols += glyph[0].length;
  }
  return cols;
}

function renderWeatherIconDots(parent, kind, x0, yCenter) {
  const glyph = DOT_WEATHER_GLYPHS[kind] ?? DOT_WEATHER_GLYPHS['partly-day'];
  const pitch = 4.5;
  const radius = 1.62;
  const y0 = yCenter - (ROWS * pitch) / 2;
  for (let r = 0; r < glyph.length; r++) {
    for (let c = 0; c < glyph[r].length; c++) {
      const cell = glyph[r][c];
      let cls = 'dot';
      if (cell === 's') cls = 'dot dot-wx-sun on';
      else if (cell === 'w') cls = 'dot dot-wx-cloud on';
      else if (cell === 'b') cls = 'dot dot-wx-cool on';
      el(
        'circle',
        {
          cx: x0 + c * pitch + pitch / 2,
          cy: y0 + r * pitch + pitch / 2,
          r: radius,
          class: cls,
        },
        parent,
      );
    }
  }
}

export default {
  mount(root, ctx) {
    this.root = root;
    this.lastWxKey = null;
    this.build(ctx.settings.showSeconds, ctx.settings.showWeather);
  },

  /** Crea la rejilla: horas (h) y segundos (s) en blanco, minutos (m) en rojo. */
  build(showSeconds, showWeather) {
    this.showSeconds = showSeconds;
    this.showWeather = showWeather;
    this.lastWxKey = null;

    const layout = showSeconds ? 'hh:mm:ss' : 'hh:mm';
    const roleMap = { h: 'hour', m: 'minute', s: 'second' };

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'matrix');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    const bg = el('rect', { class: 'panel' }, svg);

    const w = showWeather ? 426 : (showSeconds ? 39 : 23) * PITCH + PAD_X * 2;
    const h = showWeather ? 178 : ROWS * PITCH + PAD_Y * 2;
    const clockCols = showSeconds ? 39 : 23;
    const clockStartX = showWeather ? (w - clockCols * PITCH) / 2 : PAD_X;
    const clockStartY = showWeather ? 17 : PAD_Y;

    this.digits = [];
    this.colons = [];
    let col = 0;
    for (const [i, token] of [...layout].entries()) {
      if (i > 0) col += 1;
      if (token === ':') {
        const colon = new DotChar(svg, clockStartX + col * PITCH, clockStartY, 1, 'colon');
        colon.set(':');
        this.colons.push(colon);
        col += 1;
      } else {
        this.digits.push(
          new DotChar(svg, clockStartX + col * PITCH, clockStartY, 5, roleMap[token]),
        );
        col += 5;
      }
    }

    if (showWeather) {
      el(
        'line',
        { x1: 18, y1: 102, x2: w - 18, y2: 102, class: 'wx-divider' },
        svg,
      );
      this.wxGroup = el('g', { class: 'wx-band' }, svg);
    } else {
      this.wxGroup = null;
    }

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    Object.entries({ x: 1, y: 1, width: w - 2, height: h - 2, rx: 18 }).forEach(([k, v]) =>
      bg.setAttribute(k, v),
    );

    this.root.replaceChildren(svg);
  },

  updateWeatherBand(weather, settings) {
    if (!this.wxGroup) return;
    const lang = settings.language === 'es' ? 'es' : 'en';
    const unit = settings.tempUnit || 'c';
    const key = weather
      ? `${weather.updatedAt}|${weather.kind}|${weather.tempC}|${weather.maxC}|${weather.minC}|${weather.city}|${unit}|${lang}`
      : `loading|${unit}|${lang}`;
    if (key === this.lastWxKey) return;
    this.lastWxKey = key;

    this.wxGroup.replaceChildren();
    const yCenter = 139;

    if (!weather) {
      renderWeatherIconDots(this.wxGroup, 'partly-day', 20, yCenter);
      renderDotText(this.wxGroup, `--°${unit === 'f' ? 'F' : 'C'}`, 82, yCenter, 4.4, 1.56, (ch) =>
        ch === 'C' || ch === 'F' ? 'minute' : 'wx',
      );
      const loading = el('text', { x: 404, y: 143, class: 'wx-city-fallback' }, this.wxGroup);
      loading.textContent = lang === 'es' ? 'BUSCANDO CLIMA…' : 'LOADING WEATHER…';
      return;
    }

    renderWeatherIconDots(this.wxGroup, weather.kind, 20, yCenter);

    const temp = formatTemp(weather.tempC, unit);
    const tempText = `${temp.value}°${temp.unitChar}`;
    renderDotText(this.wxGroup, tempText, 82, yCenter, 4.4, 1.56, (ch) =>
      ch === 'C' || ch === 'F' ? 'minute' : 'wx',
    );

    // Máxima / mínima diaria
    if (weather.maxC != null && weather.minC != null) {
      const hi = formatTemp(weather.maxC, unit);
      const lo = formatTemp(weather.minC, unit);
      const hiPrefix = lang === 'es' ? 'MAX' : 'H';
      const loPrefix = lang === 'es' ? 'MIN' : 'L';
      const hiEl = el('text', { x: 212, y: 134, class: 'wx-range' }, this.wxGroup);
      hiEl.textContent = `${hiPrefix}:${hi.short}`;
      const loEl = el('text', { x: 212, y: 150, class: 'wx-range wx-range-lo' }, this.wxGroup);
      loEl.textContent = `${loPrefix}:${lo.short}`;
    }

    // Nombre de ciudad en puntos LED (ajustando paso si el nombre es largo)
    const city = normalizeCity(weather.city);
    const cols = measureDotCols(city);
    const maxCityW = 142;
    const cityPitch = Math.min(3.15, maxCityW / Math.max(1, cols));
    const cityRadius = cityPitch * 0.35;
    const cityW = cols * cityPitch;
    const cityX = 406 - cityW;
    renderDotText(this.wxGroup, city, cityX, yCenter - 5, cityPitch, cityRadius, () => 'wx');

    const cond = el('text', { x: 406, y: 162, class: 'wx-cond' }, this.wxGroup);
    cond.textContent = weatherText(weather.kind, lang).label.toUpperCase();
  },

  update(now, { settings, weather, reducedMotion }) {
    if (settings.showSeconds !== this.showSeconds || settings.showWeather !== this.showWeather) {
      this.build(settings.showSeconds, settings.showWeather);
    }
    this.root.classList.toggle('no-anim', reducedMotion);

    let h = now.getHours();
    if (!settings.hour24) h = h % 12 || 12;
    const hh = settings.hour24 ? pad(h) : String(h).padStart(2, ' ');
    const text = hh + pad(now.getMinutes()) + pad(now.getSeconds());

    this.digits.forEach((d, i) => d.set(text[i]));

    const blink = now.getSeconds() % 2 === 1 && !reducedMotion;
    for (const c of this.colons) c.set(blink ? ' ' : ':');

    if (settings.showWeather) {
      this.updateWeatherBand(weather, settings);
    }
  },
};
