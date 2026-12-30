import { expect, it } from 'vitest';
import { music, trackFor } from './music.ts';

it('each screen gets its track, or silence', () => {
  expect(trackFor('duel')).toBe('duel');
  expect(trackFor('overworld')).toBe('world');
  expect(trackFor('shop')).toBe('shop');
  expect(trackFor('rival')).toBe('world');
  expect(trackFor('duel', true)).toBe('shop');
  expect(trackFor('title')).toBe(null);
  expect(trackFor('save')).toBe(null);
});

it('music does nothing outside a browser', () => {
  expect(() => { music('world'); music('duel'); music(null); }).not.toThrow();
});
