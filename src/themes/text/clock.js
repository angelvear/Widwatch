import { formatTemp, weatherText } from '../../weather.js';

// Tema "En palabras" / "Word Clock": redondea a los 5 minutos más cercanos
// y dice la hora de forma natural en español o inglés.

const HOURS_ES = ['doce', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis',
  'siete', 'ocho', 'nueve', 'diez', 'once'];
const PAST_ES = { 0: 'en punto', 5: 'y cinco', 10: 'y diez', 15: 'y cuarto',
  20: 'y veinte', 25: 'y veinticinco', 30: 'y media' };
const TO_ES = { 35: 'menos veinticinco', 40: 'menos veinte', 45: 'menos cuarto',
  50: 'menos diez', 55: 'menos cinco' };

const HOURS_EN = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six',
  'seven', 'eight', 'nine', 'ten', 'eleven'];
const MINUTES_EN = {
  5: 'five past',
  10: 'ten past',
  15: 'a quarter past',
  20: 'twenty past',
  25: 'twenty-five past',
  30: 'half past',
  35: 'twenty-five to',
  40: 'twenty to',
  45: 'a quarter to',
  50: 'ten to',
  55: 'five to',
};

function partOfDayEs(h) {
  if (h < 6) return 'de la madrugada';
  if (h < 13) return 'de la mañana';
  if (h < 21) return 'de la tarde';
  return 'de la noche';
}

function partOfDayEn(h) {
  if (h < 5 || h >= 21) return 'at night';
  if (h < 12) return 'in the morning';
  if (h < 18) return 'in the afternoon';
  return 'in the evening';
}

function roundToFive(date) {
  let h = date.getHours();
  let m = Math.round((date.getMinutes() + date.getSeconds() / 60) / 5) * 5;
  if (m === 60) { m = 0; h += 1; }
  const shown = m > 30 ? h + 1 : h; // "las cuatro menos cuarto" / "a quarter to four"
  return { h24: shown % 24, m };
}

export function toWordsEs(date) {
  const { h24, m } = roundToFive(date);
  const word = HOURS_ES[h24 % 12];
  return {
    lead: word === 'una' ? 'Es la' : 'Son las',
    hour: word,
    minutes: m > 30 ? TO_ES[m] : PAST_ES[m],
    tail: h24 === 0 && m === 0 ? 'medianoche' : h24 === 12 && m === 0 ? 'mediodía' : partOfDayEs(h24),
  };
}

export function toWordsEn(date) {
  const { h24, m } = roundToFive(date);
  const word = HOURS_EN[h24 % 12];
  if (m === 0) {
    return {
      lead: "It's",
      hour: word,
      minutes: "o'clock",
      tail: h24 === 0 ? 'midnight' : h24 === 12 ? 'noon' : partOfDayEn(h24),
    };
  }
  return {
    lead: `It's ${MINUTES_EN[m]}`,
    hour: word,
    minutes: '',
    tail: partOfDayEn(h24),
  };
}

export function toWords(date, lang = 'en') {
  return lang === 'es' ? toWordsEs(date) : toWordsEn(date);
}

export default {
  mount(root) {
    root.innerHTML = `
      <p class="phrase">
        <span class="lead"></span>
        <strong class="hour"></strong>
        <span class="minutes"></span>
      </p>
      <p class="tail"></p>`;
    this.el = Object.fromEntries(
      ['lead', 'hour', 'minutes', 'tail'].map((k) => [k, root.querySelector(`.${k}`)]),
    );
    this.root = root;
  },

  update(now, { settings, weather }) {
    const lang = settings.language === 'es' ? 'es' : 'en';
    const w = toWords(now, lang);
    const showWx = Boolean(settings.showWeather && weather);
    const unit = settings.tempUnit || 'c';

    let tail = w.tail;
    let wxSig = 'none';
    if (showWx) {
      const temp = formatTemp(weather.tempC, unit).short;
      const phrase = weatherText(weather.kind, lang).wordPhrase;
      const city = String(weather.city || '').trim();
      tail =
        lang === 'es'
          ? `${w.tail} · ${temp} y ${phrase}${city ? ` en ${city}` : ''}`
          : `${w.tail} · ${temp} and ${phrase}${city ? ` in ${city}` : ''}`;
      wxSig = `${weather.kind}|${weather.tempC}|${city}|${unit}`;
    }

    const key = `${lang}|${Object.values(w).join('|')}|${wxSig}`;
    if (key === this.last) return; // solo cambia cada ~5 minutos, idioma o clima
    const first = this.last === undefined;
    this.last = key;

    for (const [k, v] of Object.entries({ ...w, tail })) this.el[k].textContent = v;
    if (!first) {
      this.root.classList.remove('changed');
      void this.root.offsetWidth;
      this.root.classList.add('changed');
    }
  },
};
