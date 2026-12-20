import { clamp } from '../dom';

export interface Pt {
  x: number;
  y: number;
}

export type SeatSide = 'top' | 'left' | 'right' | 'column';

/** wide: desktop/tablet. tall: phone portrait. short: phone landscape / short windows. */
export type LayoutMode = 'wide' | 'tall' | 'short';

export interface Geometry {
  W: number;
  H: number;
  mode: LayoutMode;
  /** true for both phone layouts (tall and short) */
  compact: boolean;
  cw: number;
  ch: number;
  enemy: Pt;
  enemyScale: number;
  castle: Pt;
  tavern: Pt;
  discard: Pt;
  pileScale: number;
  plate: Pt & { w: number };
  played: Pt & { w: number };
  playedScale: number;
  hand: { cx: number; y: number; maxWidth: number };
  banner: Pt;
  seats: Map<string, Pt & { side: SeatSide }>;
  mySeat: Pt;
}

/**
 * Lays out the table for a viewport. Opponents are seated clockwise from the local player
 * (bottom): left, top, right.
 */
export function computeGeometry(W: number, H: number, aspect: number, opponents: string[]): Geometry {
  const compact = W < 940 || H < 560 || H > W * 1.15;
  const seats = new Map<string, Pt & { side: SeatSide }>();

  if (!compact) {
    const cw = clamp(Math.min(W * 0.066, (H * 0.118 * 1.4) / aspect), 56, 132);
    const ch = cw * aspect;
    const enemyScale = 1.32;
    const pileScale = 0.9;
    const playedScale = 0.64;
    const enemy = { x: W / 2, y: Math.max(H * 0.29, 62 + (ch * enemyScale) / 2 + 40) };
    const pileGap = cw * 0.5;
    const castle = { x: enemy.x - (cw * enemyScale) / 2 - (cw * pileScale) / 2 - pileGap, y: enemy.y };
    const tavern = { x: enemy.x + (cw * enemyScale) / 2 + (cw * pileScale) / 2 + pileGap, y: enemy.y };
    const discard = { x: tavern.x + cw * pileScale + cw * 0.4, y: enemy.y };
    const plateTop = enemy.y + (ch * enemyScale) / 2 + 12;
    // Wide enough for the longest name ("Queen of Diamonds") next to the immunity tag.
    const plate = { x: enemy.x, y: plateTop, w: clamp(cw * 3, 296, 340) };
    // The enemy plate is ~95px tall; keep the played row clear of it.
    const played = { x: W / 2, y: plateTop + 112 + (ch * playedScale) / 2, w: Math.min(W * 0.5, cw * 7) };
    const handY = H - ch * 0.42;
    // Keep the fan clear of the my-seat panel (left) and the action panel (right, ~345px).
    const hand = { cx: W / 2, y: handY, maxWidth: Math.max(cw * 3, Math.min(W - 2 * 352, cw * 7.5)) };
    // Centre the banner between the played row and the top of a lifted (selected + hovered) card.
    const banner = { x: W / 2, y: (played.y + (ch * playedScale) / 2 + (handY - ch * 0.92)) / 2 };

    const sideX = clamp(W * 0.085, 108, 170);
    const sideY = Math.min(H * 0.42, enemy.y + ch * 0.35);
    const slots: Record<number, (Pt & { side: SeatSide })[]> = {
      1: [{ x: W / 2, y: 62, side: 'top' }],
      2: [
        { x: sideX, y: sideY, side: 'left' },
        { x: W - sideX, y: sideY, side: 'right' },
      ],
      3: [
        { x: sideX, y: sideY, side: 'left' },
        { x: W / 2, y: 62, side: 'top' },
        { x: W - sideX, y: sideY, side: 'right' },
      ],
    };
    const chosen = slots[opponents.length] ?? [];
    opponents.forEach((id, i) => chosen[i] && seats.set(id, chosen[i]));

    return {
      W, H, mode: 'wide', compact, cw, ch, enemy, enemyScale, castle, tavern, discard, pileScale, plate, played,
      playedScale, hand, banner, seats, mySeat: { x: 20, y: H - 20 },
    };
  }

  const n = opponents.length;

  if (H < 560 && W > H * 1.2) {
    // Short landscape (phone on its side, squat windows). Opponents stack in a column on the
    // left, the action panel sits bottom-right, toolbar/progress along the top edge.
    const cw = clamp(Math.min(W * 0.075, (H * 0.13 * 1.4) / aspect), 40, 84);
    const ch = cw * aspect;
    const enemyScale = 1.2;
    const pileScale = 0.78;
    const playedScale = 0.6;
    const panelW = 296; // action panel (280px) + margin, bottom-right
    const regionL = n > 0 ? 150 : 8;
    const cx = (regionL + (W - panelW)) / 2;
    const enemy = { x: cx, y: 52 + (ch * enemyScale) / 2 };
    const gap = cw * 0.34;
    const castle = { x: cx - (cw * enemyScale) / 2 - (cw * pileScale) / 2 - gap, y: enemy.y };
    const tavern = { x: cx + (cw * enemyScale) / 2 + (cw * pileScale) / 2 + gap, y: enemy.y };
    const discard = { x: tavern.x + cw * pileScale + cw * 0.5, y: enemy.y };
    const plateTop = enemy.y + (ch * enemyScale) / 2 + 6;
    const plate = { x: cx, y: plateTop, w: 270 };
    const played = { x: cx, y: plateTop + 86 + (ch * playedScale) / 2, w: Math.min(W - panelW - regionL, cw * 6) };
    const handY = H - ch * 0.42;
    const hand = { cx, y: handY, maxWidth: Math.max(cw * 3, 2 * Math.min(cx - 8, W - panelW - cx)) };
    const banner = { x: cx, y: (played.y + (ch * playedScale) / 2 + (handY - ch * 0.92)) / 2 };
    opponents.forEach((id, i) => seats.set(id, { x: 8, y: 78 + i * 46, side: 'column' }));
    return {
      W, H, mode: 'short', compact, cw, ch, enemy, enemyScale, castle, tavern, discard, pileScale, plate, played,
      playedScale, hand, banner, seats, mySeat: { x: 10, y: H - 10 },
    };
  }

  // Tall / portrait layout (phones, narrow windows). Opponents in a row along the top.
  const cw = clamp(Math.min(W * 0.19, (H * 0.1 * 1.4) / aspect), 44, 92);
  const ch = cw * aspect;
  const enemyScale = 1.28;
  const pileScale = 0.72;
  const playedScale = 0.68;
  // Top bar (Court progress + toolbar) occupies y 6–44; opponents sit in a row beneath it.
  const seatRowY = 78;
  const stageTop = n > 0 ? seatRowY + 24 : 50;
  // On tall phones, drop the stage a little so it doesn't hug the top edge.
  const topPad = clamp((H - 780) * 0.3, 0, 50);
  const enemy = { x: W / 2, y: stageTop + topPad + (ch * enemyScale) / 2 + 16 };
  const castle = { x: enemy.x - (cw * enemyScale) / 2 - (cw * pileScale) / 2 - cw * 0.3, y: enemy.y };
  const tavern = { x: enemy.x + (cw * enemyScale) / 2 + (cw * pileScale) / 2 + cw * 0.3, y: enemy.y };
  const discard = { x: Math.min(W - (cw * pileScale) / 2 - 6, tavern.x + cw * pileScale + cw * 0.22), y: enemy.y };
  const plateTop = enemy.y + (ch * enemyScale) / 2 + 8;
  const plate = { x: enemy.x, y: plateTop, w: Math.min(W - 24, 300) };
  // Compact plate is ~88px tall.
  const played = { x: W / 2, y: plateTop + 98 + (ch * playedScale) / 2, w: W - 24 };
  const handY = H - ch * 0.46;
  const hand = { cx: W / 2, y: handY, maxWidth: W - 16 };
  const banner = { x: W / 2, y: played.y + (ch * playedScale) / 2 + 28 };
  opponents.forEach((id, i) => {
    seats.set(id, { x: (W * (i + 1)) / (n + 1), y: seatRowY, side: 'top' });
  });
  return {
    W, H, mode: 'tall', compact, cw, ch, enemy, enemyScale, castle, tavern, discard, pileScale, plate, played,
    playedScale, hand, banner, seats, mySeat: { x: 10, y: H - 10 },
  };
}

export interface HandSlot {
  x: number;
  y: number;
  rot: number;
  scale: number;
  z: number;
}

/** Positions for a fanned, curved hand. Hovered card lifts and straightens; neighbours make room. */
export function handSlots(g: Geometry, n: number, hoverIndex: number, selected: boolean[]): HandSlot[] {
  const { cw, ch } = g;
  const spacing = n > 1 ? Math.min(cw * 0.72, (g.hand.maxWidth - cw) / (n - 1)) : 0;
  const R = cw * 9.5;
  const out: HandSlot[] = [];
  for (let i = 0; i < n; i++) {
    let offset = (i - (n - 1) / 2) * spacing;
    if (hoverIndex >= 0 && i !== hoverIndex) {
      const d = i - hoverIndex;
      const push = (cw * 0.26) / Math.abs(d);
      if (Math.abs(d) <= 2) offset += Math.sign(d) * push;
    }
    const theta = offset / R;
    let x = g.hand.cx + R * Math.sin(theta);
    let y = g.hand.y + R * (1 - Math.cos(theta));
    let rot = (theta * 180) / Math.PI;
    let scale = 1;
    let z = 200 + i;
    if (selected[i]) y -= ch * 0.2;
    if (i === hoverIndex) {
      y = g.hand.y - ch * (selected[i] ? 0.36 : 0.26);
      rot = 0;
      scale = 1.14;
      z = 400;
      x = g.hand.cx + offset;
    }
    out.push({ x, y, rot, scale, z });
  }
  return out;
}
