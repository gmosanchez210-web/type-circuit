import { expect, it } from 'vitest';
import { packSound, setSound, sfx, soundOn } from './sfx.ts';

it('sound is on outside a browser and switching it never throws', () => {
  expect(soundOn()).toBe(true);
  setSound(false);
  expect(soundOn()).toBe(true);
  sfx('coins');
});

it('the pack reveal knows which step gets which cue', () => {
  expect(packSound('charge')).toBe('charge');
  expect(packSound('turn')).toBe('rarity');
  expect(packSound('rest')).toBe(null);
  expect(packSound('no')).toBe(null);
});
