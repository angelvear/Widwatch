// Servicio meteorológico local de WidWatch.
//
// Detecta la ciudad y coordenadas aproximadas por IP (sin claves de API) y
// consulta el tiempo actual + máxima/mínima en Open-Meteo cada 15 minutos.

const CACHE_KEY = 'widwatch:weatherCache';
const REFRESH_MS = 15 * 60 * 1000;

export function wmoToKind(code, isDay = 1) {
  const c = Number(code);
  const day = Boolean(isDay);
  if (c === 0) return day ? 'clear-day' : 'clear-night';
  if (c === 1 || c === 2) return day ? 'partly-day' : 'partly-night';
  if (c === 3) return 'cloudy';
  if (c === 45 || c === 48) return 'fog';
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
  if (c >= 95 && c <= 99) return 'storm';
  return day ? 'partly-day' : 'partly-night';
}

export function formatTemp(celsius, unit = 'c') {
  if (celsius == null || Number.isNaN(Number(celsius))) {
    const unitChar = unit === 'f' ? 'F' : 'C';
    return { value: '--', unitChar, short: '--°', full: `--°${unitChar}` };
  }
  const isF = unit === 'f';
  const raw = isF ? (Number(celsius) * 9) / 5 + 32 : Number(celsius);
  const value = Math.round(raw);
  const unitChar = isF ? 'F' : 'C';
  return { value, unitChar, short: `${value}°`, full: `${value}°${unitChar}` };
}

const LABELS = {
  en: {
    'clear-day': { label: 'Clear', wordPhrase: 'clear' },
    'clear-night': { label: 'Clear', wordPhrase: 'clear' },
    'partly-day': { label: 'Partly cloudy', wordPhrase: 'partly cloudy' },
    'partly-night': { label: 'Partly cloudy', wordPhrase: 'partly cloudy' },
    cloudy: { label: 'Cloudy', wordPhrase: 'cloudy' },
    fog: { label: 'Fog', wordPhrase: 'foggy' },
    rain: { label: 'Rain', wordPhrase: 'rainy' },
    snow: { label: 'Snow', wordPhrase: 'snowing' },
    storm: { label: 'Storm', wordPhrase: 'stormy' },
  },
  es: {
    'clear-day': { label: 'Despejado', wordPhrase: 'despejado' },
    'clear-night': { label: 'Despejado', wordPhrase: 'despejado' },
    'partly-day': { label: 'Parcial', wordPhrase: 'poco nuboso' },
    'partly-night': { label: 'Parcial', wordPhrase: 'poco nuboso' },
    cloudy: { label: 'Nublado', wordPhrase: 'nublado' },
    fog: { label: 'Niebla', wordPhrase: 'con niebla' },
    rain: { label: 'Lluvia', wordPhrase: 'lluvioso' },
    snow: { label: 'Nieve', wordPhrase: 'nevando' },
    storm: { label: 'Tormenta', wordPhrase: 'con tormenta' },
  },
};

export function weatherText(kind, lang = 'en') {
  const dict = lang === 'es' ? LABELS.es : LABELS.en;
  return dict[kind] ?? dict['clear-day'];
}

export function weatherColorClass(kind) {
  if (kind === 'clear-day' || kind === 'partly-day') return 'wx-warm';
  if (kind === 'rain' || kind === 'snow' || kind === 'storm') return 'wx-cool';
  return 'wx-neutral';
}

/** Trazos SVG minimalistas (viewBox 0 0 24 24) para los temas vectoriales y HTML. */
export function weatherIconInner(kind) {
  switch (kind) {
    case 'clear-day':
      return `
        <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8" />
        <path d="M12 2.5v2.3M12 19.2v2.3M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.3M19.2 12h2.3M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
              fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />`;
    case 'clear-night':
      return `<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z"
                    fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />`;
    case 'partly-day':
      return `
        <path d="M9.5 6.2a3.3 3.3 0 0 1 3.1 2.2M9.5 3.3v1.2M4.8 5.2l.9.9M3 9.7h1.2M14.2 5.2l-.9.9"
              fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
        <path d="M8.5 18.5h8.6a3.4 3.4 0 0 0 .3-6.8 4.6 4.6 0 0 0-8.8-1A3.6 3.6 0 0 0 8.5 18.5z"
              fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />`;
    case 'partly-night':
      return `
        <path d="M9.2 4.8a3.8 3.8 0 0 0 3.7 4.7 3.8 3.8 0 0 1-5.1 1.4 3.8 3.8 0 0 1 1.4-6.1z"
              fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
        <path d="M8.5 19h8.6a3.4 3.4 0 0 0 .3-6.8 4.6 4.6 0 0 0-8.8-1A3.6 3.6 0 0 0 8.5 19z"
              fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />`;
    case 'fog':
      return `
        <path d="M6.5 13h11a3.2 3.2 0 0 0 .2-6.4A4.4 4.4 0 0 0 9.1 5.7 3.5 3.5 0 0 0 6.5 13z"
              fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M4.5 16.5h15M6.5 19.8h11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />`;
    case 'rain':
      return `
        <path d="M6.8 14.5h10.4a3.3 3.3 0 0 0 .3-6.6 4.5 4.5 0 0 0-8.6-1A3.6 3.6 0 0 0 6.8 14.5z"
              fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M8.5 17.4l-1 3M12.5 17.4l-1 3M16.5 17.4l-1 3"
              fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />`;
    case 'snow':
      return `
        <path d="M6.8 14.2h10.4a3.3 3.3 0 0 0 .3-6.6 4.5 4.5 0 0 0-8.6-1A3.6 3.6 0 0 0 6.8 14.2z"
              fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        <circle cx="8.5" cy="18.2" r="1.1" fill="currentColor" />
        <circle cx="12.2" cy="19.6" r="1.1" fill="currentColor" />
        <circle cx="15.8" cy="18.2" r="1.1" fill="currentColor" />`;
    case 'storm':
      return `
        <path d="M6.8 14.2h10.4a3.3 3.3 0 0 0 .3-6.6 4.5 4.5 0 0 0-8.6-1A3.6 3.6 0 0 0 6.8 14.2z"
              fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M12.8 14.4l-2.1 3.6h2.7l-1.7 3.5"
              fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />`;
    case 'cloudy':
    default:
      return `<path d="M6.8 17.5h10.4a3.4 3.4 0 0 0 .3-6.8 4.7 4.7 0 0 0-8.9-1A3.8 3.8 0 0 0 6.8 17.5z"
                    fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />`;
  }
}

export function weatherIconSvg(kind, attrs = 'class="wx-svg"') {
  return `<svg viewBox="0 0 24 24" ${attrs} aria-hidden="true">${weatherIconInner(kind)}</svg>`;
}

/**
 * Iconos LED de 11×7 puntos para el tema Dot Matrix:
 * 's' = punto cálido (sol/rayo), 'w' = blanco (nube/luna), 'b' = azul (lluvia/nieve), '0' = apagado.
 */
export const DOT_WEATHER_GLYPHS = {
  'clear-day': [
    '00000s00000',
    '00s0sss0s00',
    '000sssss000',
    '0sssssssss0',
    '000sssss000',
    '00s0sss0s00',
    '00000s00000',
  ],
  'clear-night': [
    '0000www0000',
    '000www00000',
    '00www0000s0',
    '00www000000',
    '00wwww00s00',
    '000wwwww000',
    '0000wwww000',
  ],
  'partly-day': [
    '00s0s000000',
    '0sssss00000',
    '00ssswww000',
    '0s0wwwwwww0',
    '00wwwwwwww0',
    '0wwwwwwwww0',
    '00000000000',
  ],
  'partly-night': [
    '00ww0000000',
    '0www0000000',
    '0ww00www000',
    '000wwwwwww0',
    '00wwwwwwww0',
    '0wwwwwwwww0',
    '00000000000',
  ],
  cloudy: [
    '00000000000',
    '0000www0000',
    '000wwwww000',
    '0wwwwwwwww0',
    'wwwwwwwwwww',
    '0wwwwwwwww0',
    '00000000000',
  ],
  fog: [
    '0000www0000',
    '00wwwwwww00',
    '0wwwwwwwww0',
    '00000000000',
    '0bbbbbbbbb0',
    '00000000000',
    '00bbbbbbb00',
  ],
  rain: [
    '0000www0000',
    '00wwwwwww00',
    '0wwwwwwwww0',
    '00wwwwwww00',
    '00b00b00b00',
    '0b00b00b000',
    '00000000000',
  ],
  snow: [
    '0000www0000',
    '00wwwwwww00',
    '0wwwwwwwww0',
    '00wwwwwww00',
    '00b00b00b00',
    '000b00b00b0',
    '00000000000',
  ],
  storm: [
    '0000www0000',
    '00wwwwwww00',
    '0wwwwwwwww0',
    '0000ss00000',
    '000sss00b00',
    '0000s00b000',
    '000s0000000',
  ],
};

function readCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (raw && typeof raw.tempC === 'number') return raw;
  } catch {
    // ignorar errores de caché
  }
  return null;
}

function writeCache(data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignorar si localStorage no está disponible
  }
}

async function fetchJson(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function detectLocation() {
  try {
    const geo = await fetchJson('https://get.geojs.io/v1/ip/geo.json');
    const lat = Number(geo.latitude);
    const lon = Number(geo.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      return { city: geo.city || geo.region || geo.country || 'Local', lat, lon };
    }
  } catch {
    // fallback al segundo proveedor
  }

  const ipw = await fetchJson('https://ipwho.is/');
  const lat = Number(ipw.latitude);
  const lon = Number(ipw.longitude);
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    return { city: ipw.city || ipw.region || ipw.country || 'Local', lat, lon };
  }
  throw new Error('No se pudo detectar la ubicación');
}

async function fetchLocalWeather() {
  const loc = await detectLocation();
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(loc.lat)}` +
    `&longitude=${encodeURIComponent(loc.lon)}` +
    `&current=temperature_2m,weather_code,is_day` +
    `&daily=temperature_2m_max,temperature_2m_min` +
    `&timezone=auto&forecast_days=1`;

  const data = await fetchJson(url);
  const cur = data.current ?? {};
  const daily = data.daily ?? {};
  const code = Number(cur.weather_code ?? 0);
  const isDay = Number(cur.is_day ?? 1);

  return {
    city: loc.city,
    tempC: Number(cur.temperature_2m),
    maxC: Array.isArray(daily.temperature_2m_max) ? Number(daily.temperature_2m_max[0]) : null,
    minC: Array.isArray(daily.temperature_2m_min) ? Number(daily.temperature_2m_min[0]) : null,
    code,
    isDay,
    kind: wmoToKind(code, isDay),
    updatedAt: Date.now(),
  };
}

export function createWeatherService({ onUpdate, disabled = false }) {
  let current = disabled ? null : readCache();
  let intervalId = 0;
  let inflight = null;

  async function refresh(force = false) {
    if (disabled) return null;
    if (!force && current && Date.now() - current.updatedAt < REFRESH_MS) {
      return current;
    }
    if (inflight) return inflight;

    inflight = fetchLocalWeather()
      .then((next) => {
        current = next;
        writeCache(next);
        onUpdate?.(current);
        return current;
      })
      .catch((err) => {
        console.warn('[WidWatch] Error al obtener el clima:', err);
        return current;
      })
      .finally(() => {
        inflight = null;
      });

    return inflight;
  }

  function start() {
    if (disabled) return;
    stop();
    if (current) onUpdate?.(current);
    refresh(!current || Date.now() - current.updatedAt >= REFRESH_MS);
    intervalId = setInterval(() => refresh(true), REFRESH_MS);
  }

  function stop() {
    clearInterval(intervalId);
    intervalId = 0;
  }

  return {
    start,
    stop,
    refresh: () => refresh(true),
    getCurrent: () => current,
  };
}
