/** Arrow-key movement between whatever buttons are on screen, by position. */
import type { Key } from '../input.ts';

const live = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')].filter((b) => b.offsetParent !== null);

export function focusFirst(root: HTMLElement | null, prefer?: string) {
  if (!root) return;
  const list = live(root);
  (list.find((b) => prefer && b.matches(prefer)) ?? list[0])?.focus({ preventScroll: true });
}

export function moveFocus(root: HTMLElement | null, key: Key) {
  if (!root) return;
  const list = live(root);
  const from = list.find((b) => b === document.activeElement);
  if (!from) return focusFirst(root, '[data-first]');
  const mid = (b: HTMLElement) => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; };
  const a = mid(from);
  const horizontal = key === 'left' || key === 'right';
  const sign = key === 'right' || key === 'down' ? 1 : -1;
  let best: HTMLButtonElement | null = null;
  let bestCost = Infinity;
  for (const b of list) {
    if (b === from) continue;
    const m = mid(b);
    const along = (horizontal ? m.x - a.x : m.y - a.y) * sign;
    const across = Math.abs(horizontal ? m.y - a.y : m.x - a.x);
    // Ignore neighbours that merely sit a few pixels off, such as a raised card in the same row.
    const near = (horizontal ? a.w + m.w : a.h + m.h) / 4;
    if (along <= 1 || (along <= near && across > along)) continue;
    const cost = along + across * (horizontal ? 3 : 1.6);
    if (cost < bestCost) { best = b; bestCost = cost; }
  }
  best?.focus({ preventScroll: true });
  best?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
