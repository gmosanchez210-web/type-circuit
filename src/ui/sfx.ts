/** Game sounds: one small cache, a mute switch in storage, and silence when either is missing. */
export type Cue = 'pack-tear' | 'card-flip' | 'charge' | 'rarity' | 'coins' | 'hit' | 'ko' | 'heal' | 'seal' | 'save' | 'win' | 'lose';
const MUTE_KEY = 'type-circuit.sound';
const cache = new Map<string, HTMLAudioElement>();

export function soundOn(): boolean {
  try { return localStorage.getItem(MUTE_KEY) !== 'off'; } catch { return true; }
}
export function setSound(on: boolean) {
  try { localStorage.setItem(MUTE_KEY, on ? 'on' : 'off'); } catch { /* storage is blocked */ }
}
/** Plays public/audio/sfx-<cue>.mp3. Silent when sound is off, the clip is missing, or audio is unavailable. */
export function sfx(cue: Cue) {
  if (!soundOn() || typeof Audio === 'undefined') return;
  try {
    let el = cache.get(cue);
    if (!el) { el = new Audio(`audio/sfx-${cue}.mp3`); cache.set(cue, el); }
    const voice = el.cloneNode(true) as HTMLAudioElement;
    voice.volume = 0.55;
    void voice.play().catch(() => {});
  } catch { /* the browser refused to play */ }
}
/** The cue for a pack step, or null when that step is quiet. */
export function packSound(spot: string): Cue | null {
  if (spot === 'charge') return 'charge';
  if (spot === 'turn') return 'rarity';
  return null;
}
