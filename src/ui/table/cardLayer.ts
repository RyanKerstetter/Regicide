import { cardLabel, type CardId } from '../../game/cards';
import type { CardPack } from '../../packs/cardPacks';
import { h } from '../dom';

export interface Placement {
  x: number;
  y: number;
  rot: number;
  scale: number;
  z: number;
  faceUp: boolean;
  opacity?: number;
  /** transition delay in ms (used to stagger deals) */
  delay?: number;
  classes?: string[];
}

interface CardEl {
  id: CardId;
  el: HTMLDivElement;
  wob: HTMLDivElement;
  flip: HTMLDivElement;
  front: HTMLImageElement;
  back: HTMLImageElement;
  leaving: boolean;
  timer?: ReturnType<typeof setTimeout>;
  last?: Placement;
}

const EASE = 'cubic-bezier(.2,.78,.24,1)';

/** Owns the absolutely-positioned card elements and animates them between placements. */
export class CardLayer {
  readonly root: HTMLDivElement;
  private els = new Map<CardId, CardEl>();
  private pack: CardPack;
  private cw = 100;
  private ch = 140;

  constructor(pack: CardPack) {
    this.root = h('div', { class: 'card-layer' });
    this.pack = pack;
    this.setPack(pack);
  }

  setSize(cw: number, ch: number) {
    this.cw = cw;
    this.ch = ch;
    this.root.style.setProperty('--cw', `${cw}px`);
    this.root.style.setProperty('--ch', `${ch}px`);
  }

  setPack(pack: CardPack) {
    this.pack = pack;
    this.root.classList.toggle('pixel', !!pack.pixelated);
    this.root.style.setProperty('--cr', `${pack.radius * 100}% / ${(pack.radius / pack.aspect) * 100}%`);
    this.root.style.setProperty('--face-bg', pack.faceBg ?? '#fff');
    for (const ce of this.els.values()) {
      ce.front.src = pack.face(ce.id);
      ce.back.src = pack.back();
    }
  }

  has(id: CardId): boolean {
    const ce = this.els.get(id);
    return !!ce && !ce.leaving;
  }

  element(id: CardId): HTMLDivElement | null {
    return this.els.get(id)?.el ?? null;
  }

  ids(): CardId[] {
    return [...this.els.values()].filter((c) => !c.leaving).map((c) => c.id);
  }

  /** Current placement of a card (if rendered). */
  placement(id: CardId): Placement | undefined {
    return this.els.get(id)?.last;
  }

  /** Make a quick wobble / pulse animation on a card. */
  pulse(id: CardId, cls: 'hit' | 'glow' | 'defeat' | 'nudge') {
    const ce = this.els.get(id);
    if (!ce) return;
    ce.wob.classList.remove(cls);
    void ce.wob.offsetWidth;
    ce.wob.classList.add(cls);
    setTimeout(() => ce.wob.classList.remove(cls), 900);
  }

  sync(
    targets: Map<CardId, Placement>,
    origins: Map<CardId, Placement>,
    exits: Map<CardId, Placement>,
    duration: number,
  ) {
    const spawned: [CardEl, Placement][] = [];
    for (const [id, target] of targets) {
      let ce = this.els.get(id);
      if (ce && ce.leaving) {
        clearTimeout(ce.timer);
        ce.leaving = false;
      }
      if (!ce) {
        ce = this.create(id);
        const origin = origins.get(id) ?? { ...target, scale: target.scale * 0.85, opacity: 0, delay: 0 };
        this.apply(ce, { ...origin, delay: 0 }, 0);
        spawned.push([ce, target]);
        continue;
      }
      this.apply(ce, target, duration);
    }
    if (spawned.length) {
      // Flush styles so spawned cards start from their origin before transitioning.
      void this.root.offsetWidth;
      for (const [ce, target] of spawned) this.apply(ce, target, duration);
    }
    for (const ce of this.els.values()) {
      if (targets.has(ce.id) || ce.leaving) continue;
      const exit = exits.get(ce.id) ?? { ...(ce.last ?? defaultPlacement()), opacity: 0 };
      this.apply(ce, exit, duration);
      ce.leaving = true;
      const wait = duration + (exit.delay ?? 0) + 80;
      ce.timer = setTimeout(() => {
        ce!.el.remove();
        this.els.delete(ce!.id);
      }, wait);
    }
  }

  /** Update only the transform of the given cards (used for hover). */
  nudge(targets: Map<CardId, Placement>, duration: number) {
    for (const [id, t] of targets) {
      const ce = this.els.get(id);
      if (ce && !ce.leaving) this.apply(ce, t, duration);
    }
  }

  clear() {
    for (const ce of this.els.values()) {
      clearTimeout(ce.timer);
      ce.el.remove();
    }
    this.els.clear();
  }

  private create(id: CardId): CardEl {
    const front = h('img', { class: 'face-img', alt: cardLabel(id), draggable: false });
    front.decoding = 'async';
    front.src = this.pack.face(id);
    const back = h('img', { class: 'face-img', alt: '', draggable: false });
    back.decoding = 'async';
    back.src = this.pack.back();
    const flip = h('div', { class: 'flip' }, h('div', { class: 'face front' }, front), h('div', { class: 'face back' }, back));
    const wob = h('div', { class: 'wob' }, flip);
    const el = h('div', { class: 'card', dataset: { id } }, wob);
    this.root.appendChild(el);
    const ce: CardEl = { id, el, wob, flip, front, back, leaving: false };
    this.els.set(id, ce);
    return ce;
  }

  private apply(ce: CardEl, p: Placement, duration: number) {
    const s = ce.el.style;
    const delay = p.delay ?? 0;
    if (duration <= 0) {
      s.transition = 'none';
      ce.flip.style.transition = 'none';
    } else {
      s.transition = `transform ${duration}ms ${EASE} ${delay}ms, opacity ${Math.round(duration * 0.7)}ms ease ${delay}ms`;
      ce.flip.style.transition = `transform ${Math.max(260, Math.round(duration * 0.95))}ms cubic-bezier(.35,.6,.3,1) ${delay}ms`;
    }
    const x = p.x - this.cw / 2;
    const y = p.y - this.ch / 2;
    s.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${p.rot.toFixed(2)}deg) scale(${p.scale.toFixed(3)})`;
    s.zIndex = String(p.z);
    s.opacity = String(p.opacity ?? 1);
    let cls = 'card';
    if (p.faceUp) cls += ' up';
    if (p.classes) for (const c of p.classes) if (c) cls += ' ' + c;
    if (ce.el.className !== cls) ce.el.className = cls;
    ce.last = p;
  }
}

function defaultPlacement(): Placement {
  return { x: 0, y: 0, rot: 0, scale: 1, z: 1, faceUp: false };
}
