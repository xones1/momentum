/**
 * Theme & Farben: setzt CSS-Variablen aus den Einstellungen und wählt
 * Textfarben auf Farbflächen nach WCAG-Kontrast (AA).
 */
import type { Category, Settings } from './types';

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const LIGHT_TEXT = '#FFFFFF';
const DARK_TEXT = '#0B0B0D';

/** Weiß, wenn es AA (4.5:1) erfüllt, sonst die Variante mit mehr Kontrast. */
export function onColor(bg: string): string {
  if (contrast(bg, LIGHT_TEXT) >= 4.5) return LIGHT_TEXT;
  return contrast(bg, DARK_TEXT) >= contrast(bg, LIGHT_TEXT) ? DARK_TEXT : LIGHT_TEXT;
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolvedTheme(mode: Settings['theme']): 'dark' | 'light' {
  if (mode === 'auto') {
    return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return mode;
}

export function applyTheme(s: Settings) {
  const root = document.documentElement;
  const theme = resolvedTheme(s.theme);
  root.dataset.theme = theme;
  root.lang = s.lang;
  root.style.setProperty('--accent', s.accent);
  root.style.setProperty('--on-accent', onColor(s.accent));
  for (const [cat, color] of Object.entries(s.categoryColors) as [Category, string][]) {
    root.style.setProperty(`--cat-${cat}`, color);
    root.style.setProperty(`--on-cat-${cat}`, onColor(color));
  }
  const bg = theme === 'dark' ? '#0B0B0D' : '#F2F2F7';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  document
    .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
    ?.setAttribute('content', theme === 'dark' ? 'black-translucent' : 'default');
}
