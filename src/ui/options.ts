import { BACKGROUNDS } from '../packs/backgrounds';
import { CARD_PACKS, preloadPack } from '../packs/cardPacks';
import { settings, type Speed } from '../settings';
import { h } from './dom';
import { icon } from './icons';
import { openModal } from './modal';
import { sfx } from './sfx';

const SAMPLE = ['KH', 'QS', '7D', 'AC'];

export function openOptions() {
  const s = settings.get();

  const packGrid = h('div', { class: 'pack-grid' });
  const renderPacks = () => {
    packGrid.innerHTML = '';
    for (const pack of CARD_PACKS) {
      const fan = h('div', { class: `pack-fan ${pack.pixelated ? 'pixel' : ''}` });
      const imgs = [...SAMPLE.map((id) => pack.face(id)), pack.back()];
      imgs.forEach((src, i) => {
        const img = h('img', { alt: '', draggable: false, loading: 'lazy' });
        img.src = src;
        img.style.setProperty('--i', String(i - (imgs.length - 1) / 2));
        img.style.aspectRatio = `1 / ${pack.aspect}`;
        img.style.borderRadius = `${pack.radius * 100}% / ${(pack.radius / pack.aspect) * 100}%`;
        if (pack.faceBg && pack.faceBg !== 'transparent') img.style.background = pack.faceBg;
        fan.appendChild(img);
      });
      const selected = settings.get().cardPack === pack.id;
      const tile = h(
        'button',
        {
          class: `pack-tile ${selected ? 'selected' : ''}`,
          'aria-pressed': selected ? 'true' : 'false',
          onClick: () => {
            sfx.play('card');
            preloadPack(pack);
            settings.set({ cardPack: pack.id });
            renderPacks();
          },
        },
        fan,
        h('div', { class: 'tile-name' }, pack.name, selected ? icon('check', 'tile-check') : null),
        h('div', { class: 'tile-blurb' }, pack.blurb),
        h('div', { class: 'tile-credit' }, `${pack.credit} · ${pack.license}`),
      );
      packGrid.appendChild(tile);
    }
  };
  renderPacks();

  const bgGrid = h('div', { class: 'bg-grid' });
  const renderBgs = () => {
    bgGrid.innerHTML = '';
    for (const bg of BACKGROUNDS) {
      const selected = settings.get().background === bg.id;
      const thumb = h('div', { class: 'bg-thumb' });
      thumb.style.background = bg.thumb;
      bgGrid.appendChild(
        h(
          'button',
          {
            class: `bg-tile ${selected ? 'selected' : ''}`,
            'aria-pressed': selected ? 'true' : 'false',
            title: `${bg.credit} (${bg.license})`,
            onClick: () => {
              sfx.play('click');
              settings.set({ background: bg.id });
              renderBgs();
            },
          },
          thumb,
          h('div', { class: 'tile-name' }, bg.name, selected ? icon('check', 'tile-check') : null),
        ),
      );
    }
  };
  renderBgs();

  const speedSeg = h('div', { class: 'segmented', role: 'radiogroup' });
  const renderSpeed = () => {
    speedSeg.innerHTML = '';
    (['slow', 'normal', 'fast'] as Speed[]).forEach((sp) => {
      const on = settings.get().speed === sp;
      speedSeg.appendChild(
        h(
          'button',
          {
            class: on ? 'on' : '',
            role: 'radio',
            'aria-checked': on ? 'true' : 'false',
            onClick: () => {
              settings.set({ speed: sp });
              sfx.play('click');
              renderSpeed();
            },
          },
          sp[0].toUpperCase() + sp.slice(1),
        ),
      );
    });
  };
  renderSpeed();

  const volume = h('input', {
    type: 'range',
    min: '0',
    max: '1',
    step: '0.05',
    value: String(s.volume),
    'aria-label': 'Sound volume',
    onInput: (e: Event) => settings.set({ volume: Number((e.target as HTMLInputElement).value), muted: false }),
    onChange: () => sfx.play('hit'),
  });

  const toggle = (label: string, key: 'sortHand' | 'reduceMotion' | 'muted', hint: string) => {
    const input = h('input', {
      type: 'checkbox',
      checked: settings.get()[key],
      onChange: (e: Event) => settings.set({ [key]: (e.target as HTMLInputElement).checked }),
    });
    return h('label', { class: 'toggle' }, input, h('span', { class: 'switch' }), h('span', null, h('b', null, label), h('small', null, hint)));
  };

  openModal(
    'Options',
    [
      h('section', { class: 'opt-section' }, h('h3', null, 'Card style'), packGrid),
      h('section', { class: 'opt-section' }, h('h3', null, 'Table background'), bgGrid),
      h(
        'section',
        { class: 'opt-section opt-row' },
        h('div', null, h('h3', null, 'Animation speed'), speedSeg),
        h('div', null, h('h3', null, 'Sound volume'), h('div', { class: 'volume' }, icon('sound'), volume)),
      ),
      h(
        'section',
        { class: 'opt-section toggles' },
        toggle('Sort my hand', 'sortHand', 'Group cards by suit and value'),
        toggle('Reduce motion', 'reduceMotion', 'Shorter, calmer animations'),
        toggle('Mute sounds', 'muted', 'Silence all sound effects'),
      ),
    ],
    { wide: true },
  );
}
