import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/800.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import './styles/main.css';

import type { ViewFrame } from './game/types';
import { ClientSession } from './net/client';
import { HostSession } from './net/host';
import { isValidCode, normalizeCode } from './net/peer';
import type { RoomInfo } from './net/protocol';
import type { Session } from './net/session';
import { getCardPack, preloadPack } from './packs/cardPacks';
import { settings } from './settings';
import { mountBackground } from './ui/background';
import { h } from './ui/dom';
import { LobbyScreen } from './ui/lobby';
import { MenuScreen } from './ui/menu';
import { confirmDialog } from './ui/modal';
import { openOptions } from './ui/options';
import { openCredits, openRules } from './ui/rules';
import { TableScreen } from './ui/table/table';
import { toast } from './ui/toast';

type Screen = MenuScreen | LobbyScreen | TableScreen | { el: HTMLElement; destroy(): void };

class App {
  private stage: HTMLElement;
  private screen: Screen | null = null;
  private session: Session | null = null;
  private unsubs: (() => void)[] = [];

  constructor(root: HTMLElement) {
    this.stage = h('div', { class: 'stage' });
    root.appendChild(this.stage);
    mountBackground(root);
    preloadPack(getCardPack(settings.get().cardPack));
  }

  async boot() {
    const params = new URLSearchParams(location.search);
    const room = normalizeCode(params.get('room') ?? '');
    const savedHost = HostSession.saved();
    const savedClient = ClientSession.saved();

    if (params.has('solo') && savedHost?.offline && savedHost.game && !savedHost.game.result) {
      const s = await HostSession.resume(savedHost);
      this.attach(s);
      this.showTable();
      return;
    }
    if (room && savedHost && !savedHost.offline && savedHost.code === room) {
      this.showLoading('Reopening your room…');
      try {
        const s = await HostSession.resume(savedHost);
        this.attach(s);
        this.routeForRoom(s.room!);
        return;
      } catch (err) {
        this.showMenu({ error: `Could not reopen room ${room}: ${(err as Error).message}` });
        return;
      }
    }
    if (room && savedClient && savedClient.code === room) {
      this.showLoading(`Rejoining room ${room}…`);
      try {
        const s = await ClientSession.join(room, savedClient.name);
        this.attach(s);
        this.routeForRoom(s.room!);
        return;
      } catch (err) {
        this.showMenu({ invite: room, error: (err as Error).message });
        return;
      }
    }
    this.showMenu({ invite: isValidCode(room) ? room : undefined });
  }

  // ---------------------------------------------------------------------------
  // Screens
  // ---------------------------------------------------------------------------

  private setScreen(next: Screen) {
    const prev = this.screen;
    this.screen = next;
    if (next instanceof TableScreen) next.mount(this.stage);
    else this.stage.appendChild(next.el);
    next.el.classList.add('enter');
    requestAnimationFrame(() => requestAnimationFrame(() => next.el.classList.remove('enter')));
    if (prev) {
      prev.el.classList.add('leave');
      const p = prev;
      setTimeout(() => p.destroy(), 320);
    }
  }

  private showLoading(text: string) {
    const el = h('div', { class: 'screen loading-screen' }, h('div', { class: 'panel loading' }, h('span', { class: 'spinner' }), text));
    this.setScreen({ el, destroy: () => el.remove() });
  }

  private showMenu(opts: { invite?: string; error?: string } = {}) {
    this.setUrl(opts.invite ? `?room=${opts.invite}` : '');
    this.setScreen(
      new MenuScreen(
        {
          host: async (name) => {
            const s = await HostSession.host(name);
            this.attach(s);
            this.routeForRoom(s.room ?? fakeRoom(s));
          },
          join: async (code, name) => {
            const s = await ClientSession.join(code, name);
            this.attach(s);
            this.routeForRoom(s.room!);
          },
          solo: (name) => {
            const s = HostSession.solo(name);
            this.attach(s);
            this.showTable();
            s.start();
          },
          options: openOptions,
          rules: openRules,
          credits: openCredits,
        },
        opts,
      ),
    );
  }

  private showLobby() {
    if (this.screen instanceof LobbyScreen) return;
    const s = this.session!;
    this.setScreen(new LobbyScreen(s, { leave: () => this.leave(), options: openOptions, rules: openRules }));
  }

  private showTable() {
    if (this.screen instanceof TableScreen) return;
    this.setScreen(new TableScreen(this.session!, { leave: () => this.leave(), openOptions, openRules }));
  }

  private routeForRoom(room: RoomInfo) {
    if (room.offline) this.setUrl('?solo');
    else this.setUrl(`?room=${room.code}`);
    if (room.status === 'playing' || room.offline) this.showTable();
    else this.showLobby();
    if (this.screen instanceof LobbyScreen) this.screen.update(room);
    if (this.screen instanceof TableScreen) this.screen.setRoom(room);
  }

  // ---------------------------------------------------------------------------
  // Session wiring
  // ---------------------------------------------------------------------------

  private attach(s: Session) {
    this.detach();
    this.session = s;
    this.unsubs.push(
      s.on('room', (room) => this.routeForRoom(room)),
      s.on('frames', (frames: ViewFrame[], reset: boolean) => {
        if (!(this.screen instanceof TableScreen)) this.showTable();
        (this.screen as TableScreen).pushFrames(frames, reset);
      }),
      s.on('notice', (msg) => toast(msg, 'error')),
      s.on('ended', (reason) => {
        this.detach();
        toast(reason, 'info', 5000);
        this.showMenu({ error: reason });
      }),
    );
  }

  private detach() {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.session = null;
  }

  private async leave() {
    const s = this.session;
    if (!s) return this.showMenu();
    const inGame = this.screen instanceof TableScreen && s.lastFrame && !s.lastFrame.view.result;
    const msg = s.isHost && !s.room?.offline
      ? 'You are the host. Leaving closes the room for everyone.'
      : inGame
        ? 'Leave this game? Your seat will be kept for a while in case you come back.'
        : 'Leave this room?';
    if (s.room?.offline && !inGame) {
      s.leave();
      this.detach();
      this.showMenu();
      return;
    }
    if (!(await confirmDialog('Leave?', msg, 'Leave'))) return;
    s.leave();
    this.detach();
    this.showMenu();
  }

  private setUrl(search: string) {
    const url = new URL(location.href);
    url.search = search;
    url.hash = '';
    if (url.toString() !== location.href) history.replaceState(null, '', url);
  }
}

function fakeRoom(s: Session): RoomInfo {
  return { code: s.code, hostId: s.me, status: 'lobby', players: [], offline: false };
}

const root = document.getElementById('app')!;
const app = new App(root);
void app.boot();
