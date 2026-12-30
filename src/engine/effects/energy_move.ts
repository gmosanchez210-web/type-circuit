import { z } from 'zod';
import { RESOLVING, defineEffect } from './def.ts';
import { count } from './shared.ts';

/** Moves Energy off this creature onto a benched ally. */
export default defineEffect({
  name: 'energy_move',
  params: z.strictObject({ count: count.default(1) }),
  where: RESOLVING,
  apply(fx, { count }) {
    const self = fx.self();
    const bench = fx.me().bench;
    const n = Math.min(count, self?.energy.length ?? 0);
    if (!self || !n || !bench.length) return fx.log('No Energy to move.');
    const picks = fx.ask('attach', `Move ${n} Energy to which benched creature?`, bench.map((c) => c.uid), 1, 1);
    if (!picks) return;
    const to = bench.find((c) => c.uid === picks[0])!;
    const moved = self.energy.splice(self.energy.length - n, n);
    to.energy.push(...moved);
    fx.log(`${fx.name(self)} moves ${moved.length} Energy to ${fx.name(to)}.`);
  },
});
