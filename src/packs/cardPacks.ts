import { card, numberCards, royalCards, type CardId } from '../game/cards';
import { procedural } from './svgCards';
import { themed } from './themedCards';
import { pixel } from './pixelCards';

const BASE = import.meta.env.BASE_URL;

export interface CardPack {
  id: string;
  name: string;
  blurb: string;
  credit: string;
  license: string;
  link?: string;
  /** height / width */
  aspect: number;
  /** corner radius as a fraction of card width */
  radius: number;
  pixelated?: boolean;
  /** background behind the face image (visible only if the art has transparent corners) */
  faceBg?: string;
  face(id: CardId): string;
  back(): string;
}

const asset = (path: string) => `${BASE}assets/cards/${path}`;

export const CARD_PACKS: CardPack[] = [
  {
    id: 'gilded',
    name: 'Gilded Court',
    blurb: 'Parchment pips and jewel-toned royals with golden emblems. Drawn in code for this game.',
    credit: 'Drawn in code for this project',
    license: 'original art',
    aspect: 1.4,
    radius: 0.056,
    faceBg: 'transparent',
    face: (id) => procedural.gildedFace(id, 350),
    back: () => procedural.gildedBack(350),
  },
  {
    id: 'usurper',
    name: "Usurper's Court",
    blurb: 'Midnight cards; faceless royals with glowing eyes under cracked crowns. Drawn in code for this game.',
    credit: 'Drawn in code for this project',
    license: 'original art',
    aspect: 1.4,
    radius: 0.056,
    faceBg: 'transparent',
    face: (id) => themed.usurperFace(id, 350),
    back: () => themed.usurperBack(350),
  },
  {
    id: 'glass',
    name: 'Cathedral Glass',
    blurb: 'Leaded stained glass; every royal glows in its own rose window. Drawn in code for this game.',
    credit: 'Drawn in code for this project',
    license: 'original art',
    aspect: 1.4,
    radius: 0.056,
    faceBg: 'transparent',
    face: (id) => themed.glassFace(id, 350),
    back: () => themed.glassBack(350),
  },
  {
    id: 'heraldry',
    name: 'Heraldry',
    blurb: 'Coats of arms in bold tinctures, chequered borders and motto scrolls. Drawn in code for this game.',
    credit: 'Drawn in code for this project',
    license: 'original art',
    aspect: 1.4,
    radius: 0.056,
    faceBg: 'transparent',
    face: (id) => themed.heraldryFace(id, 350),
    back: () => themed.heraldryBack(350),
  },
  {
    id: 'english',
    name: 'English Pattern',
    blurb: 'Traditional engraved court cards in the classic English style.',
    credit: 'Dmitry Fomin, via Wikimedia Commons (backs & Jokers: this project)',
    license: 'CC0 1.0',
    link: 'https://commons.wikimedia.org/wiki/File:English_pattern_playing_cards_deck.svg',
    aspect: 1.5,
    radius: 0.075,
    faceBg: 'transparent',
    face: (id) =>
      card(id).isJester
        ? procedural.classicJoker(375, id === 'X1' ? '#b3122e' : '#1a1a1a')
        : asset(`english/${id}.webp`),
    back: () => procedural.classicBack(375, '#a11d2b'),
  },
  {
    id: 'classic',
    name: 'Classic Vector',
    blurb: 'The familiar casino look, with crisp vector faces.',
    credit: 'Byron Knoll, Vector Playing Cards (notpeter/Vector-Playing-Cards); back: this project',
    license: 'Public domain',
    link: 'https://github.com/notpeter/Vector-Playing-Cards',
    aspect: 1.452,
    radius: 0.05,
    faceBg: '#fff',
    face: (id) => asset(`classic/${id}.webp`),
    back: () => procedural.classicBack(363, '#1f4e9c'),
  },
  {
    id: 'pixel',
    name: 'Pixel Parlour',
    blurb: 'Chunky retro pixel art with big, bold corners. Drawn in code for this game.',
    credit: 'Drawn in code for this project',
    license: 'original art',
    aspect: 1.4,
    radius: 0.04,
    faceBg: 'transparent',
    face: (id) => pixel.face(id),
    back: () => pixel.back(),
  },
  {
    id: 'clarity',
    name: 'Clarity (4-colour)',
    blurb: 'Huge indices and four suit colours. Easiest to read, especially on phones.',
    credit: 'Drawn in code for this project',
    license: 'original art',
    aspect: 1.4,
    radius: 0.064,
    faceBg: 'transparent',
    face: (id) => procedural.clarityFace(id, 350),
    back: () => procedural.clarityBack(350),
  },
];

export function getCardPack(id: string): CardPack {
  return CARD_PACKS.find((p) => p.id === id) ?? CARD_PACKS[0];
}

export function allCardIds(): CardId[] {
  return [...numberCards(), ...royalCards('J'), ...royalCards('Q'), ...royalCards('K'), 'X1', 'X2'];
}

const preloaded = new Set<string>();

/** Warm the browser cache so cards never pop in blank mid-animation. */
export function preloadPack(pack: CardPack) {
  if (preloaded.has(pack.id)) return;
  preloaded.add(pack.id);
  const urls = [pack.back(), ...allCardIds().map((id) => pack.face(id))];
  let i = 0;
  const step = () => {
    const batch = urls.slice(i, i + 8);
    i += 8;
    for (const u of batch) {
      const img = new Image();
      img.decoding = 'async';
      img.src = u;
    }
    if (i < urls.length) setTimeout(step, 30);
  };
  step();
}
