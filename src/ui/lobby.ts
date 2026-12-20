import { SETUP } from '../game/engine';
import type { RoomInfo } from '../net/protocol';
import type { Session } from '../net/session';
import { copyText, h, playerColor } from './dom';
import { icon } from './icons';
import { sfx } from './sfx';
import { toast } from './toast';

export interface LobbyActions {
  leave(): void;
  options(): void;
  rules(): void;
}

export class LobbyScreen {
  readonly el: HTMLElement;
  private list: HTMLElement;
  private setup: HTMLElement;
  private footer: HTMLElement;
  private known = new Set<string>();

  constructor(
    private session: Session,
    private actions: LobbyActions,
  ) {
    const code = session.code;
    const letters = h('div', { class: 'code-letters', 'aria-label': `Room code ${code}` }, [...code].map((c) => h('span', null, c)));
    const copyCode = h('button', { class: 'btn btn-sm', onClick: async () => this.copied(await copyText(code), 'Room code copied') }, icon('copy'), ' Copy code');
    const copyLink = h('button', { class: 'btn btn-sm btn-primary', onClick: async () => this.copied(await copyText(session.inviteUrl()), 'Invite link copied') }, icon('link'), ' Copy invite link');
    this.list = h('ul', { class: 'player-list' });
    this.setup = h('div', { class: 'setup-note' });
    this.footer = h('div', { class: 'lobby-footer' });

    this.el = h(
      'div',
      { class: 'screen lobby-screen' },
      h(
        'div',
        { class: 'lobby panel' },
        h(
          'header',
          { class: 'lobby-head' },
          h('div', null, h('div', { class: 'eyebrow' }, 'Room code'), letters),
          h(
            'div',
            { class: 'lobby-tools' },
            h('button', { class: 'icon-btn', title: 'How to play', 'aria-label': 'How to play', onClick: () => this.actions.rules() }, icon('help')),
            h('button', { class: 'icon-btn', title: 'Options', 'aria-label': 'Options', onClick: () => this.actions.options() }, icon('gear')),
          ),
        ),
        h('div', { class: 'share-row' }, copyCode, copyLink),
        h('p', { class: 'share-hint' }, 'Friends can enter the code on the main menu, or just open the link in your address bar.'),
        h('h3', { class: 'section-title' }, 'Players'),
        this.list,
        this.setup,
        this.footer,
      ),
    );
    if (session.room) this.update(session.room);
  }

  destroy() {
    this.el.remove();
  }

  private copied(ok: boolean, msg: string) {
    sfx.play('click');
    toast(ok ? msg : 'Could not copy. Select and copy it manually.', ok ? 'success' : 'error');
  }

  update(room: RoomInfo) {
    const me = this.session.me;
    const isHost = this.session.isHost;
    this.list.innerHTML = '';
    for (const p of room.players) {
      if (!this.known.has(p.id)) {
        if (this.known.size > 0) sfx.play('join');
        this.known.add(p.id);
      }
      const avatar = h('div', { class: 'avatar' }, p.name.slice(0, 1).toUpperCase());
      const li = h(
        'li',
        { class: `player-row ${p.connected ? '' : 'offline'} ${p.id === me ? 'me' : ''}` },
        avatar,
        h(
          'div',
          { class: 'player-name' },
          p.name,
          p.isHost ? h('span', { class: 'tag host' }, icon('crown'), ' Host') : null,
          p.id === me ? h('span', { class: 'tag you' }, 'You') : null,
          !p.connected ? h('span', { class: 'tag warn' }, 'Reconnecting…') : null,
        ),
        isHost && !p.isHost
          ? h('button', { class: 'icon-btn kick', title: `Remove ${p.name}`, 'aria-label': `Remove ${p.name}`, onClick: () => this.session.kick(p.id) }, icon('x'))
          : null,
      );
      li.style.setProperty('--pc', playerColor(p.color));
      this.list.appendChild(li);
    }
    for (let i = room.players.length; i < 4; i++) {
      this.list.appendChild(h('li', { class: 'player-row empty' }, h('div', { class: 'avatar' }, '?'), h('div', { class: 'player-name' }, 'Open seat')));
    }
    const n = room.players.length;
    const setup = SETUP[n];
    this.setup.innerHTML = '';
    this.setup.append(
      icon('users'),
      h(
        'span',
        null,
        `${n} player${n === 1 ? '' : 's'}: ${setup.hand}-card hands, `,
        n === 1 ? '2 Joker powers' : setup.jesters === 0 ? 'no Jokers in the deck' : `${setup.jesters} Joker${setup.jesters > 1 ? 's' : ''} in the deck`,
        '.',
      ),
    );
    this.footer.innerHTML = '';
    const leave = h('button', { class: 'btn btn-ghost', onClick: () => this.actions.leave() }, icon('door'), ' Leave');
    if (isHost) {
      const start = h(
        'button',
        { class: 'btn btn-primary btn-lg', onClick: () => { sfx.play('click'); this.session.start(); } },
        icon('play'),
        n === 1 ? ' Start solo' : ` Start game (${n})`,
      );
      this.footer.append(leave, start);
    } else {
      this.footer.append(leave, h('div', { class: 'waiting-note' }, h('span', { class: 'spinner' }), 'Waiting for the host to start…'));
    }
  }
}
