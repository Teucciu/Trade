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

  const isHex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function resolve(settings) {
    const s = Object.assign({}, DEFAULT, settings || {});
    const th = THEMES[s.theme] || THEMES[DEFAULT.theme];
    const preset = CANDLES[s.candles] || CANDLES[DEFAULT.candles];
    const accent = (isHex(s.accent) ? s.accent : DEFAULT.accent).toLowerCase();
    const up = (isHex(s.up) ? s.up : preset.up).toLowerCase();
    const down = (isHex(s.down) ? s.down : preset.down).toLowerCase();
    return {
      scheme: th.scheme,
      vars: {
        '--bg': th.bg, '--surface': th.surface, '--surface2': th.surface2, '--line': th.line,
        '--ink': th.ink, '--muted': th.muted, '--accent': accent, '--up': up, '--down': down,
        '--accent-soft': rgba(accent, 0.16), '--up-soft': rgba(up, 0.16), '--down-soft': rgba(down, 0.16),
      },
      chart: { bg: th.bg, text: th.muted, grid: th.grid, line: th.line, ink: th.ink, up, down, accent },
    };
  }

  const api = { THEMES, ACCENTS, CANDLES, DEFAULT, isHex, rgba, resolve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Theme = api;
})(typeof window !== 'undefined' ? window : globalThis);
