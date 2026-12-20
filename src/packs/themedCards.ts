/**
 * Stylised, court-themed card packs drawn in code (original art, no external assets):
 *  - Usurper's Court: dark cards; royals are faceless silhouettes with glowing eyes and
 *    cracked crowns, set against a sunburst arch.
 *  - Cathedral Glass: leaded stained glass; royals sit in a pointed-arch window of shards.
 *  - Heraldry: coats of arms with tinctures, chequered (compony) borders and motto scrolls.
 * All three use a 250 x 350 viewBox (aspect 1.4).
 */
import { card, type CardId, type Suit } from '../game/cards';
import { EMBLEM, PIPS, mirrored, place, SERIF, suitShape, svgDoc, toDataUrl, W } from './svgCards';

type Royal = 'J' | 'Q' | 'K';
const TITLE: Record<Royal, string> = { J: 'JACK', Q: 'QUEEN', K: 'KING' };

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function hash(text: string): number {
  let x = 7;
  for (const ch of text) x = (x * 31 + ch.charCodeAt(0)) % 2147483647;
  return x || 1;
}

/** Standard pip layout with arbitrary pip markup (drawn in a 100 x 100 box). */
function pipGrid(rank: string, markup: string, size: number, x0: number, x1: number, y0: number, y1: number): string {
  let out = '';
  for (const [fx, fy] of PIPS[rank] ?? []) out += place(markup, x0 + fx * (x1 - x0), y0 + fy * (y1 - y0), size, fy > 0.5);
  return out;
}

const pt = (cx: number, cy: number, r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;

/** Single sword in a 100 x 100 box, point up. */
const SWORD =
  '<path d="M50,2 L56,13 L56,66 L44,66 L44,13 Z"/><rect x="29" y="65" width="42" height="7" rx="3"/>' +
  '<rect x="46" y="72" width="8" height="16"/><circle cx="50" cy="92" r="6"/>';

// ===========================================================================
// Usurper's Court
// ===========================================================================

const U_INK: Record<Suit, string> = { S: '#ece3cc', C: '#ece3cc', H: '#e5384f', D: '#e5384f' };
const U_ROYAL: Record<Suit, [string, string]> = {
  S: ['#46557d', '#10131f'],
  H: ['#9a2335', '#2a070d'],
  D: ['#a8492a', '#2b0f06'],
  C: ['#2c6b53', '#0a1f17'],
};
const SHADOW = '#0b0910';

const U_DEFS =
  `<linearGradient id="ubg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#231c2b"/><stop offset="1" stop-color="#0e0b12"/></linearGradient>` +
  `<linearGradient id="ug" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a6"/><stop offset=".5" stop-color="#d9ad55"/><stop offset="1" stop-color="#8f6420"/></linearGradient>`;

function octagon(x: number, y: number, w: number, h: number, c: number): string {
  return `M${x + c},${y} H${x + w - c} L${x + w},${y + c} V${y + h - c} L${x + w - c},${y + h} H${x + c} L${x},${y + h - c} V${y + c} Z`;
}

function usurperFrame(h: number): string {
  return (
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="14" fill="url(#ubg)" stroke="#5a4520" stroke-width="2"/>` +
    `<path d="${octagon(12, 12, 226, h - 24, 16)}" fill="none" stroke="#a8823a" stroke-opacity=".75" stroke-width="1.4"/>`
  );
}

function usurperFace(id: CardId, h: number): string {
  const c = card(id);
  if (c.isJester) return usurperJoker(h);
  const suit = c.suit!;
  if (c.isRoyal) return usurperRoyal(c.rank as Royal, suit, h);
  const ink = U_INK[suit];
  const ten = c.rank === '10';
  const index =
    `<text x="31" y="52" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${ten ? 30 : 36}" letter-spacing="${ten ? -2 : 0}" fill="${ink}">${c.rank}</text>` +
    place(suitShape(suit, ink), 31, 75, 22);
  const cy = h / 2;
  const center = c.isAce
    ? `<path d="M125,${cy - 86} L205,${cy} L125,${cy + 86} L45,${cy} Z" fill="none" stroke="#a8823a" stroke-width="1.6"/>` +
      `<path d="M125,${cy - 74} L193,${cy} L125,${cy + 74} L57,${cy} Z" fill="none" stroke="#a8823a" stroke-opacity=".5" stroke-dasharray="3 4"/>` +
      place(suitShape(suit, ink), 125, cy, 80)
    : pipGrid(c.rank, suitShape(suit, ink), 38, 86, 164, 72, h - 72);
  return svgDoc(h, usurperFrame(h) + mirrored(index, h) + center, U_DEFS);
}

function usurperRoyal(rank: Royal, suit: Suit, h: number): string {
  const [light, dark] = U_ROYAL[suit];
  const base = h - 60;
  const arch = `M46,${base} L46,128 A79,79 0 0 1 204,128 L204,${base} Z`;
  const defs =
    U_DEFS +
    `<radialGradient id="rg" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></radialGradient>` +
    `<clipPath id="arch"><path d="${arch}"/></clipPath>`;

  let rays = '';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    rays += `<polygon points="125,160 ${pt(125, 160, 260, a)} ${pt(125, 160, 260, a + Math.PI / 18)}"/>`;
  }
  const robe = `<path d="M56,${base} C60,238 88,222 104,214 L146,214 C162,222 190,238 194,${base} Z" fill="${dark}" stroke="url(#ug)" stroke-width="1.6"/>`;
  const trim = `<path d="M125,250 L125,${base}" stroke="url(#ug)" stroke-width="2" stroke-dasharray="2 5"/>`;
  const collar =
    `<path d="M104,214 L125,248 L146,214" fill="none" stroke="url(#ug)" stroke-width="4" stroke-linejoin="round"/>` +
    place(suitShape(suit, '#f0cf7a'), 125, 258, 22);
  const neck = `<rect x="115" y="190" width="20" height="28" fill="${SHADOW}"/>`;
  const head = `<ellipse cx="125" cy="170" rx="26" ry="31" fill="${SHADOW}"/>`;
  const eyes = `<path d="M109,167 L120,171 M141,167 L130,171" stroke="#ffd36e" stroke-width="3.4" stroke-linecap="round"/>`;

  let before = '';
  let after = '';
  if (rank === 'K') {
    after =
      `<path d="M100,178 Q103,208 125,230 Q147,208 150,178 Z" fill="${SHADOW}"/>` +
      place(EMBLEM.crown('url(#ug)', '#2a1a05', '#b3122e'), 125, 122, 68) +
      // the crack: this court is about to fall
      `<path d="M117,92 L127,108 L119,117 L130,132 L124,148" fill="none" stroke="${SHADOW}" stroke-width="3" stroke-linejoin="round"/>`;
  } else if (rank === 'Q') {
    const veil = `<path d="M101,150 C91,182 80,214 64,252 L92,252 C100,214 106,184 113,156 Z" fill="${light}" fill-opacity=".9" stroke="url(#ug)" stroke-width="1.2"/>`;
    before = veil + `<g transform="translate(${W} 0) scale(-1 1)">${veil}</g>`;
    after = place(EMBLEM.tiara('url(#ug)', '#2a1a05', '#f5f0ff'), 125, 128, 56);
  } else {
    after =
      `<path d="M150,132 C164,108 180,94 200,86 C188,104 174,122 158,142 Z" fill="url(#ug)"/>` +
      `<path d="M93,153 C95,131 121,120 147,127 C158,130 162,140 160,151 C141,144 114,145 93,153 Z" fill="${light}" stroke="url(#ug)" stroke-width="2"/>`;
  }

  const index =
    `<text x="31" y="52" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="36" fill="url(#ug)">${rank}</text>` +
    place(suitShape(suit, U_INK[suit]), 31, 75, 22);
  const body =
    usurperFrame(h) +
    `<path d="${arch}" fill="url(#rg)"/>` +
    `<g clip-path="url(#arch)" fill="#fff" fill-opacity=".07">${rays}</g>` +
    before +
    robe +
    trim +
    collar +
    neck +
    head +
    after +
    eyes +
    `<path d="${arch}" fill="none" stroke="url(#ug)" stroke-width="2"/>` +
    `<text x="125" y="${h - 30}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="20" letter-spacing="6" fill="url(#ug)">${TITLE[rank]}</text>` +
    mirrored(index, h);
  return svgDoc(h, body, defs);
}

function usurperJoker(h: number): string {
  const defs =
    U_DEFS +
    `<pattern id="hq" width="40" height="56" patternUnits="userSpaceOnUse"><rect width="40" height="56" fill="#170a24"/>` +
    `<path d="M20,0 L40,28 L20,56 L0,28 Z" fill="#3d1459" stroke="#d9ad55" stroke-opacity=".35"/></pattern>`;
  const cy = h * 0.45;
  const index = place(EMBLEM.star('url(#ug)'), 31, 40, 30);
  const body =
    usurperFrame(h) +
    `<path d="${octagon(20, 20, 210, h - 40, 14)}" fill="url(#hq)"/>` +
    `<circle cx="125" cy="${cy}" r="70" fill="#120a1a" stroke="url(#ug)" stroke-width="2.5"/>` +
    place(EMBLEM.hat('#b3122e', '#5b2a86', '#1a0a26', 'url(#ug)'), 125, cy - 4, 112) +
    `<rect x="62" y="${h - 56}" width="126" height="34" rx="4" fill="#120a1a" stroke="url(#ug)" stroke-width="1.5"/>` +
    `<text x="125" y="${h - 32}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="20" letter-spacing="6" fill="url(#ug)">JOKER</text>` +
    mirrored(index, h);
  return svgDoc(h, body, defs);
}

function usurperBack(h: number): string {
  const defs =
    U_DEFS +
    `<pattern id="lat" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
    `<rect width="22" height="22" fill="#15101a"/><path d="M0 0 V22 M0 0 H22" stroke="#9a1f30" stroke-opacity=".55" stroke-width="1.2"/></pattern>`;
  const cy = h / 2;
  const body =
    usurperFrame(h) +
    `<path d="${octagon(20, 20, 210, h - 40, 14)}" fill="url(#lat)" stroke="#a8823a" stroke-opacity=".6"/>` +
    `<circle cx="125" cy="${cy}" r="64" fill="#120e16" stroke="url(#ug)" stroke-width="3"/>` +
    `<circle cx="125" cy="${cy}" r="55" fill="none" stroke="#a8823a" stroke-opacity=".55" stroke-dasharray="2 4"/>` +
    place(EMBLEM.crown('url(#ug)', '#2a1a05', '#b3122e'), 125, cy + 6, 70) +
    // a sword driven through the crown
    `<g transform="rotate(32 125 ${cy})">${place(`<g fill="#d8dde6" stroke="#2a1a05" stroke-width="2.4">${SWORD}</g>`, 125, cy, 118)}</g>`;
  return svgDoc(h, body, defs);
}

// ===========================================================================
// Cathedral Glass
// ===========================================================================

const LEAD = '#1b1720';
const PALE_GLASS = '#f6e7b0';
const GLASS: Record<Suit | 'X', string[]> = {
  H: ['#b3122e', '#d8394f', '#8a0f24', '#e9a23b', '#f2c6c9'],
  D: ['#cf6a17', '#ee9a33', '#a9521a', '#f4d27a', '#f7dcc0'],
  S: ['#24357f', '#3c5fbf', '#17245c', '#8fb3e8', '#d2dcf2'],
  C: ['#16794a', '#2ea06a', '#0f5534', '#a7d98a', '#d3ecd5'],
  X: ['#6b2fa0', '#1f8a8a', '#a2246a', '#e9b949', '#dcc8f0'],
};

/** A pane of leaded glass: a jittered grid of quads. */
function gridGlass(x0: number, y0: number, x1: number, y1: number, cols: number, rows: number, seed: number, fills: string[], lead: string, leadW: number, leadOpacity = 1): string {
  const r = rng(seed);
  const pts: [number, number][][] = [];
  for (let j = 0; j <= rows; j++) {
    const row: [number, number][] = [];
    for (let i = 0; i <= cols; i++) {
      const edgeX = i === 0 || i === cols;
      const edgeY = j === 0 || j === rows;
      const jx = edgeX ? 0 : (r() - 0.5) * ((x1 - x0) / cols) * 0.5;
      const jy = edgeY ? 0 : (r() - 0.5) * ((y1 - y0) / rows) * 0.5;
      row.push([x0 + (i / cols) * (x1 - x0) + jx, y0 + (j / rows) * (y1 - y0) + jy]);
    }
    pts.push(row);
  }
  let out = `<g stroke="${lead}" stroke-width="${leadW}" stroke-opacity="${leadOpacity}" stroke-linejoin="round">`;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const q = [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
      out += `<polygon points="${q}" fill="${fills[Math.floor(r() * fills.length)]}"/>`;
    }
  return out + '</g>';
}

/** Concentric rings of glass wedges around a centre (rose-window style). */
function radialGlass(cx: number, cy: number, radii: number[], n: number, fills: string[], leadW: number): string {
  let out = `<g stroke="${LEAD}" stroke-width="${leadW}" stroke-linejoin="round">`;
  const step = (Math.PI * 2) / n;
  for (let k = 0; k < radii.length - 1; k++)
    for (let j = 0; j < n; j++) {
      const a0 = j * step - Math.PI / 2;
      const a1 = a0 + step;
      const q = [pt(cx, cy, radii[k], a0), pt(cx, cy, radii[k + 1], a0), pt(cx, cy, radii[k + 1], a1), pt(cx, cy, radii[k], a1)].join(' ');
      out += `<polygon points="${q}" fill="${fills[(j * 2 + k * 3 + (j % 3)) % fills.length]}"/>`;
    }
  return out + '</g>';
}

const leaded = (markup: string) => `<g stroke="${LEAD}" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${markup}</g>`;

function glassFace(id: CardId, h: number): string {
  const c = card(id);
  if (c.isJester) return glassRoyal('X', 'X', h);
  const suit = c.suit!;
  if (c.isRoyal) return glassRoyal(c.rank as Royal, suit, h);
  const col = GLASS[suit][0];
  const ten = c.rank === '10';
  const defs = `<clipPath id="pane"><rect x="9" y="9" width="232" height="${h - 18}" rx="9"/></clipPath>`;
  const index =
    `<text x="31" y="52" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${ten ? 30 : 36}" letter-spacing="${ten ? -2 : 0}" fill="${LEAD}">${c.rank}</text>` +
    place(leaded(suitShape(suit, col)), 31, 75, 22);
  const cy = h / 2;
  const center = c.isAce
    ? `<circle cx="125" cy="${cy}" r="70" fill="${PALE_GLASS}" stroke="${LEAD}" stroke-width="4"/>` +
      radialGlass(125, cy, [70, 84], 16, GLASS[suit].slice(0, 4), 2.5) +
      place(leaded(suitShape(suit, col)), 125, cy, 92)
    : pipGrid(c.rank, leaded(suitShape(suit, col)), 40, 86, 164, 72, h - 72);
  const body =
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="14" fill="${LEAD}"/>` +
    `<g clip-path="url(#pane)">${gridGlass(9, 9, 241, h - 9, 4, 6, hash(id), ['#f5f1e7', '#ece6d8', '#f8f5ee', '#e7e1d3', '#f1ebdf'], '#6b6170', 1.4, 0.5)}</g>` +
    `<rect x="9" y="9" width="232" height="${h - 18}" rx="9" fill="none" stroke="${LEAD}" stroke-width="3"/>` +
    mirrored(index, h) +
    center;
  return svgDoc(h, body, defs);
}

function glassRoyal(rank: Royal | 'X', suit: Suit | 'X', h: number): string {
  const pal = GLASS[suit];
  const cy = h * 0.43;
  const arch = `M14,${h - 14} L14,130 Q14,36 125,14 Q236,36 236,130 L236,${h - 14} Z`;
  const defs = `<clipPath id="arch"><path d="${arch}"/></clipPath>`;
  const emblem =
    rank === 'K'
      ? EMBLEM.crown(pal[0], LEAD, PALE_GLASS)
      : rank === 'Q'
        ? EMBLEM.tiara(pal[0], LEAD, '#ffffff')
        : rank === 'J'
          ? EMBLEM.swords(pal[0], LEAD, PALE_GLASS)
          : EMBLEM.hat(pal[0], pal[1], LEAD, PALE_GLASS);
  const title = rank === 'X' ? 'JOKER' : TITLE[rank];
  const indexMark =
    rank === 'X'
      ? place(EMBLEM.star(PALE_GLASS), 30, 42, 28)
      : `<text x="30" y="50" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="34" fill="${PALE_GLASS}">${rank}</text>` +
        place(suitShape(suit as Suit, pal[3]), 30, 76, 22);
  const index = `<rect x="10" y="10" width="40" height="${rank === 'X' ? 64 : 92}" rx="8" fill="${LEAD}"/>` + indexMark;
  const body =
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="14" fill="${LEAD}"/>` +
    `<g clip-path="url(#arch)">${radialGlass(125, cy, [62, 96, 138, 196, 320], 16, pal, 3)}</g>` +
    `<path d="${arch}" fill="none" stroke="${LEAD}" stroke-width="6"/>` +
    `<circle cx="125" cy="${cy}" r="62" fill="${PALE_GLASS}" stroke="${LEAD}" stroke-width="5"/>` +
    place(emblem, 125, cy, rank === 'X' ? 96 : 84) +
    `<rect x="58" y="${h - 64}" width="134" height="36" rx="5" fill="${PALE_GLASS}" stroke="${LEAD}" stroke-width="3.5"/>` +
    `<text x="125" y="${h - 39}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="17" letter-spacing="4" fill="${LEAD}">${title}</text>` +
    mirrored(index, h);
  return svgDoc(h, body, defs);
}

function glassBack(h: number): string {
  const cy = h / 2;
  const defs = `<clipPath id="pane"><rect x="12" y="12" width="226" height="${h - 24}" rx="8"/></clipPath>`;
  const body =
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="14" fill="${LEAD}"/>` +
    `<g clip-path="url(#pane)">${gridGlass(12, 12, 238, h - 12, 5, 7, 4242, ['#1d2f6b', '#24397f', '#18285c', '#2b448f', '#203470'], LEAD, 3)}</g>` +
    `<circle cx="125" cy="${cy}" r="96" fill="${LEAD}"/>` +
    radialGlass(125, cy, [28, 58, 92], 12, ['#b3122e', '#e9b949', '#24357f', '#d8394f', '#3c5fbf'], 3) +
    `<circle cx="125" cy="${cy}" r="28" fill="${PALE_GLASS}" stroke="${LEAD}" stroke-width="4"/>` +
    place(EMBLEM.crown('#b3122e', LEAD, PALE_GLASS), 125, cy + 1, 38) +
    `<rect x="12" y="12" width="226" height="${h - 24}" rx="8" fill="none" stroke="${LEAD}" stroke-width="4"/>`;
  return svgDoc(h, body, defs);
}

// ===========================================================================
// Heraldry
// ===========================================================================

const OR = '#e0ac3a';
const ARGENT = '#f4f0e6';
const SABLE = '#1d1d22';
const TINCTURE: Record<Suit | 'X', string> = { S: SABLE, H: '#c0262d', D: '#1f4c9a', C: '#1f7a45', X: '#6b3a8c' };
/** Heater shield in a 100 x 100 box. */
const SHIELD = 'M8,6 H92 V48 C92,76 72,92 50,98 C28,92 8,76 8,48 Z';

/** Argent field with a chequered ("compony") border in two tinctures. */
function compony(h: number, a: string, b: string, field = ARGENT): string {
  return (
    `<rect x="1.5" y="1.5" width="247" height="${h - 3}" rx="14" fill="${SABLE}"/>` +
    `<rect x="8" y="8" width="234" height="${h - 16}" rx="9" fill="${field}" stroke="${a}" stroke-width="11"/>` +
    `<rect x="8" y="8" width="234" height="${h - 16}" rx="9" fill="none" stroke="${b}" stroke-width="11" stroke-dasharray="16 16"/>` +
    `<rect x="13.5" y="13.5" width="223" height="${h - 27}" rx="5" fill="none" stroke="${SABLE}" stroke-width="1.2"/>`
  );
}

function heraldryFace(id: CardId, h: number): string {
  const c = card(id);
  if (c.isJester) return heraldryRoyal('X', 'X', h);
  const suit = c.suit!;
  if (c.isRoyal) return heraldryRoyal(c.rank as Royal, suit, h);
  const t = TINCTURE[suit];
  const ten = c.rank === '10';
  const index =
    `<text x="35" y="54" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${ten ? 30 : 36}" letter-spacing="${ten ? -2 : 0}" fill="${t}">${c.rank}</text>` +
    place(suitShape(suit, t), 35, 77, 22);
  const cy = h / 2;
  const center = c.isAce
    ? place(`<path d="${SHIELD}" fill="none" stroke="${t}" stroke-width="1.6"/><path d="${SHIELD}" fill="none" stroke="${OR}" stroke-width="1" transform="translate(50 50) scale(.9) translate(-50 -50)"/>`, 125, cy, 156) +
      place(suitShape(suit, t), 125, cy - 8, 76)
    : pipGrid(c.rank, suitShape(suit, t), 38, 88, 162, 74, h - 74);
  return svgDoc(h, compony(h, t, OR) + mirrored(index, h) + center);
}

function heraldryRoyal(rank: Royal | 'X', suit: Suit | 'X', h: number): string {
  const t = TINCTURE[suit];
  // shield placement: box x 59..191, y 96..228
  const sx = 59;
  const sy = 96;
  const s = 1.32;
  const mid = sy + 66;
  const defs =
    `<clipPath id="sh"><path transform="translate(${sx} ${sy}) scale(${s})" d="${SHIELD}"/></clipPath>` +
    `<pattern id="dia" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 V20 M0 0 H20" stroke="${t}" stroke-opacity=".09" stroke-width="1"/></pattern>` +
    `<pattern id="loz" width="26" height="34" patternUnits="userSpaceOnUse"><rect width="26" height="34" fill="${OR}"/><path d="M13,0 L26,17 L13,34 L0,17 Z" fill="${t}"/></pattern>`;

  let field: string;
  if (rank === 'K') {
    field =
      `<rect x="${sx}" y="${sy}" width="66" height="66" fill="${t}"/><rect x="125" y="${sy}" width="66" height="66" fill="${OR}"/>` +
      `<rect x="${sx}" y="${mid}" width="66" height="70" fill="${OR}"/><rect x="125" y="${mid}" width="66" height="70" fill="${t}"/>`;
  } else if (rank === 'Q') {
    field = `<rect x="${sx}" y="${sy}" width="66" height="136" fill="${t}"/><rect x="125" y="${sy}" width="66" height="136" fill="${OR}"/>`;
  } else if (rank === 'J') {
    field = `<rect x="${sx}" y="${sy}" width="132" height="136" fill="${OR}"/><polygon points="${sx},${sy} 191,232 ${sx},232" fill="${t}"/>`;
  } else {
    field = `<rect x="${sx}" y="${sy}" width="132" height="136" fill="url(#loz)"/>`;
  }
  const charge =
    rank === 'K'
      ? EMBLEM.crown(t, SABLE, OR)
      : rank === 'Q'
        ? EMBLEM.tiara(t, SABLE, ARGENT)
        : rank === 'J'
          ? EMBLEM.swords(t, SABLE, OR)
          : EMBLEM.hat(t, '#1f8a8a', SABLE, OR);
  const crest =
    rank === 'K'
      ? place(EMBLEM.crown(OR, SABLE, TINCTURE.H), 125, 74, 44)
      : rank === 'Q'
        ? place(EMBLEM.tiara(OR, SABLE, ARGENT), 125, 76, 42)
        : rank === 'J'
          ? place(`<path d="M28,94 L28,46 C28,16 72,16 72,46 L72,94 Z" fill="#b9bfc8" stroke="${SABLE}" stroke-width="5"/><path d="M36,52 H64 M36,63 H64 M36,74 H64" stroke="${SABLE}" stroke-width="5"/><path d="M50,18 C58,2 74,0 84,6 C72,8 62,14 56,24 Z" fill="${t}" stroke="${SABLE}" stroke-width="3"/>`, 125, 74, 40)
          : place(EMBLEM.star(OR), 125, 76, 34);
  const leaf = `<path d="M70,110 C42,110 32,140 42,172 C44,150 54,136 72,130 Z M72,142 C50,152 46,186 60,210 C60,188 66,172 78,162 Z" fill="${t}" stroke="${SABLE}" stroke-width="1.4"/>`;
  const mantling = leaf + `<g transform="translate(${W} 0) scale(-1 1)">${leaf}</g>`;
  const sy2 = h - 72;
  const scroll =
    `<path d="M70,${sy2 + 4} L50,${sy2 + 4} L58,${sy2 + 17} L50,${sy2 + 30} L70,${sy2 + 30} Z" fill="#ddd6c4" stroke="${SABLE}" stroke-width="1.6"/>` +
    `<path d="M180,${sy2 + 4} L200,${sy2 + 4} L192,${sy2 + 17} L200,${sy2 + 30} L180,${sy2 + 30} Z" fill="#ddd6c4" stroke="${SABLE}" stroke-width="1.6"/>` +
    `<rect x="64" y="${sy2}" width="122" height="28" rx="3" fill="${ARGENT}" stroke="${SABLE}" stroke-width="1.8"/>` +
    `<text x="125" y="${sy2 + 20}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="15" letter-spacing="3" fill="${SABLE}">${rank === 'X' ? 'JOKER' : TITLE[rank]}</text>`;
  const indexMark =
    rank === 'X'
      ? place(EMBLEM.star(t), 35, 42, 28)
      : `<text x="35" y="54" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="36" fill="${t}">${rank}</text>` + place(suitShape(suit as Suit, t), 35, 77, 22);
  const body =
    compony(h, t, OR) +
    `<rect x="14" y="14" width="222" height="${h - 28}" fill="url(#dia)"/>` +
    mantling +
    crest +
    `<g clip-path="url(#sh)">${field}</g>` +
    place(`<path d="${SHIELD}" fill="none" stroke="${SABLE}" stroke-width="2.4"/>`, 125, sy + 66, 132) +
    `<circle cx="125" cy="${mid - 4}" r="34" fill="${ARGENT}" stroke="${SABLE}" stroke-width="2.4"/>` +
    place(charge, 125, mid - 4, rank === 'X' ? 56 : 50) +
    scroll +
    mirrored(indexMark, h);
  return svgDoc(h, body, defs);
}

function heraldryBack(h: number): string {
  const defs =
    `<pattern id="fret" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="24" height="24" fill="${SABLE}"/><path d="M0 12 H24 M12 0 V24" stroke="${OR}" stroke-opacity=".55" stroke-width="2.2"/></pattern>`;
  const cy = h / 2;
  const body =
    compony(h, TINCTURE.H, OR, SABLE) +
    `<rect x="14" y="14" width="222" height="${h - 28}" fill="url(#fret)"/>` +
    place(`<path d="${SHIELD}" fill="${TINCTURE.H}" stroke="${OR}" stroke-width="3"/>`, 125, cy, 118) +
    place(EMBLEM.crown(OR, SABLE, ARGENT), 125, cy - 8, 60);
  return svgDoc(h, body, defs);
}

// ===========================================================================
// Factory
// ===========================================================================

const cache = new Map<string, string>();
const cached = (key: string, make: () => string) => {
  let v = cache.get(key);
  if (!v) cache.set(key, (v = toDataUrl(make())));
  return v;
};

export const themed = {
  usurperFace: (id: CardId, h: number) => cached(`uf:${id}:${h}`, () => usurperFace(id, h)),
  usurperBack: (h: number) => cached(`ub:${h}`, () => usurperBack(h)),
  glassFace: (id: CardId, h: number) => cached(`sf:${id}:${h}`, () => glassFace(id, h)),
  glassBack: (h: number) => cached(`sb:${h}`, () => glassBack(h)),
  heraldryFace: (id: CardId, h: number) => cached(`hf:${id}:${h}`, () => heraldryFace(id, h)),
  heraldryBack: (h: number) => cached(`hb:${h}`, () => heraldryBack(h)),
};
