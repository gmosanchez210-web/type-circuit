import { expect, it } from 'vitest';
import { board, cards, ctxOf, hit, mon, texts, trainer } from '../testkit.ts';

const stripper = mon('stripper', { attacks: [{ name: 'hit', cost: [], damage: 10, text: '', effects: [{ op: 'discard_tools', target: 'foeAll' }] }] });
const picker = mon('picker', { attacks: [{ name: 'hit', cost: [], damage: 10, text: '', effects: [{ op: 'discard_tools' }] }] });
const groom = mon('groom', { attacks: [{ name: 'hit', cost: [], damage: 10, text: '', effects: [{ op: 'discard_tools', target: 'selfAll' }] }] });
const ctx = ctxOf([stripper, picker, groom, trainer('vest', 'tool')]);

it('discard_tools: sends every piece of their gear to the discard pile', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'stripper' } }, { active: { card: 'dummy', tool: 'vest' }, bench: [{ card: 'dummy', tool: 'vest' }, { card: 'dummy' }] }));
  expect(after.players[1].active!.tool).toBe(null);
  expect(after.players[1].bench[0].tool).toBe(null);
  expect(cards(after.players[1].discard)).toEqual(['vest', 'vest']);
});

it('discard_tools: the plain version only strips the Active creature, and bare hands say so', () => {
  const one = hit(ctx, board(ctx, { active: { card: 'picker' } }, { active: { card: 'dummy', tool: 'vest' }, bench: [{ card: 'dummy', tool: 'vest' }] }));
  expect(one.players[1].active!.tool).toBe(null);
  expect(one.players[1].bench[0].tool).not.toBe(null);
  const bare = hit(ctx, board(ctx, { active: { card: 'picker' } }, { active: { card: 'dummy' } }));
  expect(texts(bare)).toContain('No Tools to discard.');
});

it('discard_tools: selfAll strips your own side too', () => {
  const after = hit(ctx, board(ctx, { active: { card: 'groom', tool: 'vest' }, bench: [{ card: 'dummy', tool: 'vest' }] }, { active: { card: 'dummy' } }));
  expect(after.players[0].active!.tool).toBe(null);
  expect(after.players[0].bench[0].tool).toBe(null);
  expect(cards(after.players[0].discard)).toEqual(['vest', 'vest']);
});
