/** The work queue: runs effects and turn structure until the duel needs a decision or ends. */
import { registry } from './effects/index.ts';
import { Fx, ask, newCreature, say, who } from './fx.ts';
import { attackDamage, cardOf, find, inPlay, isBasic, maxHp, other, playable, prizeValue } from './queries.ts';
import { flip } from './rng.ts';
import type { Creature, Ctx, Frame, GameState, PlayerId, StepName, WinReason } from './types.ts';

type Step = Extract<Frame, { t: 'step' }>;
export const step = (name: StepName, player: PlayerId, to?: number): Step =>
  ({ t: 'step', name, player, ...(to === undefined ? {} : { to }) });

export function finish(s: GameState, winner: PlayerId | 'draw', reason: WinReason) {
  s.phase = 'over';
  s.winner = winner;
  s.winReason = reason;
  s.queue = [];
  s.prompt = null;
  s.attack = null;
  say(s, null, winner === 'draw' ? 'The duel is a draw.' : `${who(winner)} won the duel.`, 'win');
}

/** Clears what does not survive leaving the active spot or evolving. */
export function settle(c: Creature) {
  c.statuses = [];
  c.timed = [];
}

/** Queues abilities of `c` that react to an event, or announce themselves on entry. */
export function trigger(ctx: Ctx, s: GameState, c: Creature, player: PlayerId, on: 'play' | 'evolve' | 'damaged') {
  const card = cardOf(ctx, c);
  s.queue.unshift(...card.abilities.flatMap((a) => a.effects)
    .filter((e) => (e.op === 'triggeredAbility' && e.on === on) || (e.op === 'passiveAbility' && on !== 'damaged'))
    .map((effect): Frame => ({ t: 'fx', effect, src: { player, uid: c.uid, card: card.id, kind: 'ability' } })));
}

function knockOuts(ctx: Ctx, s: GameState) {
  // Removing one creature can drop another's max HP, so repeat until stable.
  for (let again = true; again;) {
    again = false;
    for (const p of [other(s.current), s.current]) {
      for (const c of inPlay(s, p).filter((x) => x.damage >= maxHp(ctx, s, x, p))) {
        again = true;
        const me = s.players[p];
        const prizes = s.players[other(p)].prizes.splice(0, prizeValue(ctx, s, c, p));
        me.discard.push(...c.stack, ...c.energy, ...(c.tool ? [c.tool] : []));
        if (me.active === c) me.active = null;
        me.bench = me.bench.filter((x) => x !== c);
        s.players[other(p)].hand.push(...prizes);
        say(s, p, `${cardOf(ctx, c).name} is knocked out.`, 'ko');
        say(s, other(p), `${who(other(p))} took ${prizes.length} prize${prizes.length === 1 ? '' : 's'}.`);
      }
    }
  }
  const reasons = ([0, 1] as const).map((p): WinReason[] => [
    ...(s.players[p].prizes.length === 0 ? ['prizes' as const] : []),
    ...(inPlay(s, other(p)).length === 0 ? ['no-creatures' as const] : []),
  ]);
  const [a, b] = reasons;
  if (a.length || b.length) {
    if (a.length === b.length) return finish(s, 'draw', 'both');
    const w: PlayerId = a.length > b.length ? 0 : 1;
    return finish(s, w, reasons[w][0]);
  }
  s.queue.unshift(...[other(s.current), s.current].filter((p) => !s.players[p].active).map((p) => step('promote', p)));
}

function betweenTurns(ctx: Ctx, s: GameState, ending: PlayerId) {
  for (const p of [ending, other(ending)]) {
    const c = s.players[p].active;
    if (!c) continue;
    const name = cardOf(ctx, c).name;
    const drop = (status: string) => { c.statuses = c.statuses.filter((x) => x !== status); };
    if (c.statuses.includes('poisoned')) {
      c.damage += ctx.rules.poisonDamage;
      say(s, p, `${name} takes ${ctx.rules.poisonDamage} from poison.`, 'hit');
    }
    if (c.statuses.includes('burned')) {
      c.damage += ctx.rules.burnDamage;
      say(s, p, `${name} takes ${ctx.rules.burnDamage} from its burn.`, 'hit');
      if (flip(s)) { drop('burned'); say(s, p, `${name}'s burn is out.`); }
    }
    if (c.statuses.includes('asleep')) {
      if (flip(s)) { drop('asleep'); say(s, p, `${name} woke up.`); } else say(s, p, `${name} is still asleep.`);
    }
    if (p === ending && c.statuses.includes('paralyzed')) { drop('paralyzed'); say(s, p, `${name} can move again.`); }
  }
}

function runStep(ctx: Ctx, s: GameState, f: Step) {
  const me = s.players[f.player];
  const basics = () => me.hand.filter((i) => isBasic(ctx.cards[i.card]) && playable(ctx, i.card)).map((i) => i.uid);
  const place = (uid: number) => {
    const inst = me.hand.find((i) => i.uid === uid)!;
    me.hand = me.hand.filter((i) => i !== inst);
    return newCreature(inst, 0);
  };
  switch (f.name) {
    case 'setupActive': {
      const picks = ask(s, f, f.player, 'setup-active', 'Choose your active creature', basics(), 1, 1);
      if (picks) me.active = place(picks[0]);
      return;
    }
    case 'setupBench': {
      const picks = ask(s, f, f.player, 'setup-bench', 'Choose creatures for your bench', basics(), 0, ctx.rules.bench);
      if (picks) me.bench = picks.map(place);
      return;
    }
    case 'prizes':
      for (const p of s.players) p.prizes = p.deck.splice(0, ctx.rules.prizes);
      s.phase = 'main';
      return;
    case 'startTurn': {
      s.turn++;
      s.current = f.player;
      s.attack = null;
      Object.assign(me, { energyPlayed: false, supporterPlayed: false, retreated: false });
      for (const c of [...inPlay(s, 0), ...inPlay(s, 1)]) c.timed = c.timed.filter((t) => t.until >= s.turn);
      say(s, f.player, `Turn ${s.turn}: ${who(f.player)}`, 'turn');
      const card = me.deck.shift();
      if (!card) return finish(s, other(f.player), 'deck-out');
      me.hand.push(card);
      return;
    }
    case 'dealAttack': {
      const atk = s.attack && find(s, s.attack.uid);
      const def = s.players[other(f.player)].active;
      if (!atk || !def) return;
      const r = attackDamage(ctx, s, s.attack!.damage, atk, { c: def, p: other(f.player) }, !!s.attack!.pierce);
      if (s.attack!.damage <= 0) return;
      def.damage += r.damage;
      const notes = [r.weak && 'weakness', r.resisted && 'resistance'].filter(Boolean).join(', ');
      say(s, f.player, `${cardOf(ctx, def).name} takes ${r.damage}${notes ? ` (${notes})` : ''}.`, 'hit');
      if (r.damage > 0) trigger(ctx, s, def, other(f.player), 'damaged');
      return;
    }
    case 'checkKO':
      return knockOuts(ctx, s);
    case 'promote': {
      const picks = ask(s, f, f.player, 'promote', 'Choose a new active creature', me.bench.map((c) => c.uid), 1, 1);
      if (!picks) return;
      s.queue.unshift(step('switch', f.player, picks[0]));
      return;
    }
    case 'switch': {
      const next = me.bench.find((c) => c.uid === f.to)!;
      me.bench = me.bench.filter((c) => c !== next);
      if (me.active) { settle(me.active); me.bench.push(me.active); }
      me.active = next;
      say(s, f.player, `${cardOf(ctx, next).name} steps up.`);
      return;
    }
    case 'endTurn':
      betweenTurns(ctx, s, f.player);
      s.queue.unshift(step('checkKO', f.player), step('startTurn', other(f.player)));
  }
}

export function run(ctx: Ctx, s: GameState) {
  while (s.queue.length && !s.prompt && s.phase !== 'over') {
    const f = s.queue.shift()!;
    if (f.t === 'step') { runStep(ctx, s, f); continue; }
    const { op, ...params } = f.effect;
    // Review blocks unknown ops before they get here. If one slips through, stop loudly.
    const def = registry[op];
    if (!def) throw new Error(`Unreviewed op reached the queue: ${op}`);
    def.apply(new Fx(ctx, s, f.src, f), def.params.parse(params));
  }
}
