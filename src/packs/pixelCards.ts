/**
 * "Pixel Parlour": chunky pixel-art cards drawn in code (original art).
 * Every sprite is a small bitmap rendered as crisp SVG rects, with an automatic dark outline.
 * Uses a 250 x 350 viewBox (aspect 1.4); one "cell" of the card grid is 5 units.
 */
import { card, type CardId, type Suit } from '../game/cards';
import { PIPS, svgDoc, toDataUrl } from './svgCards';

const H = 350;
const INK = '#20202e';
const PAPER = '#fbf6e9';
const COL: Record<Suit, string> = { S: '#1f2937', H: '#d62839', D: '#1d6fe0', C: '#1f9d55' };
const TINT: Record<Suit, string> = { S: '#d9dce6', H: '#f8d3d6', D: '#d3e2fa', C: '#d2efdd' };

// ---------------------------------------------------------------------------
// Bitmaps ('.' = empty; other characters are looked up in a palette)
// ---------------------------------------------------------------------------

const FONT: Record<string, string[]> = {
  A: ['.X.', 'X.X', 'XXX', 'X.X', 'X.X'],
  '2': ['XX.', '..X', '.X.', 'X..', 'XXX'],
  '3': ['XX.', '..X', '.X.', '..X', 'XX.'],
  '4': ['X.X', 'X.X', 'XXX', '..X', '..X'],
  '5': ['XXX', 'X..', 'XX.', '..X', 'XX.'],
  '6': ['.XX', 'X..', 'XXX', 'X.X', 'XXX'],
  '7': ['XXX', '..X', '.X.', '.X.', '.X.'],
  '8': ['XXX', 'X.X', 'XXX', 'X.X', 'XXX'],
  '9': ['XXX', 'X.X', 'XXX', '..X', 'XX.'],
  '10': ['X.XXX', 'X.X.X', 'X.X.X', 'X.X.X', 'X.XXX'],
  J: ['..X', '..X', '..X', 'X.X', '.X.'],
  Q: ['.X.', 'X.X', 'X.X', 'XX.', '.XX'],
  K: ['X.X', 'X.X', 'XX.', 'X.X', 'X.X'],
};

const SUIT: Record<Suit, string[]> = {
  H: ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
  D: ['...X...', '..XXX..', '.XXXXX.', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
  S: ['...X...', '..XXX..', '.XXXXX.', 'XXXXXXX', 'XXXXXXX', 'XX.X.XX', '..XXX..'],
  C: ['..XXX..', '..XXX..', 'XX.X.XX', 'XXXXXXX', 'XX.X.XX', '...X...', '..XXX..'],
};

const CROWN = [
  'g.....g.....g',
  'gg...ggg...gg',
  'ggg..gwg..ggg',
  'gggg.ggg.gggg',
  'ggggggggggggg',
  'ggrgggwgggrgg',
  'ggggggggggggg',
  'ddddddddddddd',
];

const TIARA = [
  '......w......',
  '.....www.....',
  '..g..ggg..g..',
  '.ggg.grg.ggg.',
  'ggggggggggggg',
  'gwggggwggggwg',
  'ddddddddddddd',
];

const HELMET = [
  '.......rrr.',
  '.....rrr...',
  '...sssss...',
  '..sssssss..',
  '.sssssssss.',
  '.skkkkkkks.',
  '.sssssssss.',
  '.sksksksks.',
  '.sssssssss.',
  '..sssssss..',
];

const JESTER = [
  'w.....w.....w',
  'rr...ppp...rr',
  '.rr..ppp..rr.',
  '..rrrppprrr..',
  '...rrppprr...',
  '..ggggggggg..',
  '..gwgggggwg..',
];

const STAR = ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '.XX.XX.', 'X.....X'];

type Palette = Record<string, string>;

/** Render a bitmap at (x, y) with cell size px; draws a 1-cell dark outline when outline is set. */
function sprite(rows: string[], x: number, y: number, px: number, pal: Palette, outline?: string, flip = false): string {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const filled = (i: number, j: number) => j >= 0 && j < h && i >= 0 && i < w && (rows[j][i] ?? '.') !== '.';
  const cellAt = (i: number, j: number) => {
    const ci = flip ? w - 1 - i : i;
    const cj = flip ? h - 1 - j : j;
    return [x + ci * px, y + cj * px];
  };
  let out = '';
  if (outline) {
    let d = '';
    for (let j = -1; j <= h; j++)
      for (let i = -1; i <= w; i++) {
        if (filled(i, j)) continue;
        if (filled(i - 1, j) || filled(i + 1, j) || filled(i, j - 1) || filled(i, j + 1)) {
          const [cx, cy] = cellAt(i, j);
          d += `M${cx},${cy}h${px}v${px}h${-px}z`;
        }
      }
    out += `<path d="${d}" fill="${outline}"/>`;
  }
  const byColour = new Map<string, string>();
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const ch = rows[j][i] ?? '.';
      if (ch === '.') continue;
      const fill = pal[ch] ?? pal.X;
      const [cx, cy] = cellAt(i, j);
      byColour.set(fill, (byColour.get(fill) ?? '') + `M${cx},${cy}h${px}v${px}h${-px}z`);
    }
  for (const [fill, d] of byColour) out += `<path d="${d}" fill="${fill}"/>`;
  return out;
}

const size = (rows: string[], px: number) => [Math.max(...rows.map((r) => r.length)) * px, rows.length * px];

/** Sprite centred on (cx, cy), snapped to whole units. */
function centred(rows: string[], cx: number, cy: number, px: number, pal: Palette, outline?: string, flip = false): string {
  const [w, h] = size(rows, px);
  return sprite(rows, Math.round(cx - w / 2), Math.round(cy - h / 2), px, pal, outline, flip);
}

// ---------------------------------------------------------------------------
// Card parts
// ---------------------------------------------------------------------------

/** Paper card with a stepped (pixel) corner and a chunky outline. */
function frame(fill: string, edge: string): string {
  const c = 5;
  const d = `M${3 * c},0 H${250 - 3 * c} V${c} H${250 - c} V${3 * c} H250 V${H - 3 * c} H${250 - c} V${H - c} H${250 - 3 * c} V${H} H${3 * c} V${H - c} H${c} V${H - 3 * c} H0 V${3 * c} H${c} V${c} H${3 * c} Z`;
  const inner = `M${4 * c},${c} H${250 - 4 * c} V${2 * c} H${250 - 2 * c} V${4 * c} H${250 - c} V${H - 4 * c} H${250 - 2 * c} V${H - 2 * c} H${250 - 4 * c} V${H - c} H${4 * c} V${H - 2 * c} H${2 * c} V${H - 4 * c} H${c} V${4 * c} H${2 * c} V${2 * c} H${4 * c} Z`;
  return `<path d="${d}" fill="${edge}"/><path d="${inner}" fill="${fill}"/>`;
}

/** Rank over suit in the top-left corner, mirrored to the bottom-right. */
function corners(rank: string, suit: Suit): string {
  const col = COL[suit];
  const glyph = FONT[rank];
  const [gw] = size(glyph, 8);
  const cx = 34;
  const top =
    sprite(glyph, Math.round(cx - gw / 2), 15, 8, { X: col }) + centred(SUIT[suit], cx, 78, 5, { X: col });
  return top + `<g transform="rotate(180 125 ${H / 2})">${top}</g>`;
}

function numberFace(rank: string, suit: Suit): string {
  const col = COL[suit];
  const pal = { X: col };
  let center = '';
  if (rank === 'A') {
    center =
      `<rect x="70" y="${H / 2 - 55}" width="110" height="110" fill="${TINT[suit]}"/>` +
      `<path d="M70,${H / 2 - 55}h110v5h-110z M70,${H / 2 + 50}h110v5h-110z M70,${H / 2 - 55}h5v110h-5z M175,${H / 2 - 55}h5v110h-5z" fill="${col}" fill-opacity=".35"/>` +
      centred(SUIT[suit], 125, H / 2, 12, pal, INK);
  } else {
    const px = rank === '9' || rank === '10' ? 5 : 6;
    for (const [fx, fy] of PIPS[rank] ?? []) {
      center += centred(SUIT[suit], 86 + fx * 78, 82 + fy * (H - 164), px, pal, undefined, fy > 0.5);
    }
  }
  return frame(PAPER, INK) + corners(rank, suit) + center;
}

function royalFace(rank: 'J' | 'Q' | 'K', suit: Suit): string {
  const col = COL[suit];
  const gold = { g: '#f2b632', d: '#b9741c', w: '#ffffff', r: col, s: '#b8c0cc', k: INK, X: col };
  const art = rank === 'K' ? CROWN : rank === 'Q' ? TIARA : HELMET;
  const px = rank === 'J' ? 9 : 8;
  const panel = `<rect x="65" y="65" width="120" height="${H - 130}" fill="${TINT[suit]}"/>`;
  // stepped panel border
  const border =
    `<path d="M65,60h120v5h-120z M65,${H - 65}h120v5h-120z M60,65h5v${H - 130}h-5z M185,65h5v${H - 130}h-5z" fill="${col}"/>`;
  const pips =
    centred(SUIT[suit], 125, 96, 4, { X: col }) + centred(SUIT[suit], 125, H - 96, 4, { X: col }, undefined, true);
  return frame(PAPER, INK) + corners(rank, suit) + panel + border + pips + centred(art, 125, H / 2, px, gold, INK);
}

function jokerFace(red: boolean): string {
  const a = red ? '#d62839' : '#2d2d3f';
  const b = red ? '#f2b632' : '#7b4fd0';
  const pal = { r: a, p: b, g: '#f2b632', w: '#ffffff', X: a };
  const corner = centred(STAR, 34, 34, 5, { X: a });
  return (
    frame(PAPER, INK) +
    corner +
    `<g transform="rotate(180 125 ${H / 2})">${corner}</g>` +
    `<rect x="45" y="85" width="160" height="${H - 170}" fill="${red ? '#fbe0cf' : '#e4dcf5'}"/>` +
    `<path d="M45,80h160v5h-160z M45,${H - 85}h160v5h-160z M40,85h5v${H - 170}h-5z M205,85h5v${H - 170}h-5z" fill="${a}"/>` +
    centred(JESTER, 125, H / 2, 10, pal, INK)
  );
}

function back(): string {
  const defs =
    `<pattern id="pb" width="20" height="20" patternUnits="userSpaceOnUse" x="5" y="5">` +
    `<rect width="20" height="20" fill="#7d1d2c"/><path d="M5,5h10v10h-10z" fill="#8f2636"/><path d="M0,0h5v5h-5z" fill="#f2b632" fill-opacity=".55"/></pattern>`;
  const gold = { g: '#f2b632', d: '#b9741c', w: '#ffffff', r: '#d62839' };
  return svgDoc(
    H,
    frame('#f2b632', INK) +
      `<rect x="15" y="15" width="220" height="${H - 30}" fill="${INK}"/>` +
      `<rect x="20" y="20" width="210" height="${H - 40}" fill="url(#pb)"/>` +
      `<rect x="65" y="${H / 2 - 50}" width="120" height="100" fill="${INK}"/>` +
      `<rect x="70" y="${H / 2 - 45}" width="110" height="90" fill="#3a0e17"/>` +
      centred(CROWN, 125, H / 2, 7, gold, INK),
    defs,
  ).replace('<svg ', '<svg shape-rendering="crispEdges" ');
}

function face(id: CardId): string {
  const c = card(id);
  let body: string;
  if (c.isJester) body = jokerFace(id === 'X1');
  else if (c.isRoyal) body = royalFace(c.rank as 'J' | 'Q' | 'K', c.suit!);
  else body = numberFace(c.rank, c.suit!);
  return svgDoc(H, body).replace('<svg ', '<svg shape-rendering="crispEdges" ');
}

const cache = new Map<string, string>();
const cached = (key: string, make: () => string) => {
  let v = cache.get(key);
  if (!v) cache.set(key, (v = toDataUrl(make())));
  return v;
};

export const pixel = {
  face: (id: CardId) => cached(`pf:${id}`, () => face(id)),
  back: () => cached('pb', back),
};
