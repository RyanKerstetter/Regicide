import { h, type Child } from './dom';
import { icon } from './icons';
import { sfx } from './sfx';

export interface ModalHandle {
  el: HTMLElement;
  body: HTMLElement;
  close(): void;
}

let openCount = 0;

export function openModal(title: string, content: Child, opts: { wide?: boolean; onClose?: () => void } = {}): ModalHandle {
  const body = h('div', { class: 'modal-body' }, content);
  const closeBtn = h('button', { class: 'icon-btn modal-close', 'aria-label': 'Close' }, icon('x'));
  const panel = h(
    'div',
    { class: `modal panel ${opts.wide ? 'wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('header', { class: 'modal-head' }, h('h2', null, title), closeBtn),
    body,
  );
  const backdrop = h('div', { class: 'modal-backdrop' }, panel);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    openCount--;
    document.removeEventListener('keydown', onKey, true);
    backdrop.classList.remove('show');
    setTimeout(() => backdrop.remove(), 250);
    opts.onClose?.();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };
  closeBtn.addEventListener('click', () => {
    sfx.play('click');
    close();
  });
  backdrop.addEventListener('pointerdown', (e) => {
    if (e.target === backdrop) close();
  });
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(backdrop);
  openCount++;
  requestAnimationFrame(() => backdrop.classList.add('show'));
  return { el: panel, body, close };
}

export function isModalOpen(): boolean {
  return openCount > 0;
}

export function confirmDialog(title: string, message: string, confirmLabel = 'Confirm'): Promise<boolean> {
  return new Promise((resolve) => {
    let answered = false;
    const yes = h('button', { class: 'btn btn-primary' }, confirmLabel);
    const no = h('button', { class: 'btn' }, 'Cancel');
    const m = openModal(title, [h('p', { class: 'confirm-text' }, message), h('div', { class: 'row-end' }, no, yes)], {
      onClose: () => {
        if (!answered) resolve(false);
      },
    });
    yes.addEventListener('click', () => {
      answered = true;
      resolve(true);
      m.close();
    });
    no.addEventListener('click', () => m.close());
    setTimeout(() => yes.focus(), 50);
  });
}
