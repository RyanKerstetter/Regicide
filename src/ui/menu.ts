import { CODE_LENGTH, isValidCode, normalizeCode } from '../net/peer';
import { cleanName, MAX_NAME_LENGTH } from '../net/protocol';
import { KEYS } from '../net/storage';
import { getCardPack } from '../packs/cardPacks';
import { settings } from '../settings';
import { h } from './dom';
import { icon } from './icons';
import { sfx } from './sfx';

export interface MenuActions {
  host(name: string): Promise<void>;
  join(code: string, name: string): Promise<void>;
  solo(name: string): void;
  options(): void;
  rules(): void;
  credits(): void;
}

function savedName(): string {
  try {
    return localStorage.getItem(KEYS.name) ?? '';
  } catch {
    return '';
  }
}

function saveName(name: string) {
  try {
    localStorage.setItem(KEYS.name, name);
  } catch {
    /* ignore */
  }
}

const FAN = ['JS', 'QH', 'KC', 'X1', 'AD'];

export class MenuScreen {
  readonly el: HTMLElement;
  private fan: HTMLElement;
  private busy = false;
  private unsub: () => void;
  private error: HTMLElement;
  private nameInput: HTMLInputElement;
  private buttons: HTMLButtonElement[] = [];

  constructor(
    private actions: MenuActions,
    opts: { invite?: string; error?: string } = {},
  ) {
    this.fan = h('div', { class: 'title-fan', 'aria-hidden': 'true' });
    this.renderFan();
    this.unsub = settings.subscribe((_s, changed) => {
      if (changed.includes('cardPack')) this.renderFan();
    });

    this.nameInput = h('input', {
      class: 'input',
      id: 'name-input',
      maxLength: MAX_NAME_LENGTH,
      placeholder: 'Your name',
      autocomplete: 'nickname',
      value: savedName(),
      spellcheck: false,
    });
    this.error = h('div', { class: 'form-error', role: 'alert' }, opts.error ?? '');

    const codeInput = h('input', {
      class: 'input code-input',
      maxLength: CODE_LENGTH,
      placeholder: 'CODE',
      autocapitalize: 'characters',
      spellcheck: false,
      value: opts.invite ?? '',
      'aria-label': 'Room code',
    });
    codeInput.addEventListener('input', () => {
      const pos = codeInput.selectionStart;
      codeInput.value = normalizeCode(codeInput.value);
      if (pos != null) codeInput.setSelectionRange(pos, pos);
    });

    const join = async () => {
      const code = normalizeCode(codeInput.value);
      if (!isValidCode(code)) {
        this.showError(`Room codes are ${CODE_LENGTH} letters, like KXQZ.`);
        codeInput.focus();
        return;
      }
      await this.run('Joining…', () => this.actions.join(code, this.name()));
    };
    codeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void join();
    });

    const hostBtn = h('button', { class: 'btn btn-primary btn-lg', onClick: () => this.run('Opening a room…', () => this.actions.host(this.name())) }, icon('users'), ' Host a game');
    const soloBtn = h('button', { class: 'btn btn-lg', onClick: () => { sfx.play('click'); saveName(this.name()); this.actions.solo(this.name()); } }, icon('crown'), ' Play solo');
    const joinBtn = h('button', { class: 'btn btn-primary', onClick: () => void join() }, 'Join');
    this.buttons = [hostBtn, soloBtn, joinBtn];

    let panelBody: HTMLElement[];
    if (opts.invite) {
      const bigJoin = h('button', { class: 'btn btn-primary btn-lg wide', onClick: () => void join() }, icon('play'), ` Join room ${opts.invite}`);
      this.buttons.push(bigJoin);
      panelBody = [
        h('div', { class: 'invite-banner' }, icon('link'), h('span', null, 'You’ve been invited to room ', h('b', null, opts.invite))),
        h('label', { class: 'field-label', for: 'name-input' }, 'Your name'),
        this.nameInput,
        bigJoin,
        this.error,
        h('div', { class: 'divider' }, h('span', null, 'or')),
        h('div', { class: 'row' }, hostBtn, soloBtn),
      ];
      setTimeout(() => (this.nameInput.value ? bigJoin.focus() : this.nameInput.focus()), 60);
    } else {
      panelBody = [
        h('label', { class: 'field-label', for: 'name-input' }, 'Your name'),
        this.nameInput,
        h('div', { class: 'row' }, hostBtn, soloBtn),
        h('div', { class: 'divider' }, h('span', null, 'or join friends')),
        h('div', { class: 'row join-row' }, codeInput, joinBtn),
        this.error,
      ];
      setTimeout(() => !this.nameInput.value && this.nameInput.focus(), 60);
    }

    this.el = h(
      'div',
      { class: 'screen menu-screen' },
      h(
        'div',
        { class: 'menu-hero' },
        this.fan,
        h('div', { class: 'logo' }, h('h1', null, 'Overthrow'), h('p', { class: 'tagline' }, 'A cooperative card siege for 1–4 players')),
      ),
      h('div', { class: 'menu-panel panel' }, panelBody),
      h(
        'nav',
        { class: 'menu-links' },
        h('button', { class: 'link-btn', onClick: () => this.actions.rules() }, icon('help'), ' How to play'),
        h('button', { class: 'link-btn', onClick: () => this.actions.options() }, icon('gear'), ' Options'),
        h('button', { class: 'link-btn', onClick: () => this.actions.credits() }, icon('star'), ' Credits'),
      ),
    );
  }

  destroy() {
    this.unsub();
    this.el.remove();
  }

  showError(msg: string) {
    this.error.textContent = msg;
    this.error.classList.remove('shake');
    void this.error.offsetWidth;
    this.error.classList.add('shake');
    sfx.play('error');
  }

  private name(): string {
    const n = cleanName(this.nameInput.value);
    if (!this.nameInput.value.trim()) this.nameInput.value = n;
    return n;
  }

  private async run(label: string, fn: () => Promise<void>) {
    if (this.busy) return;
    sfx.play('click');
    saveName(this.name());
    this.busy = true;
    this.error.textContent = '';
    const restore = this.buttons.map((b) => [b, b.innerHTML] as const);
    for (const b of this.buttons) b.disabled = true;
    const spinner = h('div', { class: 'form-status' }, h('span', { class: 'spinner' }), label);
    this.error.before(spinner);
    try {
      await fn();
    } catch (err) {
      this.showError((err as Error).message || 'Something went wrong.');
    } finally {
      this.busy = false;
      spinner.remove();
      for (const [b, html] of restore) {
        b.disabled = false;
        b.innerHTML = html;
      }
    }
  }

  private renderFan() {
    const pack = getCardPack(settings.get().cardPack);
    this.fan.innerHTML = '';
    this.fan.classList.toggle('pixel', !!pack.pixelated);
    FAN.forEach((id, i) => {
      const img = h('img', { alt: '', draggable: false });
      img.src = pack.face(id);
      img.style.setProperty('--i', String(i - (FAN.length - 1) / 2));
      img.style.aspectRatio = `1 / ${pack.aspect}`;
      img.style.borderRadius = `${pack.radius * 100}% / ${(pack.radius / pack.aspect) * 100}%`;
      if (pack.faceBg && pack.faceBg !== 'transparent') img.style.background = pack.faceBg;
      this.fan.appendChild(img);
    });
  }
}
