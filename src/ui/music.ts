import { soundOn } from './sfx.ts';

/** Background music: one looping track for the whole app, chosen by the current screen. */
export type Track = 'world' | 'duel' | 'shop';
export type ScreenName = 'title' | 'overworld' | 'gym' | 'preduel' | 'duel' | 'rival' | 'pack' | 'shop' | 'collection' | 'deck' | 'save';

/** Which track a screen asks for, or null for silence. `boss` swaps a duel to the shop loop for the rival's decks. */
export function trackFor(name: ScreenName, boss = false): Track | null {
  if (name === 'title' || name === 'save') return null;
  if (boss) return 'shop';
  if (name === 'duel') return 'duel';
  return name === 'shop' ? 'shop' : 'world';
}

let current: Track | null = null;
let el: HTMLAudioElement | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

/** Switches the looping track. Does nothing outside a browser. */
export function music(track: Track | null) {
  current = track;
  if (typeof Audio === 'undefined') return;
  if (!track) { el?.pause(); return; }
  if (!el || !el.src.endsWith(`audio/music-${track}.mp3`)) {
    el?.pause();
    el = new Audio(`audio/music-${track}.mp3`);
    el.loop = true;
    el.volume = 0.35;
  }
  if (soundOn()) void el.play().catch(() => {});
  // The mute switch lives in the Save screen, so poll it rather than wiring a listener into every screen.
  if (!timer) {
    timer = setInterval(() => {
      if (!el) return;
      if (!soundOn()) el.pause();
      else if (current && el.paused) void el.play().catch(() => {});
    }, 700);
  }
}
