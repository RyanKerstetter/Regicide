import { h } from '../dom';
import type { Pt } from './geometry';

/** Transient visual effects: floating numbers, flying card backs, flashes and confetti. */
export class Fx {
  readonly root: HTMLDivElement;

  constructor() {
    this.root = h('div', { class: 'fx-layer' });
  }

  popText(at: Pt, text: string, cls = '', delay = 0) {
    const el = h('div', { class: `pop-text ${cls}` }, text);
    el.style.left = `${at.x}px`;
    el.style.top = `${at.y}px`;
    el.style.animationDelay = `${delay}ms`;
    this.root.appendChild(el);
    setTimeout(() => el.remove(), 1700 + delay);
  }

  /** Fly a card back from one point to another (for hidden cards moving between piles/hands). */
  ghost(from: Pt, to: Pt, backUrl: string, size: { w: number; h: number }, opts: { delay?: number; dur?: number; fromScale?: number; toScale?: number; radius?: string } = {}) {
    const dur = opts.dur ?? 520;
    const delay = opts.delay ?? 0;
    const img = h('img', { class: 'ghost-img', alt: '', draggable: false });
    img.src = backUrl;
    const el = h('div', { class: 'ghost-card' }, img);
    el.style.width = `${size.w}px`;
    el.style.height = `${size.h}px`;
    if (opts.radius) el.style.borderRadius = opts.radius;
    const t = (p: Pt, s: number, r: number) =>
      `translate3d(${p.x - size.w / 2}px, ${p.y - size.h / 2}px, 0) rotate(${r}deg) scale(${s})`;
    el.style.transform = t(from, opts.fromScale ?? 1, 0);
    el.style.opacity = '0';
    this.root.appendChild(el);
    void el.offsetWidth;
    el.style.transition = `transform ${dur}ms cubic-bezier(.2,.75,.25,1) ${delay}ms, opacity 160ms ease ${delay}ms`;
    el.style.transform = t(to, opts.toScale ?? 0.5, (Math.random() - 0.5) * 30);
    el.style.opacity = '1';
    setTimeout(() => {
      el.style.transition = 'opacity 180ms ease';
      el.style.opacity = '0';
    }, delay + dur - 60);
    setTimeout(() => el.remove(), delay + dur + 260);
  }

  ring(at: Pt, color: string, size = 260) {
    const el = h('div', { class: 'fx-ring' });
    el.style.left = `${at.x}px`;
    el.style.top = `${at.y}px`;
    el.style.setProperty('--ring', color);
    el.style.setProperty('--size', `${size}px`);
    this.root.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  sparkle(at: Pt, color: string, count = 14) {
    for (let i = 0; i < count; i++) {
      const el = h('div', { class: 'fx-spark' });
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const d = 60 + Math.random() * 90;
      el.style.left = `${at.x}px`;
      el.style.top = `${at.y}px`;
      el.style.background = color;
      el.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      el.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      this.root.appendChild(el);
      setTimeout(() => el.remove(), 900);
    }
  }

  flash(kind: 'hurt' | 'joker' | 'gold') {
    const el = h('div', { class: `screen-flash flash-${kind}` });
    this.root.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  confetti(colors = ['#f2c14e', '#fff3c4', '#e0607e', '#3fc1c9', '#a98bf5']) {
    const W = this.root.clientWidth || window.innerWidth;
    for (let i = 0; i < 120; i++) {
      const el = h('div', { class: 'confetti' });
      el.style.left = `${Math.random() * W}px`;
      el.style.background = colors[i % colors.length];
      el.style.animationDelay = `${Math.random() * 900}ms`;
      el.style.animationDuration = `${2400 + Math.random() * 1800}ms`;
      el.style.setProperty('--drift', `${(Math.random() - 0.5) * 240}px`);
      el.style.setProperty('--spin', `${(Math.random() - 0.5) * 1440}deg`);
      el.style.width = `${6 + Math.random() * 6}px`;
      el.style.height = `${10 + Math.random() * 8}px`;
      this.root.appendChild(el);
      setTimeout(() => el.remove(), 5400);
    }
  }

  clear() {
    this.root.innerHTML = '';
  }
}
