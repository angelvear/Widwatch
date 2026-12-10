// Tema "Flip clock": tarjetas abatibles 3D + tarjeta de clima integrada en la carcasa.

import { formatTemp, weatherIconSvg } from '../../weather.js';

class FlipDigit {
  constructor(parent) {
    this.el = document.createElement('div');
    this.el.className = 'card';
    this.el.innerHTML = `
      <div class="half upper"><span></span></div>
      <div class="half lower"><span></span></div>
      <div class="flap front"><span></span></div>
      <div class="flap back"><span></span></div>`;
    [this.upper, this.lower, this.front, this.back] = [...this.el.querySelectorAll('span')];
    this.value = null;
    this.el.querySelector('.back').addEventListener('animationend', () => {
      this.lower.textContent = this.value;
      this.el.classList.remove('flipping');
    });
    parent.append(this.el);
  }

  set(next, animate) {
    if (next === this.value) return;
    const prev = this.value ?? next;
    this.value = next;

    if (!animate) {
      for (const s of [this.upper, this.lower, this.front, this.back]) s.textContent = next;
      return;
    }
    this.upper.textContent = next;
    this.lower.textContent = prev;
    this.front.textContent = prev;
    this.back.textContent = next;
    this.el.classList.remove('flipping');
    void this.el.offsetWidth; // reinicia la animación
    this.el.classList.add('flipping');
  }
}

const pad = (n) => String(n).padStart(2, '0');

export default {
  mount(root) {
    const wrap = document.createElement('div');
    wrap.className = 'flip';
    root.append(wrap);

    const group = (cls) => {
      const g = document.createElement('div');
      g.className = `group ${cls}`;
      wrap.append(g);
      return [new FlipDigit(g), new FlipDigit(g)];
    };
    const sep = (cls) => {
      const s = document.createElement('div');
      s.className = `sep ${cls}`;
      s.innerHTML = '<i></i><i></i>';
      wrap.append(s);
    };

    this.h = group('hours');
    sep('sep-min');
    this.m = group('minutes');
    sep('sep-sec');
    this.s = group('seconds');

    // Tarjeta abatible de clima acoplada dentro del mismo bloque
    this.wxSep = document.createElement('div');
    this.wxSep.className = 'sep sep-wx';
    this.wxSep.innerHTML = '<i></i>';
    wrap.append(this.wxSep);

    this.wxCard = document.createElement('div');
    this.wxCard.className = 'card weather-card';
    this.wxCard.innerHTML = `
      <div class="half upper"></div>
      <div class="half lower"></div>
      <div class="wx-face">
        <span class="wx-icon"></span>
        <span class="wx-temp"></span>
      </div>`;
    wrap.append(this.wxCard);

    this.wxIcon = this.wxCard.querySelector('.wx-icon');
    this.wxTemp = this.wxCard.querySelector('.wx-temp');
    this.wrap = wrap;
    this.first = true;
    this.lastWxKey = null;
  },

  update(now, { settings, weather, reducedMotion }) {
    let h = now.getHours();
    if (!settings.hour24) h = h % 12 || 12;
    const digits = [pad(h), pad(now.getMinutes()), pad(now.getSeconds())];
    const animate = !this.first && !reducedMotion;

    [this.h, this.m, this.s].forEach((pair, i) => {
      pair[0].set(digits[i][0], animate);
      pair[1].set(digits[i][1], animate);
    });
    this.wrap.classList.toggle('no-seconds', !settings.showSeconds);

    const showWx = Boolean(settings.showWeather && weather);
    this.wrap.classList.toggle('no-weather', !showWx);
    if (showWx) {
      const unit = settings.tempUnit || 'c';
      const wxKey = `${weather.kind}|${weather.tempC}|${unit}`;
      if (wxKey !== this.lastWxKey) {
        this.lastWxKey = wxKey;
        this.wxIcon.innerHTML = weatherIconSvg(weather.kind, 'class="wx-svg"');
        this.wxTemp.textContent = formatTemp(weather.tempC, unit).short;
      }
    }

    this.first = false;
  },
};
