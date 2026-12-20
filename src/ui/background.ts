import { getBackground } from '../packs/backgrounds';
import { settings } from '../settings';
import { h } from './dom';

/** Full-screen background made of an image layer and a tint layer; cross-fades between packs. */
export function mountBackground(root: HTMLElement) {
  const wrap = h('div', { class: 'bg' });
  root.prepend(wrap);
  let current: HTMLElement | null = null;

  const apply = (id: string) => {
    const pack = getBackground(id);
    const image = h('div', { class: 'bg-image' });
    image.style.background = pack.image;
    if (pack.filter) image.style.filter = pack.filter;
    const tint = h('div', { class: 'bg-tint' });
    tint.style.background = pack.tint;
    const layer = h('div', { class: 'bg-layer' }, image, tint);
    wrap.appendChild(layer);
    const prev = current;
    current = layer;
    requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add('show')));
    if (prev) setTimeout(() => prev.remove(), 900);
  };

  apply(settings.get().background);
  settings.subscribe((s, changed) => {
    if (changed.includes('background')) apply(s.background);
  });
}
