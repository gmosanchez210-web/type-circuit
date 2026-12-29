import { memo, useEffect, useMemo, useRef, type MouseEvent, type ReactNode } from 'react';
import { art, overworld } from '../content.ts';
import { held, useKeys, type Key } from '../input.ts';
import './world.css';

export type Facing = 'up' | 'down' | 'left' | 'right';
export interface Place { x: number; y: number; facing: Facing }
const TILE = 16, VIEW_W = 240, VIEW_H = 160;
const STEP_MS = 140;
/** A short tap turns in place; holding past this walks. */
const TURN_MS = 80;
const DELTA: Record<Facing, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const isFacing = (k: Key): k is Facing => k in DELTA;
const DIRS = Object.keys(DELTA) as Facing[];

const Land = memo(function Land({ rows }: { rows: string[] }) {
  return <>{rows.flatMap((row, y) => [...row].map((ch, x) =>
    <img key={`${x},${y}`} src={art(overworld.legend[ch].art)} width={TILE} height={TILE} alt="" draggable={false} style={{ left: x * TILE, top: y * TILE }} />))}</>;
});

export interface TileMapProps {
  rows: string[];
  start: Place;
  /** False while something covers the map. */
  active: boolean;
  /** Extra solid tiles, such as people. */
  solid?(x: number, y: number): boolean;
  /** Called on arrival at a tile. */
  onStep?(at: Place): void;
  /** A was pressed facing this tile, or it was tapped. */
  onInteract(x: number, y: number): void;
  /** Walked into something solid. Fires once per press. */
  onBump?(x: number, y: number): void;
  onMenu(): void;
  /** Placed in map pixels. */
  children?: ReactNode;
  label: string;
}

export function TileMap(props: TileMapProps) {
  const { rows, start, active, children, label } = props;
  const land = useRef<HTMLDivElement>(null);
  const walker = useRef<HTMLImageElement>(null);
  const live = useRef(props);
  live.current = props;
  const sprites = useMemo(() => Object.fromEntries(DIRS.map((f) => [f, art(overworld.player[f])])) as Record<Facing, string>, []);
  const me = useRef({ ...start, dx: 0, dy: 0, since: -1, turnedAt: -1000, bumped: false, path: [] as Facing[], poke: false, reach: null as null | [number, number] });

  const blocked = (x: number, y: number) => {
    const ch = rows[y]?.[x];
    return ch === undefined || overworld.legend[ch].solid || !!live.current.solid?.(x, y);
  };
  const ahead = (): [number, number] => { const [dx, dy] = DELTA[me.current.facing]; return [me.current.x + dx, me.current.y + dy]; };

  const step = (dir: Facing, now: number) => {
    const m = me.current;
    m.facing = dir;
    const [x, y] = ahead();
    if (blocked(x, y)) {
      if (!m.bumped) { m.bumped = true; live.current.onBump?.(x, y); }
      return;
    }
    [m.dx, m.dy] = DELTA[dir];
    m.since = now;
  };

  useKeys((k) => {
    const m = me.current;
    if (k === 'b') { if (m.since < 0) live.current.onMenu(); return; }
    m.path = []; m.reach = null;
    if (k === 'a') { if (m.since < 0) live.current.onInteract(...ahead()); return; }
    if (!isFacing(k)) return;
    m.bumped = false;
    if (m.since >= 0) return;
    if (m.facing !== k) { m.facing = k; m.turnedAt = performance.now(); } else m.poke = true;
  }, active);

  useEffect(() => {
    let frame = 0;
    const draw = (now: number) => {
      const m = me.current;
      if (m.since >= 0 && now - m.since >= STEP_MS) {
        m.x += m.dx; m.y += m.dy;
        // Carry the remainder so held walking keeps an even pace.
        const carry = Math.min(now - m.since - STEP_MS, 30);
        m.since = -1;
        live.current.onStep?.({ x: m.x, y: m.y, facing: m.facing });
        if (live.current.active) next(now - carry);
      } else if (m.since < 0 && live.current.active) next(now);

      const t = m.since < 0 ? 0 : Math.min(1, Math.max(0, now - m.since) / STEP_MS);
      const px = Math.round((m.x + m.dx * t) * TILE), py = Math.round((m.y + m.dy * t) * TILE);
      const cam = (p: number, view: number, size: number) => size <= view ? Math.floor((size - view) / 2) : Math.max(0, Math.min(size - view, p + TILE / 2 - view / 2));
      const cx = Math.round(cam(px, VIEW_W, rows[0].length * TILE)), cy = Math.round(cam(py, VIEW_H, rows.length * TILE));
      if (land.current && walker.current) {
        land.current.style.transform = `translate(${-cx}px, ${-cy}px)`;
        const hop = t > 0.25 && t < 0.75 ? 1 : 0;
        walker.current.style.transform = `translate(${px}px, ${py - hop}px)`;
        if (walker.current.dataset.facing !== m.facing) { walker.current.src = sprites[m.facing]; walker.current.dataset.facing = m.facing; }
      }
      frame = requestAnimationFrame(draw);
    };
    const next = (now: number) => {
      const m = me.current;
      m.dx = m.dy = 0;
      const dir = [...held].reverse().find(isFacing);
      if (dir) {
        if (m.facing !== dir && m.bumped) m.bumped = false;
        if (now - m.turnedAt >= TURN_MS) step(dir, now);
      } else if (m.poke) step(m.facing, now);
      else if (m.path.length) step(m.path.shift()!, now);
      else if (m.reach) {
        const [x, y] = m.reach;
        m.reach = null;
        const f = DIRS.find((d) => m.x + DELTA[d][0] === x && m.y + DELTA[d][1] === y);
        if (f) { m.facing = f; live.current.onInteract(x, y); }
      }
      m.poke = false;
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [rows, sprites]);

  /** Tap a tile to walk there, or to walk up to a thing and use it. */
  const tap = (e: MouseEvent<HTMLDivElement>) => {
    const m = me.current;
    if (!active || m.since >= 0) return;
    const box = land.current!.getBoundingClientRect();
    const scale = box.width / (rows[0].length * TILE);
    const tx = Math.floor((e.clientX - box.left) / scale / TILE), ty = Math.floor((e.clientY - box.top) / scale / TILE);
    const thing = blocked(tx, ty);
    const id = (x: number, y: number) => y * rows[0].length + x;
    const from = new Map<number, Facing[]>([[id(m.x, m.y), []]]);
    const queue: [number, number][] = [[m.x, m.y]];
    while (queue.length) {
      const [x, y] = queue.shift()!;
      const path = from.get(id(x, y))!;
      if (thing ? Math.abs(x - tx) + Math.abs(y - ty) === 1 : x === tx && y === ty) {
        m.path = path; m.reach = thing ? [tx, ty] : null; m.bumped = false;
        return;
      }
      for (const d of DIRS) {
        const [nx, ny] = [x + DELTA[d][0], y + DELTA[d][1]];
        if (!from.has(id(nx, ny)) && !blocked(nx, ny)) { from.set(id(nx, ny), [...path, d]); queue.push([nx, ny]); }
      }
    }
  };

  return (
    <div className="wmap" onClick={tap} role="application" aria-label={label}>
      <div ref={land} className="land" style={{ width: rows[0].length * TILE, height: rows.length * TILE }}>
        <Land rows={rows} />
        {children}
        <img ref={walker} className="walker" src={sprites[start.facing]} data-facing={start.facing} width={TILE} height={TILE} alt="" draggable={false} />
      </div>
    </div>
  );
}
