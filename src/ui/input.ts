/** Keyboard and on-screen pad feed the same eight buttons. */
import { useEffect, useRef } from 'react';

export type Key = 'up' | 'down' | 'left' | 'right' | 'a' | 'b';
const MAP: Record<string, Key> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right',
  z: 'a', Enter: 'a', ' ': 'a', x: 'b', Escape: 'b', Backspace: 'b',
};
type Handler = (key: Key) => void;
const listeners: Handler[] = [];
export const held = new Set<Key>();

/** Only the most recently mounted handler receives presses, so a dialog covers what is under it. */
export const press = (key: Key) => listeners[listeners.length - 1]?.(key);

export function installKeyboard(): () => void {
  const down = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = MAP[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!key) return;
    if (target.tagName === 'INPUT' && e.key !== 'Escape') return;
    // A focused button handles its own confirm key.
    if (key === 'a' && target.tagName === 'BUTTON') { if (e.key !== 'Enter' && e.key !== ' ') target.click(); return; }
    e.preventDefault();
    held.add(key);
    if (!e.repeat) press(key);
  };
  const up = (e: KeyboardEvent) => { const key = MAP[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (key) held.delete(key); };
  const clear = () => held.clear();
  addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', clear);
  return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', clear); };
}

export function useKeys(handler: Handler, active = true) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const h: Handler = (k) => ref.current(k);
    listeners.push(h);
    return () => { listeners.splice(listeners.indexOf(h), 1); };
  }, [active]);
}
