
export interface BackgroundPack {
  id: string;
  name: string;
  credit: string;
  license: string;
  link?: string;
  /** CSS `background` shorthand for the preview tile. */
  thumb: string;
  /** CSS `background` shorthand for the full-screen image layer. */
  image: string;
  /** Optional CSS filter for the image layer (blur / darken). */
  filter?: string;
  /** CSS `background` for the tint layer placed over the image. */
  tint: string;
}


const NOISE =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .42 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")";

const VIGNETTE = 'radial-gradient(ellipse 75% 70% at 50% 45%, rgba(0,0,0,0) 40%, rgba(0,0,0,.55) 100%)';

/** An SVG tile as a CSS url(). */
function tile(w: number, h: number, body: string): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Soft warm pool of light over the middle of the table. */
const GLOW = 'radial-gradient(ellipse 70% 60% at 50% 42%, rgba(255,214,150,.10), rgba(255,214,150,0) 70%)';
const GOLD = '#d9ad55';

const HARLEQUIN = tile(
  80,
  112,
  `<rect width='80' height='112' fill='#2a0c16'/><path d='M40,0 L80,56 L40,112 L0,56 Z' fill='#3b1220'/>` +
    `<path d='M40,0 L80,56 L40,112 L0,56 Z' fill='none' stroke='${GOLD}' stroke-opacity='.16' stroke-width='1.2'/>` +
    `<g fill='${GOLD}' fill-opacity='.3'><circle cx='40' cy='0' r='2.4'/><circle cx='40' cy='112' r='2.4'/><circle cx='0' cy='56' r='2.4'/><circle cx='80' cy='56' r='2.4'/></g>`,
);

const LATTICE = tile(
  64,
  64,
  `<rect width='64' height='64' fill='#0c1f1e'/>` +
    `<path d='M0,0 L64,64 M64,0 L0,64' stroke='${GOLD}' stroke-opacity='.2' stroke-width='1.4'/>` +
    `<path d='M32,24 L36,32 L32,40 L28,32 Z M0,-8 L4,0 L0,8 L-4,0 Z M64,-8 L68,0 L64,8 L60,0 Z M0,56 L4,64 L0,72 L-4,64 Z M64,56 L68,64 L64,72 L60,64 Z' fill='${GOLD}' fill-opacity='.32'/>`,
);

const CHEVRON = tile(
  60,
  40,
  `<rect width='60' height='40' fill='#0e1830'/><path d='M0,20 L30,0 L60,20 L60,40 L30,20 L0,40 Z' fill='#15223f'/>` +
    `<path d='M0,20 L30,0 L60,20' fill='none' stroke='${GOLD}' stroke-opacity='.13' stroke-width='1.2'/>`,
);

const CROWN = (x: number, y: number) =>
  `<path transform='translate(${x} ${y})' d='M-10,8 L-12,-4 L-6,2 L0,-8 L6,2 L12,-4 L10,8 Z'/>`;
const CROWNS = tile(96, 96, `<rect width='96' height='96' fill='#1a1328'/><g fill='${GOLD}' fill-opacity='.11'>${CROWN(48, 22)}${CROWN(0, 70)}${CROWN(96, 70)}</g>`);

export const BACKGROUNDS: BackgroundPack[] = [
  {
    id: 'felt',
    name: 'Card Room Felt',
    credit: 'Drawn in code for this project',
    license: 'original art',
    thumb: 'radial-gradient(ellipse at 50% 40%, #2f9464, #0c3424)',
    image: `${NOISE}, radial-gradient(ellipse 80% 75% at 50% 42%, #2a8a5c 0%, #1a6544 45%, #0a2c1e 100%)`,
    tint: VIGNETTE,
  },
  {
    id: 'harlequin',
    name: "Jester's Motley",
    credit: 'Drawn in code for this project',
    license: 'original art',
    thumb: `${HARLEQUIN} center/26px 36px`,
    image: `${GLOW}, ${HARLEQUIN} center/80px 112px`,
    tint: VIGNETTE,
  },
  {
    id: 'lattice',
    name: 'Gilded Lattice',
    credit: 'Drawn in code for this project',
    license: 'original art',
    thumb: `${LATTICE} center/24px 24px`,
    image: `${GLOW}, ${LATTICE} center/64px 64px`,
    tint: VIGNETTE,
  },
  {
    id: 'chevron',
    name: 'Banner Chevrons',
    credit: 'Drawn in code for this project',
    license: 'original art',
    thumb: `${CHEVRON} center/24px 16px`,
    image: `${GLOW}, ${CHEVRON} center/60px 40px`,
    tint: VIGNETTE,
  },
  {
    id: 'checks',
    name: 'Court Tiles',
    credit: 'Drawn in code for this project',
    license: 'original art',
    thumb: 'repeating-conic-gradient(#1d1531 0 25%, #2a1f45 0 50%) center/20px 20px',
    image: `${GLOW}, repeating-conic-gradient(#1b142e 0 25%, #241a3c 0 50%) center/88px 88px`,
    tint: VIGNETTE,
  },
  {
    id: 'rays',
    name: 'Throne Rays',
    credit: 'Drawn in code for this project',
    license: 'original art',
    thumb: 'repeating-conic-gradient(from 0deg at 50% -20%, #44121c 0 6deg, #2c0a12 6deg 12deg)',
    image:
      'radial-gradient(ellipse 60% 45% at 50% -5%, rgba(255,200,120,.22), rgba(255,200,120,0) 75%), ' +
      'repeating-conic-gradient(from 0deg at 50% -20%, #3a0f18 0 4deg, #2a0a11 4deg 8deg)',
    tint: VIGNETTE,
  },
  {
    id: 'crowns',
    name: 'Crowned Damask',
    credit: 'Drawn in code for this project',
    license: 'original art',
    thumb: `${CROWNS} center/30px 30px`,
    image: `${GLOW}, ${CROWNS} center/96px 96px`,
    tint: VIGNETTE,
  },
];

export function getBackground(id: string): BackgroundPack {
  return BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0];
}
