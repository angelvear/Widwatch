// Tema "Analógico clásico": esfera SVG a 60 fps con subesfera de clima integrada.

import { formatTemp, weatherIconInner } from '../../weather.js';

const NS = 'http://www.w3.org/2000/svg';

function svg(tag, attrs, parent) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent?.append(el);
  return el;
}

export default {
  mount(root) {
    const s = svg('svg', { viewBox: '-110 -110 220 220', class: 'face' }, root);
    svg('circle', { r: 104, class: 'rim' }, s);
    svg('circle', { r: 98, class: 'dial' }, s);

    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      svg('line', {
        x1: 0, y1: major ? -80 : -86, x2: 0, y2: -91,
        class: major ? 'tick major' : 'tick',
        transform: `rotate(${i * 6})`,
      }, s);
    }
    for (let n = 1; n <= 12; n++) {
      const a = (n * 30 * Math.PI) / 180;
      const t = svg('text', { x: Math.sin(a) * 66, y: -Math.cos(a) * 66 + 5, class: 'num' }, s);
      t.textContent = n;
    }

    // Subesfera meteorológica a las 6 (debajo de las agujas)
    this.wxGroup = svg('g', { class: 'wx-subdial', transform: 'translate(0, 40)' }, s);
    svg('circle', { r: 21, class: 'subdial-ring' }, this.wxGroup);
    this.wxIcon = svg('svg', { x: -8, y: -15, width: 16, height: 16, viewBox: '0 0 24 24', class: 'subdial-icon' }, this.wxGroup);
    this.wxTemp = svg('text', { x: 0, y: 12, class: 'subdial-temp' }, this.wxGroup);

    this.date = svg('text', { x: 0, y: 40, class: 'date' }, s);
    this.hour = svg('line', { x1: 0, y1: 12, x2: 0, y2: -48, class: 'hand hour' }, s);
    this.minute = svg('line', { x1: 0, y1: 14, x2: 0, y2: -72, class: 'hand minute' }, s);
    this.second = svg('g', { class: 'second' }, s);
    svg('line', { x1: 0, y1: 20, x2: 0, y2: -84, class: 'hand sec' }, this.second);
    svg('circle', { r: 5, class: 'hub' }, s);
    svg('circle', { r: 2, class: 'hub-dot' }, s);

    this.lastWxKey = null;
  },

  update(now, { settings, weather, reducedMotion }) {
    const ms = now.getMilliseconds();
    const sec = now.getSeconds() + (reducedMotion ? 0 : ms / 1000);
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;

    this.hour.setAttribute('transform', `rotate(${hr * 30})`);
    this.minute.setAttribute('transform', `rotate(${min * 6})`);
    this.second.setAttribute('transform', `rotate(${sec * 6})`);
    this.second.style.display = settings.showSeconds ? '' : 'none';

    const showWx = Boolean(settings.showWeather && weather);
    this.wxGroup.style.display = showWx ? '' : 'none';

    if (showWx) {
      // Ventana de fecha desplazada a las 3 para no solapar con la subesfera de las 6
      this.date.setAttribute('x', 39);
      this.date.setAttribute('y', 3);

      const unit = settings.tempUnit || 'c';
      const wxKey = `${weather.kind}|${weather.tempC}|${unit}`;
      if (wxKey !== this.lastWxKey) {
        this.lastWxKey = wxKey;
        this.wxIcon.innerHTML = weatherIconInner(weather.kind);
        this.wxTemp.textContent = formatTemp(weather.tempC, unit).short;
      }
    } else {
      this.date.setAttribute('x', 0);
      this.date.setAttribute('y', 40);
    }

    const locale = settings.language === 'es' ? 'es-ES' : 'en-US';
    const dayKey = `${now.getDate()}|${locale}|${showWx}`;
    if (this.lastDay !== dayKey) {
      this.lastDay = dayKey;
      this.date.textContent = now
        .toLocaleDateString(locale, { weekday: 'short', day: 'numeric' })
        .toUpperCase();
    }
  },
};
