/* Thèmes de l'app et couleurs des bougies (logique pure). */
(function (root) {
  'use strict';

  const THEMES = {
    abysse: { scheme: 'dark', bg: '#0a1d28', surface: '#102836', surface2: '#183646', line: '#264a5c', ink: '#eaf3f4', muted: '#8fb0bb', grid: '#0f2632' },
    noir:   { scheme: 'dark', bg: '#000000', surface: '#0d1113', surface2: '#171d20', line: '#293236', ink: '#f1f4f4', muted: '#8f9b9f', grid: '#0d1113' },
    clair:  { scheme: 'light', bg: '#eef4f5', surface: '#ffffff', surface2: '#e0eaed', line: '#c9d8dc', ink: '#0a2531', muted: '#4c6872', grid: '#e2ebed' },
  };
  // la couleur « balise » : zone de rebond et bouton principal
  const ACCENTS = ['#ffc23d', '#5ce1c6', '#ff8f6b', '#b79cff', '#eaf3f4'];
  const CANDLES = {
    classic:     { up: '#35d39a', down: '#ff6b61' },
    tradingview: { up: '#26a69a', down: '#ef5350' },
    blueOrange:  { up: '#3b9bf6', down: '#f59e0b' },
    mono:        { up: '#c9ced8', down: '#66757c' },
  };
  const DEFAULT = { theme: 'abysse', accent: '#ffc23d', candles: 'classic', up: null, down: null };
  const LEGACY = { graphite: 'abysse', slate: 'abysse', light: 'clair' }; // thèmes d'avant la v23
  const MINE = '#2f9bff'; // vos trades : bleu électrique
  const EXTRA = { dark: { warn: '#ff9f45', mine: MINE, mineAlt: '#c07bff' }, light: { warn: '#b45309', mine: '#0062e0', mineAlt: '#8a2be2' } };

  const isHex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
  const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  /** Écart entre deux couleurs (0 = identiques, ~441 = noir / blanc). */
  const distance = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  /** Mélange de deux couleurs (t = 0 → a, 1 → b). */
  const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  // texte sombre sur un accent clair, blanc sinon (luminance relative WCAG)
  function lum(hex) {
    const n = parseInt(hex.slice(1), 16);
    const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  }
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  function onColor(hex) { return lum(hex) > 0.3 ? '#0a1d28' : '#ffffff'; }
  // une couleur presque invisible sur le fond (ex. accent blanc sur thème Clair) est remplacée
  const visible = (hex, bg, fallback, min) => (contrast(hex, bg) < (min || 1.6) ? fallback : hex);

  /** Assombrit (ou éclaircit) une couleur jusqu'à ce qu'elle soit lisible comme texte sur le fond. */
  function readable(hex, bg, min) {
    const to = lum(bg) > 0.3 ? '#000000' : '#ffffff';
    let c = hex;
    for (let i = 0; i < 20 && contrast(c, bg) < (min || 4.5); i++) c = mix(hex, to, (i + 1) / 20);
    return c;
  }

  function resolve(settings) {
    const s = Object.assign({}, DEFAULT, settings || {});
    const th = THEMES[s.theme] || THEMES[LEGACY[s.theme]] || THEMES[DEFAULT.theme];
    const preset = CANDLES[s.candles] || CANDLES[DEFAULT.candles];
    const accent = visible((isHex(s.accent) ? s.accent : DEFAULT.accent).toLowerCase(), th.bg, th.scheme === 'light' ? DEFAULT.accent : th.ink, 1.3);
    const up = visible((isHex(s.up) ? s.up : preset.up).toLowerCase(), th.bg, th.ink);
    const down = visible((isHex(s.down) ? s.down : preset.down).toLowerCase(), th.bg, th.muted);
    const x = EXTRA[th.scheme];
    // vos trades en bleu électrique, sauf si les bougies de hausse sont déjà bleues
    const mine = distance(x.mine, up) > 90 ? x.mine : x.mineAlt;
    const text = c => readable(readable(c, th.surface), th.bg); // lisible sur une carte et sur la page
    const accentText = text(accent), upText = text(up), downText = text(down);
    return {
      scheme: th.scheme,
      vars: {
        '--bg': th.bg, '--surface': th.surface, '--surface2': th.surface2, '--line': th.line, '--ink': th.ink, '--muted': th.muted,
        '--accent': accent, '--on-accent': onColor(accent), '--accent-text': accentText, '--accent-soft': rgba(accent, 0.16),
        '--up': upText, '--down': downText, '--up-soft': rgba(up, 0.16), '--down-soft': rgba(down, 0.16),
        '--warn': x.warn, '--mine': mine, '--mine-soft': rgba(mine, 0.16),
      },
      chart: { bg: th.bg, surface: th.surface, text: th.muted, grid: th.grid, line: th.line, ink: th.ink, up, down, accent, accentText, warn: x.warn, mine },
    };
  }

  const api = { THEMES, ACCENTS, CANDLES, DEFAULT, LEGACY, MINE, isHex, rgba, contrast, distance, mix, resolve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Theme = api;
})(typeof window !== 'undefined' ? window : globalThis);
