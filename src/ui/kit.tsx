/** Shared pieces. Everything is laid out in 240x160 logical pixels. */
import { memo, useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Card } from '../content/schema.ts';
import { ctx, art, isPlaceholder, keywordsOf, paletteOf, typeOf } from './content.ts';
import { clip, layout, wrap, type FontName } from './font.ts';
import { useKeys } from './input.ts';

export const INK = '#1b2430';
export const PAPER = '#efe6cc';

interface TextProps {
  children: string; font?: FontName; color?: string;
  /** Wrap to this many pixels. */
  width?: number;
  /** Cut to this many pixels on one line. */
  clip?: number;
  align?: 'left' | 'center' | 'right'; style?: CSSProperties;
  /** Show only this many characters (typewriter). Layout does not move as it grows. */
  shown?: number;
}
export const Text = memo(function Text({ children, font = 'body', color = 'currentColor', width, clip: max, align, style, shown }: TextProps) {
  const { d, w, h } = useMemo(() => {
    const lines = width ? wrap(children, width, font) : [max ? clip(children, max, font) : children];
    const full = layout(lines, font, align);
    if (shown === undefined) return { d: full.d, w: full.width, h: full.height };
    let left = shown;
    const cut = lines.map((l) => { const part = l.slice(0, Math.max(0, left)); left -= l.length + 1; return part; });
    return { d: layout(cut, font).d, w: full.width, h: full.height };
  }, [children, font, width, max, align, shown]);
  return (
    <span className="text" style={style}>
      <span className="sr">{children}</span>
      <svg aria-hidden width={w} height={h} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges"><path d={d} fill={color} /></svg>
    </span>
  );
});

export function Button({ children, onClick, disabled, tone, style, label, font = 'body', autoFocus, selected }: {
  children: ReactNode; onClick(): void; disabled?: boolean; tone?: 'main' | 'quiet' | 'danger'; style?: CSSProperties;
  label?: string; font?: FontName; autoFocus?: boolean; selected?: boolean;
}) {
  return (
    <button type="button" className={`btn ${tone ?? ''}`} onClick={onClick} disabled={disabled} style={style} aria-label={label} autoFocus={autoFocus} aria-pressed={selected}>
      {typeof children === 'string' ? <Text font={font}>{children}</Text> : children}
    </button>
  );
}

export const Panel = ({ children, style, className = '' }: { children?: ReactNode; style?: CSSProperties; className?: string }) =>
  <div className={`panel ${className}`} style={style}>{children}</div>;

/** Vertical list of buttons with arrow-key movement. B calls onBack. */
export function Menu({ items, onBack, style }: { items: { label: string; run(): void; disabled?: boolean }[]; onBack?(): void; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const buttons = () => [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
  useEffect(() => { buttons()[0]?.focus({ preventScroll: true }); }, []);
  useKeys((k) => {
    const list = buttons();
    const i = list.indexOf(document.activeElement as HTMLButtonElement);
    if (k === 'down') list[(i + 1) % list.length]?.focus();
    else if (k === 'up') list[(i - 1 + list.length) % list.length]?.focus();
    else if (k === 'a') (list[i] ?? list[0])?.click();
    else if (k === 'b') onBack?.();
  });
  return (
    <div ref={ref} className="menu" style={style}>
      {items.map((it) => <Button key={it.label} onClick={it.run} disabled={it.disabled}>{it.label}</Button>)}
    </div>
  );
}

export function TypeGlyph({ type, size = 7 }: { type: string; size?: number }) {
  const t = typeOf(type);
  if (!t) return null;
  let d = '';
  t.glyph.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') d += `M${x + 1} ${y + 1}h1v1h-1z`; }));
  return (
    <svg className="glyph" width={size} height={size} viewBox="0 0 7 7" shapeRendering="crispEdges" role="img" aria-label={t.name}>
      <path d="M1 0h5v1h1v5h-1v1h-5v-1h-1v-5h1z" fill={t.dark} /><path d={d} fill={t.color} stroke="none" />
    </svg>
  );
}
export const Cost = ({ cost }: { cost: string[] }) =>
  <span className="cost">{cost.length ? cost.map((t, i) => <TypeGlyph key={i} type={t} />) : <Text font="tiny">Free</Text>}</span>;

/** Original frame: a circuit trace runs around the card and its nodes carry the type colour. */
function Frame({ card, w, h }: { card: Card; w: number; h: number }) {
  const { color, dark } = paletteOf(card);
  const big = w > 40;
  return (
    <svg className="frame" width={w} height={h} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden>
      <path fillRule="evenodd" fill={INK} d={`M0 0h${w}v${h}h-${w}zM1 2h1v-1h${w - 4}v1h1v${h - 4}h-1v1h-${w - 4}v-1h-1z`} />
      <path fillRule="evenodd" fill={color} d={`M1 2h1v-1h${w - 4}v1h1v${h - 4}h-1v1h-${w - 4}v-1h-1zM${big ? 4 : 2} ${big ? 4 : 2}v${h - (big ? 8 : 4)}h${w - (big ? 8 : 4)}v-${h - (big ? 8 : 4)}z`} />
      {big && <>
        <path fill={dark} d={`M2 16h1v${h - 40}h-1zM${w - 3} 24h1v${h - 40}h-1z`} />
        <path fill={PAPER} d={`M1 15h3v3h-3zM${w - 4} ${h - 18}h3v3h-3z`} />
      </>}
      {!big && <path fill={dark} d={`M2 ${h - 5}h${w - 4}v3h-${w - 4}z`} />}
    </svg>
  );
}

/** Board and hand size card. */
export function MiniCard({ card, w = 18, h = 25, down, onClick, selected, target, dim, label, children }: {
  card?: Card; w?: number; h?: number; down?: boolean; onClick?(): void; selected?: boolean; target?: boolean; dim?: boolean; label?: string; children?: ReactNode;
}) {
  const cls = `mini ${selected ? 'selected' : ''} ${target ? 'target' : ''} ${dim ? 'dim' : ''} ${onClick ? 'live' : ''}`;
  const body = down || !card ? <CardBack w={w} h={h} /> : <><img src={art(card.artKey, card)} width={w} height={h} alt="" draggable={false} />
    {/* Generated critters all look alike when small, so energy shows its type until it has real art. */}
    {card.kind === 'energy' && isPlaceholder(card.artKey) && <span className="energymark" style={{ background: paletteOf(card).dark }}><TypeGlyph type={card.types[0]} size={14} /></span>}
    <Frame card={card} w={w} h={h} /></>;
  const name = label ?? (down || !card ? 'Face-down card' : card.name);
  return onClick
    ? <button type="button" className={cls} style={{ width: w, height: h }} onClick={onClick} aria-label={name}>{body}{children}</button>
    : <div className={cls} style={{ width: w, height: h }} role="img" aria-label={name}>{body}{children}</div>;
}

export function CardBack({ w, h }: { w: number; h: number }) {
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2), r = Math.max(3, Math.floor(w / 4));
  return (
    <svg className="frame" width={w} height={h} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden>
      <path fill={INK} d={`M0 0h${w}v${h}h-${w}z`} /><path fill="#31506b" d={`M1 1h${w - 2}v${h - 2}h-${w - 2}z`} />
      <path fill="#e3b23c" fillRule="evenodd" d={`M${cx - r} ${cy - r}h${2 * r + 1}v${2 * r}h-${2 * r + 1}zM${cx - r + 1} ${cy - r + 1}v${2 * r - 2}h${2 * r - 1}v-${2 * r - 2}z`} />
      <path fill="#e3b23c" d={`M${cx} 2h1v${cy - r - 2}h-1zM${cx} ${cy + r}h1v${h - cy - r - 2}h-1z`} />
      <path fill={PAPER} d={`M${cx - 1} ${cy - 1}h3v2h-3z`} />
    </svg>
  );
}

/** Full card face, 94x131. */
export function BigCard({ card, w = 94, h = 131 }: { card: Card; w?: number; h?: number }) {
  const { dark } = paletteOf(card);
  return (
    <div className="big" style={{ width: w, height: h }} role="img" aria-label={card.name}>
      <img src={art(card.artKey, card)} width={w} height={h} alt="" draggable={false} />
      <div className="bar" style={{ background: dark, top: 4 }}><Text color={PAPER} clip={w - (card.hp ? 32 : 14)}>{card.name}</Text>{card.hp && <Text color={PAPER} font="tiny">{`${card.hp}`}</Text>}</div>
      <div className="bar" style={{ background: dark, bottom: 4 }}>
        <Text color={PAPER} font="tiny">{stageLabel(card)}</Text><span className="row">{card.types.map((t) => <TypeGlyph key={t} type={t} />)}</span>
      </div>
      <Frame card={card} w={w} h={h} />
    </div>
  );
}
export const stageLabel = (card: Card) =>
  card.kind === 'trainer' ? card.trainerType ?? 'trainer' : card.kind === 'energy' ? 'energy'
    : card.stage === 'basic' ? 'basic' : card.stage === 'stage1' ? 'stage 1' : card.stage === 'stage2' ? 'stage 2' : '?';

/** Rules text beside a card. Scrolls when long. */
export function CardText({ card, width }: { card: Card; width: number }) {
  const review = ctx.review[card.id];
  const Line = ({ children, color }: { children: string; color?: string }) => <Text width={width} color={color}>{children}</Text>;
  return (
    <div className="cardtext" style={{ width }}>
      <Text width={width}>{card.name}</Text>
      {card.evolvesFrom && <Text font="tiny" width={width}>{`From ${card.evolvesFrom}`}</Text>}
      {review.length > 0 && <Text font="tiny" width={width} color="#a32b1c">{`Needs review: ${review.join('. ')}`}</Text>}
      {card.abilities.map((a) => <div key={a.name}><Line color="#7a5a12">{`${a.name} (ability)`}</Line><Line>{a.text}</Line></div>)}
      {card.attacks.map((a) => (
        <div key={a.name}>
          <div className="row gap"><Cost cost={a.cost} /><Text>{a.name}</Text><Text color="#a32b1c">{a.damageText ?? (a.damage ? String(a.damage) : '')}</Text></div>
          {a.text && <Line>{a.text}</Line>}
        </div>
      ))}
      {card.rules.map((r) => <Line key={r}>{r}</Line>)}
      {card.kind !== 'trainer' && card.kind !== 'energy' && <Text font="tiny" width={width}>{`Retreat ${card.retreat}  Prizes ${card.prizeValue}`}</Text>}
      {keywordsOf(card).map((k) => <Text key={k.id} font="tiny" width={width} color="#5b6b62">{`${k.name}: ${k.text}`}</Text>)}
    </div>
  );
}

/** Card close-up over the current screen. A, B or a click closes it. */
export function CardDetail({ card, onClose, children }: { card: Card; onClose(): void; children?: ReactNode }) {
  useKeys((k) => { if (k === 'a' || k === 'b') onClose(); });
  return (
    <div className="overlay" onClick={onClose} role="dialog" aria-label={card.name}>
      <div style={{ position: 'absolute', left: 8, top: 14 }}><BigCard card={card} /></div>
      <Panel style={{ position: 'absolute', left: 108, top: 8, width: 126, height: 144 }}>
        <div className="scroll" style={{ height: 118 }} onClick={(e) => e.stopPropagation()}><CardText card={card} width={110} /></div>
        <div className="row gap" style={{ position: 'absolute', bottom: 4, right: 4 }}>{children}<Button font="tiny" onClick={onClose}>Close</Button></div>
      </Panel>
    </div>
  );
}
