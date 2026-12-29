import { expect, it } from 'vitest';
import { registry } from '../src/engine/index.ts';
import { audit } from './import-tcg-audit.ts';

const { findings, cards } = audit();
it('the importer never turns a seed text into different effects', () => {
  expect(findings.filter((f) => f.result === 'wrong')).toEqual([]);
  expect(findings.filter((f) => f.result === 'mapped').length).toBeGreaterThan(80);
});
it('the seed set is 172 cards and uses every op', () => {
  expect(cards).toHaveLength(172);
  const used = new Set(findings.flatMap((f) => f.ops));
  expect(Object.keys(registry).filter((op) => !used.has(op))).toEqual([]);
});
