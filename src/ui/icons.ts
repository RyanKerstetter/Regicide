import type { Suit } from '../game/cards';
import { h } from './dom';

const P = (d: string) => `<path d="${d}"/>`;

const ICONS: Record<string, string> = {
  gear: P('M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z') + P('M19.4 13.5a7.7 7.7 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.7 7.7 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4Z'),
  help: P('M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z') + P('M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5') + P('M12 17.5h.01'),
  door: P('M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h8') + P('M10 12h11') + P('M17 8l4 4-4 4'),
  log: P('M4 6h16M4 12h16M4 18h10'),
  copy: P('M9 9h11v11H9z') + P('M5 15H4V4h11v1'),
  link: P('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1') + P('M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'),
  crown: P('M3 18h18l-1.5-10-4.5 4-3-7-3 7-4.5-4Z'),
  sound: P('M4 9v6h4l5 4V5L8 9Z') + P('M16.5 8.5a5 5 0 0 1 0 7') + P('M19 6a8.5 8.5 0 0 1 0 12'),
  mute: P('M4 9v6h4l5 4V5L8 9Z') + P('M17 9l5 6M22 9l-5 6'),
  sword: P('M14.5 3.5 21 3l-.5 6.5L9 21l-2-2-2 1 1-2-2-2L14.5 3.5Z') + P('M7 13l4 4'),
  shield: P('M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z'),
  users: P('M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z') + P('M2 21c0-4 3-6 7-6s7 2 7 6') + P('M16 3.5a4 4 0 0 1 0 7.5') + P('M18 15c2.4.6 4 2.6 4 6'),
  play: P('M7 4l13 8-13 8Z'),
  x: P('M6 6l12 12M18 6 6 18'),
  check: P('M5 12l5 5L20 7'),
  skull: P('M12 2a8 8 0 0 0-8 8c0 3 1.5 5 3 6v3h10v-3c1.5-1 3-3 3-6a8 8 0 0 0-8-8Z') + P('M9 11h.01M15 11h.01M10 19v-2M14 19v-2'),
  star: P('M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17l-5.9 3.5 1.4-6.6-5-4.5 6.6-.7Z'),
  refresh: P('M20 11a8 8 0 0 0-14.7-4.3L3 9') + P('M3 4v5h5') + P('M4 13a8 8 0 0 0 14.7 4.3L21 15') + P('M21 20v-5h-5'),
  wifi: P('M2 8.5a15 15 0 0 1 20 0') + P('M5 12a10 10 0 0 1 14 0') + P('M8.5 15.5a5 5 0 0 1 7 0') + P('M12 19h.01'),
  joker: P('M4 18c0-6-2-9-2-9 4 0 6 3 7 6 0-6 2-10 3-12 1 2 3 6 3 12 1-3 3-6 7-6 0 0-2 3-2 9Z') + P('M4 18h16v3H4z'),
};

export function icon(name: keyof typeof ICONS | string, cls = ''): HTMLSpanElement {
  const span = h('span', { class: `icon ${cls}`.trim(), 'aria-hidden': 'true' });
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] ?? ''}</svg>`;
  return span;
}

const SUIT_PATHS: Record<Suit, string> = {
  H: 'M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11Z',
  D: 'M12 2c2.4 3.8 5.2 7 8 10-2.8 3-5.6 6.2-8 10-2.4-3.8-5.2-7-8-10 2.8-3 5.6-6.2 8-10Z',
  S: 'M12 2s9 6.5 9 12a4.3 4.3 0 0 1-7.4 3c.2 1.8 1 3 2.4 4H8c1.4-1 2.2-2.2 2.4-4A4.3 4.3 0 0 1 3 14c0-5.5 9-12 9-12Z',
  C: 'M12 2.5a4.3 4.3 0 0 0-3.4 7 4.3 4.3 0 1 0 2.6 6.9c-.2 2-1 3.6-2.6 5.1h6.8c-1.6-1.5-2.4-3.1-2.6-5.1a4.3 4.3 0 1 0 2.6-6.9 4.3 4.3 0 0 0-3.4-7Z',
};

export function suitIcon(suit: Suit, cls = ''): HTMLSpanElement {
  const span = h('span', { class: `suit-icon suit-${suit} ${cls}`.trim(), 'aria-label': suit });
  span.innerHTML = `<svg viewBox="0 0 24 24"><path fill="currentColor" d="${SUIT_PATHS[suit]}"/></svg>`;
  return span;
}
