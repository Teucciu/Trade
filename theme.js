/* Thèmes de l'app et couleurs des bougies (logique pure). */
(function (root) {
  'use strict';

  const THEMES = {
    graphite: { scheme: 'dark', bg: '#0b0d11', surface: '#13161c', surface2: '#1b1f27', line: '#242a35', ink: '#e9ecf1', muted: '#8b93a3', grid: '#161a21' },
    noir:     { scheme: 'dark', bg: '#000000', surface: '#0c0c0e', surface2: '#16161a', line: '#222228', ink: '#f2f2f4', muted: '#8a8a94', grid: '#101013' },
    slate:    { scheme: 'dark', bg: '#0d1320', surface: '#131b2a', surface2: '#1a2436', line: '#263248', ink: '#e6ebf3', muted: '#8996ab', grid: '#141c2a' },
    light:    { scheme: 'light', bg: '#f5f6f8', surface: '#ffffff', surface2: '#eef0f4', line: '#e1e4ea', ink: '#12151a', muted: '#5f6877', grid: '#eceef2' },
  };
  const ACCENTS = ['#4f7cff', '#8b6cff', '#14b8a6', '#f59e0b', '#f43f5e', '#e9ecf1'];
  const CANDLES = {
    classic:     { up: '#16c784', down: '#ea3943' },
    tradingview: { up: '#26a69a', down: '#ef5350' },
    blueOrange:  { up: '#3b82f6', down: '#f59e0b' },
    mono:        { up: '#c9ced8', down: '#5b6170' },
  };
  const DEFAULT = { theme: 'graphite', accent: '#4f7cff', candles: 'classic', up: null, down: null };
  // couleurs d'usage (thème sombre / thème clair) : niveaux long terme, alerte, vos trades (bleu électrique), EMA
  const MINE = '#1f8fff';
  const EXTRA = {
    dark: { lt: '#e0981a', warn: '#f08c2e', mine: MINE, mineAlt: '#b45cff', mid: '#e8c547', ema: ['#0ea5e9', '#8b5cf6', '#ec4899'] },
    light: { lt: '#a8650a', warn: '#c4580a', mine: '#0062e0', mineAlt: '#8a2be2', mid: '#b8920f', ema: ['#0284c7', '#7c3aed', '#db2777'] },
  };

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
  function onColor(hex) { return lum(hex) > 0.3 ? '#0b0d11' : '#ffffff'; }
  // une couleur presque invisible sur le fond (ex. accent blanc sur thème Clair) est remplacée
  const visible = (hex, bg, fallback) => (contrast(hex, bg) < 1.6 ? fallback : hex);

  function resolve(settings) {
    const s = Object.assign({}, DEFAULT, settings || {});
    const th = THEMES[s.theme] || THEMES[DEFAULT.theme];
    const preset = CANDLES[s.candles] || CANDLES[DEFAULT.candles];
    const accent = visible((isHex(s.accent) ? s.accent : DEFAULT.accent).toLowerCase(), th.bg, th.ink);
    const up = visible((isHex(s.up) ? s.up : preset.up).toLowerCase(), th.bg, th.ink);
    const down = visible((isHex(s.down) ? s.down : preset.down).toLowerCase(), th.bg, th.muted);
    const x = EXTRA[th.scheme];
    // vos trades en bleu électrique, sauf si les bougies de hausse (= conseils de l'app) sont déjà bleues
    const mine = distance(x.mine, up) > 120 ? x.mine : x.mineAlt;
    const score = [[0, down], [25, x.warn], [50, x.mid], [75, mix(x.mid, up, 0.5)], [100, up]];
    const ema = { 10: x.ema[0], 20: x.ema[1], 50: x.ema[2], 200: th.ink };
    return {
      scheme: th.scheme,
      vars: {
        '--bg': th.bg, '--surface': th.surface, '--surface2': th.surface2, '--line': th.line,
        '--ink': th.ink, '--muted': th.muted, '--accent': accent, '--up': up, '--down': down,
        '--on-accent': onColor(accent), '--accent-soft': rgba(accent, 0.16), '--up-soft': rgba(up, 0.16), '--down-soft': rgba(down, 0.16),
        '--lt': x.lt, '--lt-soft': rgba(x.lt, 0.16), '--warn': x.warn, '--mine': mine, '--mine-soft': rgba(mine, 0.16), '--app': up,
        '--ema10': ema[10], '--ema20': ema[20], '--ema50': ema[50],
        '--score-grad': `linear-gradient(90deg, ${score.map(([p, c]) => `${c} ${p}%`).join(', ')})`,
      },
      chart: { bg: th.bg, text: th.muted, grid: th.grid, line: th.line, ink: th.ink, up, down, accent, lt: x.lt, warn: x.warn, mine, app: up, ema, score },
    };
  }

  const api = { THEMES, ACCENTS, CANDLES, DEFAULT, MINE, isHex, rgba, contrast, distance, mix, resolve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Theme = api;
})(typeof window !== 'undefined' ? window : globalThis);
