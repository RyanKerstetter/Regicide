import {
  card,
  cardName,
  cardsValue,
  enemyStats,
  isRedSuit,
  sortHand,
  SUIT_NAME,
  type CardId,
  type Suit,
} from '../../game/cards';
import { previewPlay, validatePlay } from '../../game/engine';
import type { GameEvent, GameView, ViewFrame } from '../../game/types';
import type { RoomInfo } from '../../net/protocol';
import type { ConnState, Session } from '../../net/session';
import { getCardPack, preloadPack, type CardPack } from '../../packs/cardPacks';
import { settings } from '../../settings';
import { clear, h, playerColor, sleep } from '../dom';
import { icon, suitIcon } from '../icons';
import { isModalOpen } from '../modal';
import { sfx } from '../sfx';
import { CardLayer, type Placement } from './cardLayer';
import { describeEvent, type Tone } from './describe';
import { Fx } from './fx';
import { computeGeometry, handSlots, type Geometry, type Pt } from './geometry';

export interface TableHost {
  leave(): void;
  openOptions(): void;
  openRules(): void;
}

interface SeatEls {
  root: HTMLElement;
  avatar: HTMLElement;
  name: HTMLElement;
  status: HTMLElement;
  fan: HTMLElement;
  count: HTMLElement;
  shown: number;
}

interface PileEls {
  root: HTMLElement;
  stack: HTMLElement;
  img: HTMLImageElement;
  label: HTMLElement;
}

const HOVER_CAPABLE = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover)').matches;
const ROYAL_ORDER = ['J', 'J', 'J', 'J', 'Q', 'Q', 'Q', 'Q', 'K', 'K', 'K', 'K'];

export class TableScreen {
  readonly el: HTMLDivElement;
  private hud: HTMLDivElement;
  private layer: CardLayer;
  private fx = new Fx();
  private pack: CardPack;
  private geom!: Geometry;
  private view: GameView | null = null;
  private room: RoomInfo | null;
  private queue: ViewFrame[] = [];
  private pumping = false;
  private awaiting = false;
  private awaitTimer: ReturnType<typeof setTimeout> | undefined;
  private selected = new Set<CardId>();
  private hoverId: CardId | null = null;
  private passed = new Set<string>();
  private disposers: (() => void)[] = [];
  private resizeTimer: ReturnType<typeof setTimeout> | undefined;
  private bannerTimer: ReturnType<typeof setTimeout> | undefined;
  private playerKey = '';
  private resultDismissed = false;

  private piles: Record<'castle' | 'tavern' | 'discard', PileEls>;
  private plate: HTMLElement;
  private progress: HTMLElement;
  private seatLayer: HTMLElement;
  private seatEls = new Map<string, SeatEls>();
  private mySeat: HTMLElement;
  private banner: { root: HTMLElement; main: HTMLElement; hint: HTMLElement };
  private action: HTMLElement;
  private toolbar: HTMLElement;
  private overlay: HTMLElement;
  private logDrawer: HTMLElement;
  private logList: HTMLOListElement;
  private connPill: HTMLElement;

  constructor(
    private session: Session,
    private host: TableHost,
  ) {
    this.pack = getCardPack(settings.get().cardPack);
    preloadPack(this.pack);
    this.room = session.room;
    this.layer = new CardLayer(this.pack);
    this.hud = h('div', { class: 'hud' });
    this.seatLayer = h('div', { class: 'seat-layer' });

    const mkPile = (cls: string): PileEls => {
      const img = h('img', { alt: '', draggable: false });
      const stack = h('div', { class: 'stack' }, img);
      const label = h('div', { class: 'pile-label' });
      const root = h('div', { class: `pile pile-${cls}` }, h('div', { class: 'pile-slot' }), stack, label);
      this.hud.appendChild(root);
      return { root, stack, img, label };
    };
    this.piles = { castle: mkPile('castle'), tavern: mkPile('tavern'), discard: mkPile('discard') };
    this.plate = h('div', { class: 'enemy-plate panel' });
    this.banner = { root: h('div', { class: 'banner' }), main: h('div', { class: 'banner-main' }), hint: h('div', { class: 'banner-hint' }) };
    this.banner.root.append(this.banner.main, this.banner.hint);
    this.hud.append(this.plate, this.seatLayer, this.banner.root);

    this.progress = h('div', { class: 'progress panel' });
    this.mySeat = h('div', { class: 'my-seat panel' });
    this.action = h('div', { class: 'action-panel panel' });
    this.connPill = h('div', { class: 'conn-pill hidden' }, icon('wifi'), h('span', null, 'Reconnecting…'));
    this.toolbar = this.buildToolbar();
    this.overlay = h('div', { class: 'overlay-host' });
    this.logList = h('ol', { class: 'log-list' });
    this.logDrawer = h(
      'aside',
      { class: 'log-drawer panel' },
      h('header', null, h('h3', null, 'Battle log'), h('button', { class: 'icon-btn', 'aria-label': 'Close log', onClick: () => this.toggleLog(false) }, icon('x'))),
      this.logList,
    );

    this.el = h(
      'div',
      { class: 'screen table-screen' },
      this.hud,
      this.layer.root,
      this.fx.root,
      this.progress,
      this.toolbar,
      this.connPill,
      this.mySeat,
      this.action,
      this.logDrawer,
      this.overlay,
    );

    this.bindInput();
    this.disposers.push(
      settings.subscribe((s, changed) => {
        if (changed.includes('cardPack')) {
          this.pack = getCardPack(s.cardPack);
          preloadPack(this.pack);
          this.layer.setPack(this.pack);
          this.relayout();
          this.renderAll(0);
        }
        if (changed.includes('sortHand')) this.renderAll(this.dur(400));
        if (changed.includes('muted')) this.renderToolbar();
      }),
      session.on('conn', (c) => this.setConn(c)),
      session.on('notice', () => this.clearAwaiting()),
    );
    this.setConn(session.connState);
  }

  mount(parent: HTMLElement) {
    parent.appendChild(this.el);
    this.relayout();
    const onResize = () => {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => {
        this.relayout();
        this.renderAll(this.dur(200));
      }, 90);
    };
    window.addEventListener('resize', onResize);
    this.disposers.push(() => window.removeEventListener('resize', onResize));
    if (this.session.lastFrame && !this.view) this.pushFrames([this.session.lastFrame], true);
  }

  destroy() {
    for (const d of this.disposers) d();
    this.disposers = [];
    clearTimeout(this.bannerTimer);
    clearTimeout(this.resizeTimer);
    clearTimeout(this.awaitTimer);
    this.queue = [];
    this.layer.clear();
    this.fx.clear();
    this.el.remove();
  }

  setRoom(room: RoomInfo) {
    this.room = room;
    if (!this.view) return;
    this.renderSeats();
    this.renderMySeat();
    this.renderToolbar();
    this.renderBannerHint();
    this.renderOverlay();
  }

  pushFrames(frames: ViewFrame[], reset: boolean) {
    if (!frames.length) return;
    this.clearAwaiting();
    if (reset) {
      this.queue = [];
      this.applyFrame(frames[frames.length - 1], true);
      return;
    }
    // A brand new game (e.g. "play again") starts from a clean table.
    if (frames[0].events.some((e) => e.k === 'start')) this.resetTable();
    this.queue.push(...frames);
    if (!this.pumping) void this.pump();
  }

  // ---------------------------------------------------------------------------
  // Frame playback
  // ---------------------------------------------------------------------------

  private async pump() {
    this.pumping = true;
    this.renderAction();
    while (this.queue.length) {
      const f = this.queue.shift()!;
      this.applyFrame(f, false);
      const backlog = this.queue.length;
      const speed = settings.timeScale() * (backlog > 8 ? 0.2 : backlog > 4 ? 0.55 : 1);
      if (this.queue.length) await sleep(f.delay * speed);
    }
    this.pumping = false;
    this.renderAll(this.dur(420));
  }

  private resetTable() {
    this.layer.clear();
    this.fx.clear();
    this.view = null;
    this.selected.clear();
    this.passed.clear();
    this.resultDismissed = false;
    clear(this.logList);
    clear(this.overlay);
  }

  private applyFrame(f: ViewFrame, instant: boolean) {
    const prev = this.view;
    this.view = f.view;
    const key = f.view.players.map((p) => p.id).join(',');
    if (key !== this.playerKey) {
      this.playerKey = key;
      this.relayout();
    }
    for (const e of f.events) {
      if (e.k === 'yield') this.passed.add(e.p);
      if (e.k === 'play' || e.k === 'jester') this.passed.delete(e.p);
    }
    this.pruneSelection();
    const dur = instant ? 0 : this.dur(540);
    this.syncCards(f.events, dur);
    this.renderHud(instant);
    if (!instant) this.runEventFx(f.events, prev);
    for (const e of f.events) this.addLog(e);
  }

  private renderAll(dur: number) {
    if (!this.view) return;
    this.syncCards([], dur);
    this.renderHud(dur === 0);
  }

  private dur(ms: number): number {
    return Math.round(ms * settings.timeScale());
  }

  // ---------------------------------------------------------------------------
  // Geometry
  // ---------------------------------------------------------------------------

  private opponentOrder(): string[] {
    const v = this.view;
    if (!v) return [];
    const ids = v.players.map((p) => p.id);
    const i = ids.indexOf(v.you ?? '');
    if (i < 0) return ids;
    return [...ids.slice(i + 1), ...ids.slice(0, i)];
  }

  private relayout() {
    const W = this.el.clientWidth || window.innerWidth;
    const H = this.el.clientHeight || window.innerHeight;
    this.geom = computeGeometry(W, H, this.pack.aspect, this.opponentOrder());
    const g = this.geom;
    this.layer.setSize(g.cw, g.ch);
    this.el.classList.toggle('compact', g.compact);
    this.el.classList.toggle('tall', g.mode === 'tall');
    this.el.classList.toggle('short', g.mode === 'short');
    this.el.classList.toggle('narrow', g.mode === 'wide' && g.W < 1240);
    // Seat pills in the phone top row share the width evenly.
    this.el.style.setProperty('--seat-max', `${Math.floor(g.W / Math.max(1, g.seats.size)) - 10}px`);
    this.el.style.setProperty('--cw', `${g.cw}px`);
    this.el.style.setProperty('--ch', `${g.ch}px`);
    this.el.style.setProperty('--hand-top', `${g.hand.y - g.ch * 0.5}px`);
    const placePile = (p: PileEls, at: Pt) => {
      const w = g.cw * g.pileScale;
      const hgt = g.ch * g.pileScale;
      Object.assign(p.root.style, { left: `${at.x - w / 2}px`, top: `${at.y - hgt / 2}px`, width: `${w}px`, height: `${hgt}px` });
    };
    placePile(this.piles.castle, g.castle);
    placePile(this.piles.tavern, g.tavern);
    placePile(this.piles.discard, g.discard);
    Object.assign(this.plate.style, { left: `${g.plate.x - g.plate.w / 2}px`, top: `${g.plate.y}px`, width: `${g.plate.w}px` });
    Object.assign(this.banner.root.style, { left: `${g.banner.x}px`, top: `${g.banner.y}px` });
    this.buildSeats();
  }

  // ---------------------------------------------------------------------------
  // Cards
  // ---------------------------------------------------------------------------

  private handOrder(): CardId[] {
    const v = this.view!;
    return settings.get().sortHand ? sortHand(v.hand) : v.hand;
  }

  private canAct(): boolean {
    const v = this.view;
    return !!v && !this.pumping && !this.awaiting && !v.result && v.current === v.you;
  }

  private handPlacements(): Map<CardId, Placement> {
    const v = this.view!;
    const g = this.geom;
    const hand = this.handOrder();
    const sel = hand.map((id) => this.selected.has(id));
    const hoverIdx = this.hoverId ? hand.indexOf(this.hoverId) : -1;
    const slots = handSlots(g, hand.length, hoverIdx, sel);
    const playPhase = v.phase === 'play' && v.current === v.you && !v.result;
    const out = new Map<CardId, Placement>();
    hand.forEach((id, i) => {
      let dim = false;
      if (playPhase && !this.selected.has(id) && this.selected.size > 0) {
        dim = !validatePlay([...this.selected, id]).ok;
      }
      out.set(id, {
        ...slots[i],
        faceUp: true,
        classes: ['in-hand', sel[i] ? 'selected' : '', dim ? 'dim' : '', i === hoverIdx ? 'hovered' : ''],
      });
    });
    return out;
  }

  private syncCards(events: GameEvent[], dur: number) {
    const v = this.view!;
    const g = this.geom;
    const targets = this.handPlacements();
    const origins = new Map<CardId, Placement>();
    const exits = new Map<CardId, Placement>();
    const pile = (at: Pt, faceUp: boolean, z: number): Placement => ({ x: at.x, y: at.y, rot: 0, scale: g.pileScale, z, faceUp });

    // New cards in hand are drawn from the deck, staggered.
    let k = 0;
    for (const [id, t] of targets) {
      if (!this.layer.has(id)) {
        origins.set(id, pile(g.tavern, false, 300 + k));
        t.delay = Math.round(k * 75 * settings.timeScale());
        k++;
      }
    }

    if (v.enemy) {
      targets.set(v.enemy.card, { x: g.enemy.x, y: g.enemy.y, rot: 0, scale: g.enemyScale, z: 60, faceUp: true, classes: ['enemy'] });
      if (!this.layer.has(v.enemy.card)) origins.set(v.enemy.card, { ...pile(g.castle, false, 61), rot: -6 });
    }

    // Cards played against the current enemy, grouped by play.
    const groups = v.played.map((p) => ({ p, cards: p.cards }));
    const pw = g.cw * g.playedScale;
    const step = pw * 0.46;
    const gap = pw * 0.32;
    let total = groups.reduce((s, gr) => s + pw + (gr.cards.length - 1) * step, 0) + Math.max(0, groups.length - 1) * gap;
    const squeeze = total > g.played.w ? g.played.w / total : 1;
    total *= squeeze;
    let x = g.played.x - total / 2 + (pw * squeeze) / 2;
    let z = 80;
    for (const gr of groups) {
      gr.cards.forEach((id, i) => {
        const jitter = hashJitter(id);
        targets.set(id, {
          x: x + i * step * squeeze,
          y: g.played.y + jitter * 4,
          rot: jitter * 5,
          scale: g.playedScale,
          z: z++,
          faceUp: true,
          classes: ['played'],
        });
        if (!this.layer.has(id)) {
          const from = this.seatPoint(gr.p.playerId);
          origins.set(id, { x: from.x, y: from.y, rot: -10, scale: 0.4, z: 300, faceUp: false });
        }
      });
      x += (pw + (gr.cards.length - 1) * step + gap) * squeeze;
    }

    // Discard pile: render the top few cards.
    const top = v.discard.slice(-8);
    const discardEvent = new Map<CardId, string>();
    for (const e of events) if (e.k === 'discard') for (const c of e.cards) discardEvent.set(c, e.p);
    top.forEach((id, i) => {
      const j = hashJitter(id);
      targets.set(id, {
        x: g.discard.x + j * 3,
        y: g.discard.y + hashJitter(id + 'y') * 3,
        rot: j * 9,
        scale: g.pileScale,
        z: 20 + i,
        faceUp: true,
        classes: ['pile-card'],
      });
      if (!this.layer.has(id)) {
        const who = discardEvent.get(id);
        if (who) {
          const from = this.seatPoint(who);
          origins.set(id, { x: from.x, y: from.y, rot: 12, scale: 0.4, z: 300, faceUp: false });
        }
      }
    });

    // Cards leaving the visible table go to the discard pile (buried) or into the deck (face down).
    for (const id of this.layer.ids()) {
      if (targets.has(id)) continue;
      if (v.discard.includes(id)) exits.set(id, { ...pile(g.discard, true, 19), rot: hashJitter(id) * 9 });
      else exits.set(id, { ...pile(g.tavern, false, 30), opacity: 0.9 });
    }

    this.layer.sync(targets, origins, exits, dur);
  }

  private seatPoint(playerId: string): Pt {
    const v = this.view;
    const g = this.geom;
    if (v && playerId === v.you) return { x: g.hand.cx, y: g.hand.y };
    const s = g.seats.get(playerId);
    if (!s) return { x: g.W / 2, y: -80 };
    // Column seats are anchored by their left edge; aim at the pill's middle.
    return s.side === 'column' ? { x: s.x + 56, y: s.y } : { x: s.x, y: s.y };
  }

  private pruneSelection() {
    const v = this.view;
    if (!v) return;
    for (const id of [...this.selected]) if (!v.hand.includes(id)) this.selected.delete(id);
    if (this.hoverId && !v.hand.includes(this.hoverId)) this.hoverId = null;
  }

  private setHover(id: CardId | null) {
    if (this.hoverId === id) return;
    this.hoverId = id;
    if (this.view) this.layer.nudge(this.handPlacements(), this.dur(170));
  }

  private toggleSelect(id: CardId) {
    const v = this.view;
    if (!v || v.result || !v.hand.includes(id)) return;
    if (this.selected.has(id)) {
      this.selected.delete(id);
    } else {
      const myPlay = v.phase === 'play' && v.current === v.you;
      if (myPlay && !validatePlay([...this.selected, id]).ok) this.selected.clear();
      this.selected.add(id);
    }
    sfx.play('card');
    this.layer.nudge(this.handPlacements(), this.dur(200));
    this.renderAction();
    this.renderPlate();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  private bindInput() {
    const root = this.layer.root;
    const cardOf = (t: EventTarget | null) => (t instanceof Element ? (t.closest('.card.in-hand') as HTMLElement | null) : null);
    if (HOVER_CAPABLE) {
      root.addEventListener('pointerover', (e) => {
        const c = cardOf(e.target);
        if (c?.dataset.id) this.setHover(c.dataset.id);
      });
      root.addEventListener('pointerout', (e) => {
        const from = cardOf(e.target);
        const to = cardOf(e.relatedTarget);
        if (from && !to) this.setHover(null);
      });
    }
    root.addEventListener('click', (e) => {
      const c = cardOf(e.target);
      if (c?.dataset.id) this.toggleSelect(c.dataset.id);
    });
    const onKey = (e: KeyboardEvent) => {
      if (isModalOpen() || (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
      if (e.key === 'Escape') {
        if (this.logDrawer.classList.contains('open')) this.toggleLog(false);
        else if (this.selected.size) {
          this.selected.clear();
          this.renderAll(this.dur(200));
        }
      } else if (e.key === 'Enter') {
        const btn = this.action.querySelector<HTMLButtonElement>('button.primary-action:not([disabled])');
        if (btn) {
          e.preventDefault();
          btn.click();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    this.disposers.push(() => document.removeEventListener('keydown', onKey));
  }

  private send(action: Parameters<Session['act']>[0]) {
    if (!this.canAct()) return;
    this.awaiting = true;
    clearTimeout(this.awaitTimer);
    this.awaitTimer = setTimeout(() => this.clearAwaiting(), 5000);
    this.session.act(action);
    this.renderAction();
  }

  private clearAwaiting() {
    if (!this.awaiting) return;
    this.awaiting = false;
    clearTimeout(this.awaitTimer);
    this.renderAction();
  }

  // ---------------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------------

  private renderHud(instant: boolean) {
    this.renderPiles();
    this.renderPlate();
    this.renderProgress();
    this.renderSeats();
    this.renderMySeat();
    this.renderAction();
    this.renderBannerHint();
    this.renderToolbar();
    if (!this.pumping || instant) this.renderOverlay();
  }

  private renderPiles() {
    const v = this.view!;
    const back = this.pack.back();
    const setStack = (p: PileEls, count: number, label: string) => {
      p.root.classList.toggle('empty', count === 0);
      p.root.classList.toggle('pixel', !!this.pack.pixelated);
      if (p.img.getAttribute('src') !== back) p.img.src = back;
      const layers = Math.min(9, Math.ceil(count / 4));
      const shadows: string[] = [];
      for (let i = 1; i <= layers; i++) shadows.push(`${-i * 0.7}px ${i * 0.9}px 0 0 ${i % 2 ? '#e9dfc6' : '#b9ad92'}`);
      shadows.push(`0 ${layers + 8}px 20px rgba(0,0,0,.5)`);
      p.stack.style.boxShadow = count > 0 ? shadows.join(',') : 'none';
      p.stack.style.transform = `translate(${layers * 0.7}px, ${-layers * 0.9}px)`;
      p.label.innerHTML = `${label} <b>${count}</b>`;
    };
    setStack(this.piles.castle, v.castleCount, 'Court');
    setStack(this.piles.tavern, v.tavernCount, 'Deck');
    this.piles.discard.root.classList.toggle('empty', v.discard.length === 0);
    this.piles.discard.stack.style.display = 'none';
    this.piles.discard.label.innerHTML = `Discard <b>${v.discard.length}</b>`;
    this.piles.castle.root.title = 'Royals still waiting in the court';
    this.piles.tavern.root.title = 'Draw pile';
    this.piles.discard.root.title = 'Discard pile';
  }

  private renderPlate() {
    const v = this.view;
    const plate = this.plate;
    if (!v || !v.enemy) {
      plate.classList.add('hidden');
      return;
    }
    plate.classList.remove('hidden');
    const e = v.enemy;
    const remaining = Math.max(0, e.hp - e.damage);
    const pct = (remaining / e.hp) * 100;
    let previewDmg = 0;
    if (v.phase === 'play' && v.current === v.you && this.selected.size) {
      const pv = previewPlay(v, [...this.selected]);
      if (pv.valid) previewDmg = Math.min(remaining, pv.damage);
    }
    const net = Math.max(0, e.attack - e.shield);
    const suit = card(e.card).suit as Suit;
    clear(plate);
    const hpFill = h('div', { class: 'hp-fill', style: { width: `${pct}%` } });
    const hpGhost = h('div', {
      class: 'hp-ghost',
      style: { left: `${((remaining - previewDmg) / e.hp) * 100}%`, width: `${(previewDmg / e.hp) * 100}%` },
    });
    plate.append(
      h(
        'div',
        { class: 'plate-top' },
        h('span', { class: `enemy-name ${isRedSuit(suit) ? 'red' : ''}` }, cardName(e.card)),
        e.immune
          ? h('span', { class: 'immunity', title: `Immune to the ${SUIT_NAME[e.immune]} power` }, 'Immune ', suitIcon(e.immune))
          : h('span', { class: 'immunity off', title: 'The Joker cancelled this enemy’s immunity' }, icon('joker'), ' No immunity'),
      ),
      h('div', { class: 'hpbar' }, hpFill, hpGhost, h('div', { class: 'hp-text' }, `${remaining} / ${e.hp} HP`)),
      h(
        'div',
        { class: 'plate-stats' },
        h('span', { class: 'stat atk', title: 'Enemy attack' }, icon('sword'), ` ${e.attack}`),
        h('span', { class: `stat shield ${e.shield ? '' : 'zero'}`, title: 'Spade shields reduce the attack' }, icon('shield'), ` −${e.shield}`),
        h('span', { class: 'stat net', title: 'Damage you take if it survives your turn' }, '→ ', h('b', null, String(net)), ' dmg'),
      ),
    );
  }

  private renderProgress() {
    const v = this.view!;
    clear(this.progress);
    const pips = ROYAL_ORDER.map((rank, i) => {
      const defeated = v.defeated[i];
      const isCurrent = !defeated && i === v.defeated.length && !!v.enemy;
      const cls = `pip ${defeated ? 'done' : ''} ${isCurrent ? 'current' : ''}`;
      const s = defeated ? card(defeated).suit : isCurrent && v.enemy ? card(v.enemy.card).suit : null;
      return h('div', { class: cls, title: defeated ? `${cardName(defeated)} defeated` : isCurrent ? 'Current enemy' : 'Waiting' }, h('span', null, rank), s ? suitIcon(s) : null);
    });
    this.progress.append(
      h('div', { class: 'progress-title' }, h('span', null, 'The Court'), h('b', null, `${v.defeated.length}/12`)),
      h('div', { class: 'pips' }, pips),
    );
  }

  private buildSeats() {
    clear(this.seatLayer);
    this.seatEls.clear();
    if (!this.view || !this.geom) return;
    for (const [id, pos] of this.geom.seats) {
      const avatar = h('div', { class: 'avatar' });
      const name = h('div', { class: 'seat-name' });
      const status = h('div', { class: 'seat-status' });
      const fan = h('div', { class: 'mini-fan' });
      const count = h('div', { class: 'seat-count' });
      const root = h(
        'div',
        { class: `seat side-${pos.side}` },
        avatar,
        h('div', { class: 'seat-body' }, name, status),
        h('div', { class: 'seat-hand' }, fan, count),
      );
      root.style.left = `${pos.x}px`;
      root.style.top = `${pos.y}px`;
      this.seatLayer.appendChild(root);
      this.seatEls.set(id, { root, avatar, name, status, fan, count, shown: -1 });
    }
    this.renderSeats();
  }

  private roomPlayer(id: string) {
    return this.room?.players.find((p) => p.id === id);
  }

  private colorOf(id: string): string {
    const rp = this.roomPlayer(id);
    if (rp) return playerColor(rp.color);
    const idx = this.view?.players.findIndex((p) => p.id === id) ?? 0;
    return playerColor(Math.max(0, idx));
  }

  private renderSeats() {
    const v = this.view;
    if (!v) return;
    for (const [id, s] of this.seatEls) {
      const p = v.players.find((x) => x.id === id);
      if (!p) continue;
      const rp = this.roomPlayer(id);
      const offline = rp ? !rp.connected : false;
      const current = v.current === id && !v.result;
      s.root.classList.toggle('current', current);
      s.root.classList.toggle('offline', offline);
      s.root.style.setProperty('--pc', this.colorOf(id));
      s.avatar.textContent = p.name.slice(0, 1).toUpperCase();
      if (rp?.isHost) s.avatar.appendChild(h('span', { class: 'host-crown', title: 'Host' }, icon('crown')));
      s.name.textContent = p.name;
      let status = '';
      if (offline) status = 'Disconnected';
      else if (current && v.phase === 'play') status = 'Planning an attack…';
      else if (current && v.phase === 'discard') status = `Must discard ${v.pendingDamage}`;
      else if (current && v.phase === 'jester') status = 'Choosing who goes next';
      else if (this.passed.has(id)) status = 'Passed last turn';
      s.status.textContent = status;
      s.status.classList.toggle('warn', offline || (current && v.phase === 'discard'));
      if (s.shown !== p.handCount) {
        const grew = s.shown >= 0 && p.handCount > s.shown;
        s.shown = p.handCount;
        this.renderFan(s.fan, p.handCount, v.maxHand, grew);
        s.count.innerHTML = `${p.handCount}<span>/${v.maxHand}</span>`;
        s.count.classList.remove('bump');
        void s.count.offsetWidth;
        s.count.classList.add('bump');
      }
    }
  }

  private renderFan(fan: HTMLElement, count: number, max: number, grew: boolean) {
    clear(fan);
    const back = this.pack.back();
    const spread = Math.min(9, 54 / Math.max(1, max));
    for (let i = 0; i < count; i++) {
      const rot = (i - (count - 1) / 2) * spread;
      const img = h('img', { class: `mini-card ${grew && i === count - 1 ? 'pop' : ''}`, alt: '', draggable: false });
      img.src = back;
      img.style.transform = `rotate(${rot}deg) translateY(${Math.abs(rot) * 0.25}px)`;
      fan.appendChild(img);
    }
    fan.classList.toggle('pixel', !!this.pack.pixelated);
  }

  private renderMySeat() {
    const v = this.view;
    if (!v) return;
    const me = v.players.find((p) => p.id === v.you);
    clear(this.mySeat);
    if (!me) return;
    const current = v.current === me.id && !v.result;
    this.mySeat.classList.toggle('current', current);
    this.mySeat.style.setProperty('--pc', this.colorOf(me.id));
    const handValue = cardsValue(v.hand);
    const avatar = h('div', { class: 'avatar' }, me.name.slice(0, 1).toUpperCase());
    const parts: HTMLElement[] = [
      avatar,
      h(
        'div',
        { class: 'seat-body' },
        h('div', { class: 'seat-name' }, me.name, h('span', { class: 'you-tag' }, 'you')),
        h('div', { class: 'seat-status' }, `${v.hand.length}/${v.maxHand} cards · worth ${handValue}`),
      ),
    ];
    if (v.solo) {
      const jokers = h('div', { class: 'solo-jokers', title: 'Joker powers: discard your hand and draw 8 fresh cards' });
      for (let i = 0; i < 2; i++) jokers.appendChild(h('div', { class: `solo-joker ${i < v.solo.jestersLeft ? '' : 'used'}` }, icon('joker')));
      parts.push(jokers);
    }
    this.mySeat.append(...parts);
  }

  private renderBannerHint() {
    const v = this.view;
    if (!v) return;
    let hint = '';
    if (!v.result) {
      const cur = v.players.find((p) => p.id === v.current);
      const mine = v.current === v.you;
      const rp = this.roomPlayer(v.current);
      if (!mine && rp && !rp.connected) hint = `Waiting for ${cur?.name} to reconnect…`;
      else if (v.phase === 'play') hint = mine ? 'Your turn: attack with a card or combo' + (v.canYield ? ', or pass.' : '.') : `${cur?.name} is planning an attack…`;
      else if (v.phase === 'discard') hint = mine ? `Discard cards worth at least ${v.pendingDamage} to survive.` : `${cur?.name} must discard ${v.pendingDamage}…`;
      else if (v.phase === 'jester') hint = mine ? 'Choose who takes the next turn.' : `${cur?.name} is choosing who goes next…`;
    }
    this.banner.hint.textContent = hint;
    this.banner.root.classList.toggle('my-turn', v.current === v.you && !v.result);
  }

  private flashBanner(text: string, tone: Tone) {
    const m = this.banner.main;
    m.textContent = text;
    m.className = `banner-main show tone-${tone}`;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => m.classList.remove('show'), Math.max(1800, text.length * 55));
  }

  private renderAction() {
    const v = this.view;
    const a = this.action;
    clear(a);
    if (!v || v.result) {
      a.classList.add('hidden');
      return;
    }
    a.classList.remove('hidden');
    const mine = v.current === v.you;
    const busy = this.pumping || this.awaiting;
    a.classList.toggle('mine', mine);
    if (!mine) {
      const cur = v.players.find((p) => p.id === v.current);
      a.append(
        h('div', { class: 'ap-title' }, h('span', { class: 'dot', style: { background: this.colorOf(v.current) } }), `${cur?.name ?? '…'}'s turn`),
        h('div', { class: 'ap-hint' }, this.selected.size ? `Planning: ${this.selected.size} card${this.selected.size > 1 ? 's' : ''} selected` : 'Hover your cards to plan ahead.'),
      );
      return;
    }

    const soloBtn = () =>
      v.solo && v.solo.jestersLeft > 0 && (v.phase === 'play' || v.phase === 'discard')
        ? h(
            'button',
            {
              class: 'btn btn-joker',
              disabled: busy,
              title: 'Discard your whole hand and draw 8 new cards',
              onClick: () => {
                this.selected.clear();
                this.send({ type: 'soloJester' });
              },
            },
            icon('joker'),
            ` Use Joker (${v.solo.jestersLeft})`,
          )
        : null;

    if (v.phase === 'play') {
      const sel = this.handOrder().filter((id) => this.selected.has(id));
      const pv = previewPlay(v, sel);
      const preview = h('div', { class: 'ap-preview' });
      if (!sel.length) {
        const emptyHint = v.solo
          ? 'Your hand is empty. Use a Joker to draw a fresh hand.'
          : v.canYield
            ? 'Your hand is empty, so all you can do is pass.'
            : 'Your hand is empty.';
        preview.append(
          h(
            'div',
            { class: 'ap-hint' },
            v.hand.length ? 'Select a card to attack. Combos: an Ace + any one card, or 2–4 matching cards totalling 10 or less.' : emptyHint,
          ),
        );
      } else if (!pv.valid) {
        preview.append(h('div', { class: 'ap-error' }, pv.reason ?? 'Not a valid play.'));
      } else if (pv.jester) {
        preview.append(h('div', { class: 'ap-hint' }, 'The Joker cancels the enemy’s immunity, skips its counterattack, and lets you choose who goes next.'));
      } else {
        const chips = h('div', { class: 'chips' });
        chips.append(h('span', { class: 'chip chip-atk' }, icon('sword'), ` ${pv.attack}`));
        for (const s of pv.active) {
          const txt =
            s === 'H' ? `Heal ${pv.heal}` : s === 'D' ? `Draw ${pv.draw}` : s === 'C' ? `×2 → ${pv.damage}` : `Shield ${pv.shieldGain}`;
          chips.append(h('span', { class: `chip chip-${s}` }, suitIcon(s), ` ${txt}`));
        }
        if (pv.blocked) chips.append(h('span', { class: 'chip chip-blocked', title: 'The enemy is immune to this suit' }, suitIcon(pv.blocked), ' immune'));
        preview.append(chips);
        let outcome: HTMLElement;
        if (pv.lethal) {
          outcome = h('div', { class: 'ap-outcome good' }, pv.exact ? 'Exact hit! The enemy will be captured into the deck.' : 'This defeats the enemy!');
        } else if (pv.incoming === 0) {
          outcome = h('div', { class: 'ap-outcome good' }, `${pv.damage} damage. Your shields block the counterattack.`);
        } else {
          const risky = pv.handAfter < pv.incoming && !pv.active.includes('D');
          outcome = h(
            'div',
            { class: `ap-outcome ${risky ? 'bad' : ''}` },
            `${pv.damage} damage, then you take ${pv.incoming}` + (risky ? `. Your remaining hand (${pv.handAfter}) can’t cover it!` : '.'),
          );
        }
        preview.append(outcome);
      }
      const passBtn = h(
        'button',
        {
          class: 'btn',
          disabled: busy || !v.canYield,
          title: v.canYield ? 'Skip attacking and go straight to the enemy’s counterattack' : v.players.length === 1 ? 'You cannot pass in solo' : 'Everyone else passed last turn',
          onClick: () => {
            this.selected.clear();
            this.send({ type: 'yield' });
          },
        },
        'Pass',
      );
      const playBtn = h(
        'button',
        {
          class: 'btn btn-primary primary-action',
          disabled: busy || !pv.valid,
          onClick: () => {
            this.selected.clear();
            this.hoverId = null;
            this.send({ type: 'play', cards: sel });
          },
        },
        icon('sword'),
        pv.valid ? (pv.jester ? ' Play Joker' : ` Attack ${pv.attack}`) : ' Attack',
      );
      a.append(h('div', { class: 'ap-title' }, 'Your turn'), preview, h('div', { class: 'ap-buttons' }, soloBtn(), passBtn, playBtn));
      return;
    }

    if (v.phase === 'discard') {
      const sel = [...this.selected];
      const value = cardsValue(sel);
      const need = v.pendingDamage;
      const handValue = cardsValue(v.hand);
      const pct = Math.min(100, (value / need) * 100);
      const btn = h(
        'button',
        {
          class: 'btn btn-danger primary-action',
          disabled: busy || value < need,
          onClick: () => {
            this.selected.clear();
            this.send({ type: 'discard', cards: sel });
          },
        },
        value >= need ? `Discard ${sel.length} card${sel.length === 1 ? '' : 's'}` : `Need ${need - value} more`,
      );
      a.append(
        h('div', { class: 'ap-title danger' }, icon('shield'), ` Take ${need} damage`),
        h('div', { class: 'ap-hint' }, handValue < need ? 'Your hand can’t absorb this hit. Use a Joker!' : `Select cards from your hand worth at least ${need}.`),
        h('div', { class: 'meter' }, h('div', { class: `meter-fill ${value >= need ? 'ok' : ''}`, style: { width: `${pct}%` } }), h('span', null, `${value} / ${need}`)),
        h('div', { class: 'ap-buttons' }, soloBtn(), btn),
      );
      return;
    }

    if (v.phase === 'jester') {
      a.append(h('div', { class: 'ap-title' }, icon('joker'), ' Joker played'), h('div', { class: 'ap-hint' }, 'Choose who takes the next turn.'));
      return;
    }
    a.append(h('div', { class: 'ap-title' }, 'Resolving…'));
  }

  private buildToolbar(): HTMLElement {
    return h('div', { class: 'toolbar' });
  }

  private renderToolbar() {
    const t = this.toolbar;
    clear(t);
    const room = this.room;
    if (room && !room.offline) {
      t.append(h('div', { class: 'room-chip', title: 'Room code' }, icon('users'), ` ${room.code}`));
    }
    const s = settings.get();
    t.append(
      h('button', { class: 'icon-btn', title: 'Battle log', 'aria-label': 'Battle log', onClick: () => this.toggleLog() }, icon('log')),
      h('button', { class: 'icon-btn', title: 'How to play', 'aria-label': 'How to play', onClick: () => this.host.openRules() }, icon('help')),
      h(
        'button',
        {
          class: 'icon-btn',
          title: s.muted ? 'Unmute' : 'Mute',
          'aria-label': s.muted ? 'Unmute' : 'Mute',
          onClick: () => settings.set({ muted: !settings.get().muted }),
        },
        icon(s.muted ? 'mute' : 'sound'),
      ),
      h('button', { class: 'icon-btn', title: 'Options', 'aria-label': 'Options', onClick: () => this.host.openOptions() }, icon('gear')),
      h('button', { class: 'icon-btn', title: 'Leave table', 'aria-label': 'Leave table', onClick: () => this.host.leave() }, icon('door')),
    );
  }

  private toggleLog(force?: boolean) {
    const open = force ?? !this.logDrawer.classList.contains('open');
    this.logDrawer.classList.toggle('open', open);
    if (open) this.logList.scrollTop = this.logList.scrollHeight;
  }

  private addLog(e: GameEvent) {
    const v = this.view;
    if (!v) return;
    const d = describeEvent(e, v);
    if (!d) return;
    const li = h('li', { class: `tone-${d.tone}` }, d.text);
    this.logList.appendChild(li);
    while (this.logList.children.length > 250) this.logList.firstChild?.remove();
    this.logList.scrollTop = this.logList.scrollHeight;
  }

  private setConn(c: ConnState) {
    this.connPill.classList.toggle('hidden', c !== 'reconnecting');
  }

  // ---------------------------------------------------------------------------
  // Overlays: joker chooser and game over
  // ---------------------------------------------------------------------------

  private renderOverlay() {
    const v = this.view;
    clear(this.overlay);
    if (!v || this.pumping) return;
    if (v.result) {
      this.overlay.appendChild(this.resultCard(v));
      return;
    }
    if (v.phase === 'jester' && v.current === v.you) {
      const choices = v.players.map((p) => {
        const b = h(
          'button',
          {
            class: 'choice',
            disabled: this.awaiting,
            onClick: () => this.send({ type: 'chooseNext', playerId: p.id }),
          },
          h('div', { class: 'avatar' }, p.name.slice(0, 1).toUpperCase()),
          h('div', { class: 'choice-name' }, p.id === v.you ? `${p.name} (you)` : p.name),
          h('div', { class: 'choice-sub' }, `${p.handCount} card${p.handCount === 1 ? '' : 's'}`),
        );
        b.style.setProperty('--pc', this.colorOf(p.id));
        return b;
      });
      this.overlay.appendChild(
        h(
          'div',
          { class: 'overlay-card panel pop-in' },
          h('div', { class: 'overlay-icon joker' }, icon('joker')),
          h('h2', null, 'Who goes next?'),
          h('p', null, 'The Joker lets you hand the next turn to any player, including yourself.'),
          h('div', { class: 'choices' }, choices),
        ),
      );
    }
  }

  private resultCard(v: GameView): HTMLElement {
    const r = v.result!;
    const won = r.outcome === 'won';
    if (this.resultDismissed) {
      return h(
        'button',
        { class: 'btn result-pill', onClick: () => { this.resultDismissed = false; this.renderOverlay(); } },
        won ? icon('crown') : icon('skull'),
        won ? ' Victory: show results' : ' Defeat: show results',
      );
    }
    const isHost = this.session.isHost;
    const offline = !!this.room?.offline;
    const buttons: HTMLElement[] = [];
    if (isHost) {
      buttons.push(h('button', { class: 'btn btn-primary', onClick: () => this.session.start() }, icon('refresh'), ' Play again'));
      if (!offline) buttons.push(h('button', { class: 'btn', onClick: () => this.session.backToLobby() }, icon('users'), ' Back to lobby'));
    } else {
      buttons.push(h('div', { class: 'waiting-note' }, 'Waiting for the host to start another round…'));
    }
    buttons.push(h('button', { class: 'btn btn-ghost', onClick: () => { this.resultDismissed = true; this.renderOverlay(); } }, 'View table'));
    buttons.push(h('button', { class: 'btn btn-ghost', onClick: () => this.host.leave() }, icon('door'), ' Leave'));

    const medal = r.tier
      ? h('div', { class: `medal medal-${r.tier}` }, icon('star'), ` ${r.tier[0].toUpperCase() + r.tier.slice(1)} victory`, h('small', null, r.tier === 'gold' ? 'No Jokers used' : r.tier === 'silver' ? '1 Joker used' : '2 Jokers used'))
      : null;
    const enemy = v.enemy ? enemyStats(v.enemy.card) : null;
    return h(
      'div',
      { class: `overlay-card result panel pop-in ${won ? 'won' : 'lost'}` },
      h('div', { class: `overlay-icon ${won ? 'crown' : 'skull'}` }, icon(won ? 'crown' : 'skull')),
      h('h2', null, won ? 'The Court Has Fallen!' : 'Defeated'),
      h('p', { class: 'result-reason' }, won ? 'Every royal has been overthrown. Long live the rebellion!' : r.reason),
      medal,
      h(
        'div',
        { class: 'result-stats' },
        h('div', null, h('b', null, `${r.defeated}/12`), h('span', null, 'royals defeated')),
        h('div', null, h('b', null, String(v.players.length)), h('span', null, v.players.length === 1 ? 'player' : 'players')),
        !won && v.enemy && enemy ? h('div', null, h('b', null, `${Math.max(0, enemy.hp - v.enemy.damage)}`), h('span', null, `HP left on the ${cardName(v.enemy.card).replace(/ of .*/, '')}`)) : null,
      ),
      h('div', { class: 'row-center wrap' }, buttons),
    );
  }

  // ---------------------------------------------------------------------------
  // Event effects
  // ---------------------------------------------------------------------------

  private runEventFx(events: GameEvent[], prev: GameView | null) {
    const v = this.view!;
    const g = this.geom;
    const backSize = { w: g.cw * 0.5, h: g.ch * 0.5 };
    const back = this.pack.back();
    const radius = `${this.pack.radius * 100}% / ${(this.pack.radius / this.pack.aspect) * 100}%`;
    let bannerSet = false;
    for (const e of events) {
      const d = describeEvent(e, v);
      if (d && e.k !== 'deal' && e.k !== 'start') {
        this.flashBanner(d.text, d.tone);
        bannerSet = true;
      }
      switch (e.k) {
        case 'start':
          sfx.play('deal');
          break;
        case 'reveal':
          sfx.play('flip', 120);
          setTimeout(() => this.fx.ring(g.enemy, 'rgba(255,214,120,.8)', g.cw * 2.6), this.dur(350));
          break;
        case 'deal':
          for (const [pid, n] of Object.entries(e.counts)) {
            if (pid === v.you) continue;
            const to = this.seatPoint(pid);
            for (let i = 0; i < n; i++) {
              this.fx.ghost(g.tavern, to, back, backSize, { delay: this.dur(i * 90 + 40), dur: this.dur(480), fromScale: 1.8, toScale: 0.6, radius });
            }
          }
          for (let i = 0; i < Math.min(8, v.maxHand); i++) sfx.play('deal', i * 70);
          break;
        case 'turn':
          if (e.p === v.you && v.players.length > 1) {
            sfx.play('turn');
            if (!bannerSet) this.flashBanner(e.again ? 'You go again!' : 'Your turn!', 'big');
          } else if (e.p === v.you && e.again) {
            this.flashBanner('You go again!', 'big');
          }
          break;
        case 'play':
          sfx.play('play');
          if (e.blocked) {
            setTimeout(() => this.fx.popText({ x: g.enemy.x, y: g.enemy.y - g.ch * 0.55 }, `Immune to ${SUIT_NAME[e.blocked!]}`, 'pop-immune'), this.dur(300));
          }
          break;
        case 'heal': {
          const n = Math.min(e.n, 6);
          for (let i = 0; i < n; i++) this.fx.ghost(g.discard, g.tavern, back, backSize, { delay: this.dur(i * 70), dur: this.dur(520), fromScale: 1.8, toScale: 1.8, radius });
          if (e.n > 0) {
            this.fx.popText({ x: g.tavern.x, y: g.tavern.y - g.ch * 0.45 }, `+${e.n}`, 'pop-heal', this.dur(300));
            this.fx.sparkle(g.tavern, '#ff7a9a', 10);
            sfx.play('heal');
          }
          break;
        }
        case 'draw': {
          let i = 0;
          for (const [pid, n] of Object.entries(e.counts)) {
            if (pid === v.you) continue;
            const to = this.seatPoint(pid);
            for (let k = 0; k < n; k++) this.fx.ghost(g.tavern, to, back, backSize, { delay: this.dur((i++) * 80), dur: this.dur(480), fromScale: 1.8, toScale: 0.6, radius });
          }
          if (e.total > 0) sfx.play('draw');
          break;
        }
        case 'shield':
          this.fx.popText({ x: g.plate.x + g.plate.w * 0.1, y: g.plate.y + 30 }, `Shield +${e.amount}`, 'pop-shield');
          sfx.play('shield');
          break;
        case 'damage': {
          if (v.enemy) this.layer.pulse(v.enemy.card, 'hit');
          else if (prev?.enemy) this.layer.pulse(prev.enemy.card, 'hit');
          this.fx.popText({ x: g.enemy.x + g.cw * 0.2, y: g.enemy.y - g.ch * 0.2 }, `−${e.amount}`, e.doubled ? 'pop-crit' : 'pop-dmg');
          if (e.doubled) this.fx.popText({ x: g.enemy.x - g.cw * 0.45, y: g.enemy.y - g.ch * 0.5 }, '×2', 'pop-x2', 80);
          sfx.play(e.doubled ? 'crit' : 'hit');
          break;
        }
        case 'defeat':
          this.layer.pulse(e.card, 'defeat');
          this.fx.ring(g.enemy, e.exact ? 'rgba(120,255,200,.9)' : 'rgba(255,210,110,.95)', g.cw * 3.4);
          this.fx.sparkle(g.enemy, e.exact ? '#8affd2' : '#ffd36b', 22);
          sfx.play(e.exact ? 'capture' : 'defeat');
          if (e.exact) setTimeout(() => this.fx.popText({ x: g.tavern.x, y: g.tavern.y - g.ch * 0.5 }, 'Captured!', 'pop-heal'), this.dur(500));
          break;
        case 'yield': {
          const at = this.seatPoint(e.p);
          this.fx.popText({ x: at.x, y: at.y - 30 }, 'Pass', 'pop-pass');
          sfx.play('pass');
          break;
        }
        case 'attack': {
          const at = this.seatPoint(e.p);
          if (e.amount > 0) {
            this.fx.popText({ x: at.x, y: at.y - (e.p === v.you ? g.ch * 0.7 : 20) }, `−${e.amount}`, 'pop-dmg big');
            if (e.p === v.you) this.fx.flash('hurt');
            if (v.enemy) this.layer.pulse(v.enemy.card, 'nudge');
            sfx.play('hurt');
          } else {
            this.fx.popText({ x: g.enemy.x, y: g.enemy.y + g.ch * 0.1 }, 'Blocked!', 'pop-shield');
            sfx.play('shield');
          }
          break;
        }
        case 'discard':
          sfx.play('card');
          break;
        case 'jester':
          this.fx.flash('joker');
          this.fx.popText({ x: g.enemy.x, y: g.enemy.y - g.ch * 0.4 }, 'Immunity cancelled!', 'pop-joker', this.dur(250));
          sfx.play('joker');
          break;
        case 'choose':
          break;
        case 'soloJester':
          this.fx.flash('joker');
          sfx.play('joker');
          break;
        case 'won':
          this.fx.flash('gold');
          this.fx.confetti();
          sfx.play('win', 300);
          break;
        case 'lost':
          sfx.play('lose', 200);
          break;
      }
    }
  }
}

function hashJitter(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (((h >>> 0) % 1000) / 1000) * 2 - 1;
}
