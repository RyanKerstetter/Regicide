const BASE = import.meta.env.BASE_URL;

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

const img = (file: string) => `url("${BASE}assets/backgrounds/${file}")`;

const NOISE =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .42 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")";

const VIGNETTE = 'radial-gradient(ellipse 75% 70% at 50% 45%, rgba(0,0,0,0) 40%, rgba(0,0,0,.55) 100%)';

/** Build a simple castle skyline silhouette as an SVG path. */
function castleSkyline(): string {
  const H = 420;
  let d = `M0,${H} L0,330 C160,300 300,318 430,306`;
  type Tower = [x: number, w: number, h: number, roof: 'flat' | 'cone'];
  const towers: Tower[] = [
    [470, 70, 150, 'flat'],
    [560, 54, 210, 'cone'],
    [640, 150, 120, 'flat'],
    [810, 64, 260, 'cone'],
    [900, 150, 130, 'flat'],
    [1070, 58, 200, 'cone'],
    [1150, 80, 140, 'flat'],
  ];
  let x = 430;
  for (const [tx, w, h, roof] of towers) {
    const base = 306;
    const top = base - h;
    d += ` L${tx},${base} L${tx},${top}`;
    if (roof === 'flat') {
      const n = Math.max(3, Math.round(w / 18));
      const step = w / n;
      for (let i = 0; i < n; i++) {
        const a = tx + i * step;
        d += ` L${a},${top - 14} L${a + step * 0.55},${top - 14} L${a + step * 0.55},${top}`;
        if (i < n - 1) d += ` L${a + step},${top}`;
      }
      d += ` L${tx + w},${top}`;
    } else {
      d += ` L${tx - 8},${top} L${tx + w / 2},${top - w * 1.3} L${tx + w + 8},${top} L${tx + w},${top}`;
    }
    d += ` L${tx + w},${base}`;
    x = tx + w;
  }
  d += ` L${x + 30},306 C1300,300 1450,320 1600,312 L1600,${H} Z`;
  // windows
  const windows = [
    [582, 150], [832, 110], [832, 160], [1090, 160], [690, 230], [950, 220], [1180, 220],
  ]
    .map(([wx, wy]) => `<rect x='${wx}' y='${wy}' width='9' height='16' rx='4' fill='%23ffcc6a' fill-opacity='.85'/>`)
    .join('');
  return (
    "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 420' preserveAspectRatio='xMidYMax slice'>" +
    `<path d='${d}' fill='%23050810'/>${windows}</svg>")`
  );
}

function stars(): string {
  const layers: string[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const x = (rnd() * 100).toFixed(1);
    const y = (rnd() * 62).toFixed(1);
    const s = rnd() < 0.15 ? 2 : 1;
    const a = (0.45 + rnd() * 0.55).toFixed(2);
    layers.push(`radial-gradient(${s}px ${s}px at ${x}% ${y}%, rgba(255,255,255,${a}) 99%, transparent 100%)`);
  }
  return layers.join(',');
}

export const BACKGROUNDS: BackgroundPack[] = [
  {
    id: 'throne',
    name: 'Throne Hall',
    credit: 'Photo "Old Hall" by Sergej Majboroda, Poly Haven',
    license: 'CC0 1.0',
    link: 'https://polyhaven.com/a/old_hall',
    thumb: `${img('throne-hall-thumb.jpg')} center/cover`,
    image: `${img('throne-hall.jpg')} center 40%/cover no-repeat`,
    filter: 'blur(3px) brightness(.5) saturate(.85)',
    tint: `${VIGNETTE}, linear-gradient(180deg, rgba(40,22,8,.35), rgba(8,6,14,.55))`,
  },
  {
    id: 'tavern',
    name: 'Tavern Table',
    credit: 'Texture "Wood Table 001" by Dimitrios Savva & Rico Cilliers, Poly Haven',
    license: 'CC0 1.0',
    link: 'https://polyhaven.com/a/wood_table_001',
    thumb: `${img('tavern-oak-thumb.jpg')} center/cover`,
    image: `${img('tavern-oak.jpg')} center/720px repeat`,
    filter: 'brightness(.62) saturate(1.05)',
    tint: `radial-gradient(ellipse 60% 55% at 50% 42%, rgba(255,190,110,.20), rgba(255,170,90,0) 70%), ${VIGNETTE}`,
  },
  {
    id: 'felt',
    name: 'Card Room Felt',
    credit: 'Drawn in code for Overthrow',
    license: 'original art',
    thumb: 'radial-gradient(ellipse at 50% 40%, #2f9464, #0c3424)',
    image: `${NOISE}, radial-gradient(ellipse 80% 75% at 50% 42%, #2a8a5c 0%, #1a6544 45%, #0a2c1e 100%)`,
    tint: VIGNETTE,
  },
  {
    id: 'velvet',
    name: 'Royal Velvet',
    credit: 'Texture "Velour Velvet" by colormass & Rico Cilliers, Poly Haven',
    license: 'CC0 1.0',
    link: 'https://polyhaven.com/a/velour_velvet',
    thumb: `${img('royal-velvet-thumb.jpg')} center/cover`,
    image: `${img('royal-velvet.jpg')} center/640px repeat`,
    filter: 'brightness(.52) saturate(1.1)',
    tint: `radial-gradient(ellipse 55% 50% at 50% 42%, rgba(255,210,140,.16), rgba(0,0,0,0) 70%), ${VIGNETTE}`,
  },
  {
    id: 'ruins',
    name: 'Ruined Keep',
    credit: 'Photo "Bellapais Abbey Ruins" by Jarod Guest & Dimitrios Savva, Poly Haven',
    license: 'CC0 1.0',
    link: 'https://polyhaven.com/a/bellapais_abbey_ruins',
    thumb: `${img('ruined-keep-thumb.jpg')} center/cover`,
    image: `${img('ruined-keep.jpg')} center 35%/cover no-repeat`,
    filter: 'blur(3px) brightness(.48) saturate(.7) hue-rotate(-8deg)',
    tint: `${VIGNETTE}, linear-gradient(180deg, rgba(10,20,40,.35), rgba(5,8,16,.55))`,
  },
  {
    id: 'midnight',
    name: 'Midnight Siege',
    credit: 'Drawn in code for Overthrow',
    license: 'original art',
    thumb: 'radial-gradient(circle at 78% 22%, #fdf6d8 0 6%, transparent 7%), linear-gradient(#0b1638, #1d2c5c 70%, #070a14 71%)',
    image:
      `${castleSkyline()} center bottom/100% 46% no-repeat, ` +
      'radial-gradient(circle at 80% 18%, rgba(255,248,220,1) 0 2.6vmin, rgba(255,240,200,.25) 2.8vmin, rgba(255,240,200,0) 14vmin), ' +
      `${stars()}, ` +
      'linear-gradient(180deg, #060b22 0%, #13214d 55%, #2a3568 78%, #3b3a63 100%)',
    tint: VIGNETTE,
  },
];

export function getBackground(id: string): BackgroundPack {
  return BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0];
}
