/**
 * Procedurally drawn card art (SVG data URLs). Original designs, no external assets.
 * All coordinates use a 250 x H viewBox, where H depends on the pack's aspect ratio.
 */
import { card, type CardId, type Suit } from '../game/cards';

export const W = 250;
export const SERIF = "Georgia, 'Times New Roman', serif";
export const SANS = "'Arial Black', 'Helvetica Neue', Arial, sans-serif";

// ---------------------------------------------------------------------------
// Shapes (each drawn in a 100 x 100 box)
// ---------------------------------------------------------------------------

export function suitShape(suit: Suit, fill: string): string {
  switch (suit) {
    case 'H':
      return `<path fill="${fill}" d="M50,92 C50,92 5,63 5,33 C5,17 17,7 31,7 C40,7 47,12 50,21 C53,12 60,7 69,7 C83,7 95,17 95,33 C95,63 50,92 50,92 Z"/>`;
    case 'D':
      return `<path fill="${fill}" d="M50,3 C61,21 76,37 91,50 C76,63 61,79 50,97 C39,79 24,63 9,50 C24,37 39,21 50,3 Z"/>`;
    case 'S':
      return `<path fill="${fill}" d="M50,5 C50,5 93,35 93,60 C93,74 82,83 70,83 C61,83 55,79 52,73 C53,83 57,90 65,95 L35,95 C43,90 47,83 48,73 C45,79 39,83 30,83 C18,83 7,74 7,60 C7,35 50,5 50,5 Z"/>`;
    case 'C':
      return `<g fill="${fill}"><circle cx="50" cy="27" r="18.5"/><circle cx="27" cy="58" r="18.5"/><circle cx="73" cy="58" r="18.5"/><circle cx="50" cy="53" r="11"/><path d="M46,52 C46,74 41,86 31,95 L69,95 C59,86 54,74 54,52 Z"/></g>`;
  }
}

export function place(markup: string, cx: number, cy: number, size: number, flip = false): string {
  const s = size / 100;
  return `<g transform="translate(${cx} ${cy})${flip ? ' rotate(180)' : ''} scale(${s}) translate(-50 -50)">${markup}</g>`;
}

export const EMBLEM = {
  crown: (fill: string, stroke: string, gem: string) =>
    `<g stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round">` +
    `<path fill="${fill}" d="M14,74 L8,30 L31,50 L50,16 L69,50 L92,30 L86,74 Z"/>` +
    `<rect fill="${fill}" x="12" y="74" width="76" height="13" rx="3"/>` +
    `<circle fill="${fill}" cx="8" cy="27" r="5.5"/><circle fill="${fill}" cx="50" cy="12" r="6.5"/><circle fill="${fill}" cx="92" cy="27" r="5.5"/>` +
    `</g><circle fill="${gem}" cx="30" cy="80.5" r="3.6"/><circle fill="${gem}" cx="50" cy="80.5" r="4.2"/><circle fill="${gem}" cx="70" cy="80.5" r="3.6"/>` +
    `<path fill="${gem}" d="M50,44 L56,56 L50,66 L44,56 Z"/>`,
  tiara: (fill: string, stroke: string, gem: string) =>
    `<g stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round">` +
    `<path fill="${fill}" d="M10,80 C12,58 20,46 28,42 C31,56 36,62 40,62 C40,44 44,32 50,24 C56,32 60,44 60,62 C64,62 69,56 72,42 C80,46 88,58 90,80 Z"/>` +
    `<rect fill="${fill}" x="8" y="78" width="84" height="11" rx="5"/>` +
    `<circle fill="${fill}" cx="28" cy="38" r="4.5"/><circle fill="${fill}" cx="72" cy="38" r="4.5"/>` +
    `</g><circle fill="${gem}" cx="50" cy="16" r="7" stroke="${stroke}" stroke-width="2"/>` +
    `<circle fill="${gem}" cx="50" cy="66" r="5"/><circle fill="${gem}" cx="25" cy="83.5" r="2.8"/><circle fill="${gem}" cx="75" cy="83.5" r="2.8"/>`,
  swords: (fill: string, stroke: string, gem: string) => {
    const sword =
      `<path fill="${fill}" d="M50,4 L55,14 L55,66 L45,66 L45,14 Z"/>` +
      `<rect fill="${fill}" x="31" y="65" width="38" height="7" rx="3"/>` +
      `<rect fill="${fill}" x="46" y="72" width="8" height="15"/>` +
      `<circle fill="${gem}" cx="50" cy="91" r="5.5"/>`;
    return (
      `<g stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round">` +
      `<g transform="rotate(-36 50 56)">${sword}</g><g transform="rotate(36 50 56)">${sword}</g></g>`
    );
  },
  hat: (a: string, b: string, stroke: string, bell: string) =>
    `<g stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round">` +
    `<path fill="${a}" d="M22,78 C22,58 12,42 4,32 C20,34 32,44 38,58 Z"/>` +
    `<path fill="${b}" d="M38,58 C38,38 44,22 50,8 C56,22 62,38 62,58 C56,66 44,66 38,58 Z"/>` +
    `<path fill="${a}" d="M78,78 C78,58 88,42 96,32 C80,34 68,44 62,58 Z"/>` +
    `<path fill="${b}" d="M22,78 C24,62 32,56 38,58 C44,66 56,66 62,58 C68,56 76,62 78,78 Z"/>` +
    `<rect fill="${a}" x="18" y="76" width="64" height="12" rx="4"/>` +
    `<circle fill="${bell}" cx="4" cy="31" r="5.5"/><circle fill="${bell}" cx="50" cy="8" r="5.5"/><circle fill="${bell}" cx="96" cy="31" r="5.5"/>` +
    `</g>`,
  star: (fill: string) =>
    `<path fill="${fill}" d="M50,4 L61,37 L96,37 L68,58 L78,92 L50,72 L22,92 L32,58 L4,37 L39,37 Z"/>`,
};

export const PIPS: Record<string, [number, number][]> = {
  '2': [[0.5, 0], [0.5, 1]],
  '3': [[0.5, 0], [0.5, 0.5], [0.5, 1]],
  '4': [[0, 0], [1, 0], [0, 1], [1, 1]],
  '5': [[0, 0], [1, 0], [0.5, 0.5], [0, 1], [1, 1]],
  '6': [[0, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [1, 1]],
  '7': [[0, 0], [1, 0], [0.5, 0.25], [0, 0.5], [1, 0.5], [0, 1], [1, 1]],
  '8': [[0, 0], [1, 0], [0.5, 0.25], [0, 0.5], [1, 0.5], [0.5, 0.75], [0, 1], [1, 1]],
  '9': [[0, 0], [1, 0], [0, 1 / 3], [1, 1 / 3], [0.5, 0.5], [0, 2 / 3], [1, 2 / 3], [0, 1], [1, 1]],
  '10': [[0, 0], [1, 0], [0.5, 1 / 6], [0, 1 / 3], [1, 1 / 3], [0, 2 / 3], [1, 2 / 3], [0.5, 5 / 6], [0, 1], [1, 1]],
};

export function svgDoc(h: number, body: string, defs = ''): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}"><defs>${defs}</defs>${body}</svg>`;
}

export function toDataUrl(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const GOLD_DEFS =
  `<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".45" stop-color="#e0b456"/><stop offset="1" stop-color="#9a6d22"/></linearGradient>`;

function pips(rank: string, suit: Suit, color: string, h: number, size: number, x0: number, x1: number, y0: number, y1: number): string {
  const layout = PIPS[rank];
  if (!layout) return '';
  let out = '';
  for (const [cx, cy] of layout) {
    const x = x0 + cx * (x1 - x0);
    const y = y0 + cy * (y1 - y0);
    out += place(suitShape(suit, color), x, y, size, cy > 0.5);
  }
  void h;
  return out;
}

export function mirrored(markup: string, h: number): string {
  return markup + `<g transform="rotate(180 ${W / 2} ${h / 2})">${markup}</g>`;
}

// ---------------------------------------------------------------------------
// "Gilded Court": parchment number cards, jewel-toned royals with gold emblems
// ---------------------------------------------------------------------------

const GILDED_INK: Record<Suit, string> = { S: '#1d2340', H: '#b3122e', D: '#c2410c', C: '#1e5a3a' };
const GILDED_ROYAL: Record<Suit, [string, string]> = {
  S: ['#2f3d72', '#0f1430'],
  H: ['#8e1b2f', '#360913'],
  D: ['#a4481b', '#3d1708'],
  C: ['#21704a', '#0a2a1a'],
};

function gildedFace(id: CardId, h: number): string {
  const c = card(id);
  if (c.isJester) return gildedJoker(h);
  const suit = c.suit!;
  const ink = GILDED_INK[suit];
  if (c.isRoyal) return gildedRoyal(c.rank as 'J' | 'Q' | 'K', suit, h);

  const defs =
    `<linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdf8ec"/><stop offset="1" stop-color="#efe3c8"/></linearGradient>`;
  const label = c.rank;
  const fs = label === '10' ? 30 : 36;
  const index =
    `<text x="27" y="48" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${fs}" letter-spacing="${label === '10' ? -2 : 0}" fill="${ink}">${label}</text>` +
    place(suitShape(suit, ink), 27, 70, 24);
  let center: string;
  if (c.isAce) {
    center =
      `<circle cx="125" cy="${h / 2}" r="70" fill="none" stroke="#c9a46a" stroke-width="1.5"/>` +
      `<circle cx="125" cy="${h / 2}" r="62" fill="none" stroke="#c9a46a" stroke-width=".8" stroke-dasharray="3 4"/>` +
      place(suitShape(suit, ink), 125, h / 2, 92);
  } else {
    center = pips(c.rank, suit, ink, h, 40, 84, 166, 66, h - 66);
  }
  const body =
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="14" fill="url(#paper)" stroke="#b8975a" stroke-width="2"/>` +
    `<rect x="10" y="10" width="230" height="${h - 20}" rx="9" fill="none" stroke="#c9a96a" stroke-width="1" opacity=".75"/>` +
    mirrored(index, h) +
    center;
  return svgDoc(h, body, defs);
}

function gildedRoyal(rank: 'J' | 'Q' | 'K', suit: Suit, h: number): string {
  const [light, dark] = GILDED_ROYAL[suit];
  const defs =
    GOLD_DEFS +
    `<linearGradient id="rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient>` +
    `<radialGradient id="glow" cx=".5" cy=".4" r=".55"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".38"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></radialGradient>` +
    `<pattern id="dam" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 9 H18 M9 0 V18" stroke="#ffffff" stroke-opacity=".05" stroke-width="1"/></pattern>`;
  const emblem =
    rank === 'K'
      ? EMBLEM.crown('url(#gold)', '#3a2608', dark)
      : rank === 'Q'
        ? EMBLEM.tiara('url(#gold)', '#3a2608', '#f5f0ff')
        : EMBLEM.swords('url(#gold)', '#3a2608', '#f3e3b0');
  const title = rank === 'K' ? 'KING' : rank === 'Q' ? 'QUEEN' : 'JACK';
  const midY = h * 0.46;
  const index =
    `<text x="27" y="48" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="36" fill="url(#gold)" stroke="#2a1a05" stroke-width=".6">${rank}</text>` +
    place(suitShape(suit, '#f0d58c'), 27, 70, 22);
  const archTop = midY - 78;
  const body =
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="14" fill="url(#rb)" stroke="#d6aa4e" stroke-width="3"/>` +
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="14" fill="url(#dam)"/>` +
    `<rect x="10" y="10" width="230" height="${h - 20}" rx="9" fill="none" stroke="url(#gold)" stroke-width="1.6"/>` +
    `<path d="M58,${h - 62} L58,${archTop + 60} A67,67 0 0 1 192,${archTop + 60} L192,${h - 62} Z" fill="#000" fill-opacity=".22" stroke="url(#gold)" stroke-width="2"/>` +
    `<rect x="0" y="0" width="${W}" height="${h}" rx="14" fill="url(#glow)"/>` +
    place(emblem, 125, midY - 6, 104) +
    place(suitShape(suit, '#f3dc96'), 125, midY + 74, 40) +
    `<text x="125" y="${h - 30}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="21" letter-spacing="7" fill="url(#gold)">${title}</text>` +
    mirrored(index, h);
  return svgDoc(h, body, defs);
}

function gildedJoker(h: number): string {
  const defs =
    GOLD_DEFS +
    `<linearGradient id="jb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6a2fa0"/><stop offset="1" stop-color="#1c0b33"/></linearGradient>` +
    `<radialGradient id="glow" cx=".5" cy=".42" r=".55"><stop offset="0" stop-color="#f8d4ff" stop-opacity=".35"/><stop offset="1" stop-color="#f8d4ff" stop-opacity="0"/></radialGradient>`;
  let stars = '';
  const pts: [number, number, number][] = [[40, 110, 7], [208, 96, 6], [52, 250, 5], [200, 236, 8], [120, 62, 5], [176, 160, 4], [70, 180, 4]];
  for (const [x, y, s] of pts) stars += place(EMBLEM.star('#f6e2a6'), x, (y / 350) * h, s * 2, false);
  const index = place(EMBLEM.star('url(#gold)'), 27, 38, 30);
  const body =
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="14" fill="url(#jb)" stroke="#d6aa4e" stroke-width="3"/>` +
    `<rect x="10" y="10" width="230" height="${h - 20}" rx="9" fill="none" stroke="url(#gold)" stroke-width="1.6"/>` +
    `<rect x="0" y="0" width="${W}" height="${h}" rx="14" fill="url(#glow)"/>` +
    stars +
    place(EMBLEM.hat('#c0264b', '#1f8a8a', '#2a0f3d', 'url(#gold)'), 125, h * 0.44, 132) +
    `<text x="125" y="${h - 30}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="21" letter-spacing="7" fill="url(#gold)">JOKER</text>` +
    mirrored(index, h);
  return svgDoc(h, body, defs);
}

export function gildedBack(h: number): string {
  const defs =
    GOLD_DEFS +
    `<pattern id="lat" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="16" height="16" fill="#141a3a"/><path d="M0 0 V16 M0 0 H16" stroke="#d2a64e" stroke-opacity=".38" stroke-width="1.1"/><circle cx="8" cy="8" r="1.3" fill="#d2a64e" fill-opacity=".5"/></pattern>` +
    `<radialGradient id="vig" cx=".5" cy=".5" r=".7"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>`;
  const cy = h / 2;
  const body =
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="14" fill="#0d1230" stroke="#d6aa4e" stroke-width="3"/>` +
    `<rect x="14" y="14" width="222" height="${h - 28}" rx="8" fill="url(#lat)" stroke="url(#gold)" stroke-width="2"/>` +
    `<rect x="14" y="14" width="222" height="${h - 28}" rx="8" fill="url(#vig)"/>` +
    `<circle cx="125" cy="${cy}" r="56" fill="#0d1230" stroke="url(#gold)" stroke-width="3"/>` +
    `<circle cx="125" cy="${cy}" r="47" fill="none" stroke="#d6aa4e" stroke-opacity=".6" stroke-width="1" stroke-dasharray="2 3"/>` +
    place(EMBLEM.crown('url(#gold)', '#3a2608', '#0d1230'), 125, cy - 2, 64);
  return svgDoc(h, body, defs);
}

// ---------------------------------------------------------------------------
// "Clarity": high-contrast, four-colour suits, huge indices (great on phones)
// ---------------------------------------------------------------------------

const CLARITY: Record<Suit, string> = { S: '#1f2937', H: '#d62839', D: '#1d6fe0', C: '#1f9d55' };

function clarityFace(id: CardId, h: number): string {
  const c = card(id);
  if (c.isJester) {
    const body =
      `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="16" fill="#6d28d9" stroke="#4c1d95" stroke-width="3"/>` +
      place(EMBLEM.star('#ffffff'), 125, h * 0.42, 120) +
      `<text x="125" y="${h - 40}" text-anchor="middle" font-family="${SANS}" font-weight="900" font-size="34" letter-spacing="3" fill="#fff">JOKER</text>` +
      mirrored(place(EMBLEM.star('#fde68a'), 32, 40, 36), h);
    return svgDoc(h, body);
  }
  const suit = c.suit!;
  const col = CLARITY[suit];
  if (c.isRoyal) {
    const emblem = c.rank === 'K' ? EMBLEM.crown('#fff', col, col) : c.rank === 'Q' ? EMBLEM.tiara('#fff', col, col) : EMBLEM.swords('#fff', col, col);
    const title = c.rank === 'K' ? 'KING' : c.rank === 'Q' ? 'QUEEN' : 'JACK';
    const index =
      `<text x="34" y="66" text-anchor="middle" font-family="${SANS}" font-weight="900" font-size="58" fill="#fff">${c.rank}</text>` +
      place(suitShape(suit, '#fff'), 34, 96, 34);
    const body =
      `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="16" fill="${col}"/>` +
      `<rect x="12" y="12" width="226" height="${h - 24}" rx="10" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>` +
      place(emblem, 125, h * 0.44, 96) +
      place(suitShape(suit, '#fff'), 125, h * 0.44 + 78, 46) +
      `<text x="125" y="${h - 34}" text-anchor="middle" font-family="${SANS}" font-weight="900" font-size="24" letter-spacing="4" fill="#fff">${title}</text>` +
      mirrored(index, h);
    return svgDoc(h, body);
  }
  const label = c.rank;
  const fs = label === '10' ? 46 : 58;
  const index =
    `<text x="36" y="66" text-anchor="middle" font-family="${SANS}" font-weight="900" font-size="${fs}" letter-spacing="${label === '10' ? -4 : 0}" fill="${col}">${label}</text>` +
    place(suitShape(suit, col), 36, 98, 36);
  const body =
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="16" fill="#ffffff" stroke="#cfd6e0" stroke-width="2"/>` +
    mirrored(index, h) +
    place(suitShape(suit, col), 133, h / 2 + 4, c.isAce ? 140 : 118) +
    (c.isAce ? '' : `<text x="133" y="${h / 2 + 22}" text-anchor="middle" font-family="${SANS}" font-weight="900" font-size="44" fill="#fff" opacity=".95">${label}</text>`);
  return svgDoc(h, body);
}

export function clarityBack(h: number): string {
  const defs =
    `<pattern id="st" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect width="14" height="14" fill="#22324a"/><rect width="7" height="14" fill="#263852"/></pattern>`;
  const cy = h / 2;
  const body =
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="16" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>` +
    `<rect x="12" y="12" width="226" height="${h - 24}" rx="10" fill="url(#st)"/>` +
    `<rect x="70" y="${cy - 55}" width="110" height="110" rx="22" fill="#f8fafc"/>` +
    place(suitShape('S', CLARITY.S), 102, cy - 23, 40) +
    place(suitShape('H', CLARITY.H), 148, cy - 23, 40) +
    place(suitShape('C', CLARITY.C), 102, cy + 23, 40) +
    place(suitShape('D', CLARITY.D), 148, cy + 23, 40);
  return svgDoc(h, body, defs);
}

// ---------------------------------------------------------------------------
// Classic backs and joker, used to complete the downloaded packs
// ---------------------------------------------------------------------------

export function classicBack(h: number, color: string): string {
  const defs =
    `<pattern id="p" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="11" height="11" fill="${color}"/><path d="M5.5 0 V11 M0 5.5 H11" stroke="#fff" stroke-opacity=".5" stroke-width="1.3"/></pattern>`;
  const cy = h / 2;
  const ring =
    place(suitShape('S', '#fff'), 125, cy - 34, 26) +
    place(suitShape('D', '#fff'), 159, cy, 26) +
    place(suitShape('C', '#fff'), 125, cy + 34, 26) +
    place(suitShape('H', '#fff'), 91, cy, 26);
  const body =
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="13" fill="#ffffff" stroke="#c8c8c8" stroke-width="2"/>` +
    `<rect x="13" y="13" width="224" height="${h - 26}" rx="7" fill="url(#p)" stroke="${color}" stroke-width="3"/>` +
    `<rect x="21" y="21" width="208" height="${h - 42}" rx="5" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2"/>` +
    `<ellipse cx="125" cy="${cy}" rx="62" ry="74" fill="${color}" stroke="#fff" stroke-width="3"/>` +
    `<ellipse cx="125" cy="${cy}" rx="54" ry="66" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.2"/>` +
    ring;
  return svgDoc(h, body, defs);
}

export function classicJoker(h: number, color: string): string {
  const letters = 'JOKER'.split('');
  let col = '';
  letters.forEach((l, i) => {
    col += `<text x="24" y="${42 + i * 25}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="24" fill="${color}">${l}</text>`;
  });
  const body =
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="13" fill="#ffffff" stroke="#c8c8c8" stroke-width="2"/>` +
    mirrored(col, h) +
    place(EMBLEM.hat(color, '#1a1a1a', '#1a1a1a', '#e8b923'), 128, h / 2, 140);
  return svgDoc(h, body);
}

// ---------------------------------------------------------------------------
// Public factory with caching
// ---------------------------------------------------------------------------

const cache = new Map<string, string>();

function cached(key: string, make: () => string): string {
  let v = cache.get(key);
  if (!v) {
    v = toDataUrl(make());
    cache.set(key, v);
  }
  return v;
}

export const procedural = {
  gildedFace: (id: CardId, h: number) => cached(`gf:${id}:${h}`, () => gildedFace(id, h)),
  gildedBack: (h: number) => cached(`gb:${h}`, () => gildedBack(h)),
  clarityFace: (id: CardId, h: number) => cached(`cf:${id}:${h}`, () => clarityFace(id, h)),
  clarityBack: (h: number) => cached(`cb:${h}`, () => clarityBack(h)),
  classicBack: (h: number, color: string) => cached(`kb:${h}:${color}`, () => classicBack(h, color)),
  classicJoker: (h: number, color: string) => cached(`kj:${h}:${color}`, () => classicJoker(h, color)),
};
