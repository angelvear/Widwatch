// Tema "Digital minimal": hora grande, fecha y clima integrado debajo.

import { formatTemp, weatherColorClass, weatherIconSvg } from '../../weather.js';

const pad = (n) => String(n).padStart(2, '0');

export default {
  mount(root) {
    root.innerHTML = `
      <div class="panel">
        <div class="time">
          <span class="hh"></span><span class="colon">:</span><span class="mm"></span>
          <span class="ss"></span>
          <span class="ampm"></span>
        </div>
        <div class="meta">
          <span class="date"></span>
          <span class="wx" hidden>
            <span class="wx-sep">·</span>
            <span class="wx-icon"></span>
            <span class="wx-text"></span>
          </span>
        </div>
      </div>`;
    this.el = {
      hh: root.querySelector('.hh'),
      mm: root.querySelector('.mm'),
      ss: root.querySelector('.ss'),
      ampm: root.querySelector('.ampm'),
      colon: root.querySelector('.colon'),
      date: root.querySelector('.date'),
      wx: root.querySelector('.wx'),
      wxIcon: root.querySelector('.wx-icon'),
      wxText: root.querySelector('.wx-text'),
    };
    this.dateFmtCache = {};
    this.lastWxKey = null;
  },

  getDateFormatter(locale, compact) {
    const k = `${locale}|${compact ? 's' : 'l'}`;
    if (!this.dateFmtCache[k]) {
      this.dateFmtCache[k] = new Intl.DateTimeFormat(locale, {
        weekday: compact ? 'short' : 'long',
        day: 'numeric',
        month: compact ? 'short' : 'long',
      });
    }
    return this.dateFmtCache[k];
  },

  update(now, { settings, weather }) {
    const { hh, mm, ss, ampm, colon, date, wx, wxIcon, wxText } = this.el;
    let h = now.getHours();
    if (!settings.hour24) {
      ampm.textContent = h < 12 ? 'AM' : 'PM';
      h = h % 12 || 12;
    } else {
      ampm.textContent = '';
    }
    hh.textContent = settings.hour24 ? pad(h) : String(h);
    mm.textContent = pad(now.getMinutes());
    ss.textContent = settings.showSeconds ? pad(now.getSeconds()) : '';
    colon.classList.toggle('dim', now.getSeconds() % 2 === 1);

    const locale = settings.language === 'es' ? 'es-ES' : 'en-US';
    const showWx = Boolean(settings.showWeather && weather);
    date.textContent = this.getDateFormatter(locale, showWx).format(now);

    wx.hidden = !showWx;
    if (showWx) {
      const unit = settings.tempUnit || 'c';
      const wxKey = `${weather.kind}|${weather.tempC}|${weather.city}|${unit}`;
      if (wxKey !== this.lastWxKey) {
        this.lastWxKey = wxKey;
        const temp = formatTemp(weather.tempC, unit);
        wxIcon.className = `wx-icon ${weatherColorClass(weather.kind)}`;
        wxIcon.innerHTML = weatherIconSvg(weather.kind, 'class="wx-svg"');
        wxText.textContent = `${temp.full} ${weather.city}`;
      }
    }
  },
};
