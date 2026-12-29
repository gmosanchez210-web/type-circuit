/**
 * Generated stand-in art. Pure and deterministic: the same key always draws the same picture,
 * at the exact aspect ratio of its slot, with the key printed on it.
 */
export interface ArtPalette { color: string; dark: string }

const INK = '#1b2430';
const PAPER = '#efe6cc';

/** 3x5 pixel glyphs, one digit per row (4 = left, 2 = middle, 1 = right). */
const GLYPHS: Record<string, string> = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227',
  J: '11152', K: '55655', L: '44447', M: '77555', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655',
  S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247',
  0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34757', 7: '71122', 8: '75757', 9: '75716',
  ':': '02020', '-': '00700', _: '00007', '.': '00002',
};

/** SVG path data for a line of text. Each glyph is 3x5 units with 1 unit of spacing. */
export function glyphPath(text: string, x: number, y: number, unit = 1): string {
  let d = '';
  [...text.toUpperCase()].forEach((ch, i) => {
    [...(GLYPHS[ch] ?? '75557')].forEach((row, r) => {
      const bits = Number(row).toString(2).padStart(3, '0');
      for (const run of bits.matchAll(/1+/g)) {
        d += `M${x + (i * 4 + run.index) * unit} ${y + r * unit}h${run[0].length * unit}v${unit}h${-run[0].length * unit}z`;
      }
    });
  });
  return d;
}

/** Breaks after separators where possible, otherwise mid-word. */
export function wrapKey(key: string, max: number): string[] {
  const lines = [''];
  for (const part of key.match(/[^:_.-]+[:_.-]?|[:_.-]/g) ?? [key]) {
    if (lines[lines.length - 1].length + part.length > max && lines[lines.length - 1]) lines.push('');
    let rest = part;
    while (rest.length > max) { lines[lines.length - 1] = rest.slice(0, max); rest = rest.slice(max); lines.push(''); }
    lines[lines.length - 1] += rest;
  }
  return lines;
}

function rng(key: string): () => number {
  let h = 0x811c9dc5;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), h | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Linear blend of two #rrggbb colors. */
function mix(a: string, b: string, t: number): string {
  const at = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t).toString(16).padStart(2, '0')).join('');
}

const PALETTES: ArtPalette[] = [
  { color: '#b4694e', dark: '#4a2a2a' }, { color: '#4f8579', dark: '#1f3b40' }, { color: '#a08a4c', dark: '#443a24' },
  { color: '#7b6a94', dark: '#322b45' }, { color: '#6f8a55', dark: '#2c3b2a' }, { color: '#5f7fa3', dark: '#25344b' },
];

const rect = (x: number, y: number, w: number, h: number, fill: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;

/** Draws a character grid, merging horizontal runs. */
function grid(rows: string[][], colors: Record<string, string>, ox: number, oy: number, u: number): string {
  let out = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      let n = 1;
      while (row[x + n] === row[x]) n++;
      if (colors[row[x]]) out += rect(ox + x * u, oy + y * u, n * u, u, colors[row[x]]);
      x += n;
    }
  });
  return out;
}

/** A mirrored creature: lumpy body, optional ears and limbs, two eyes, ink outline. */
function critter(next: () => number, w: number, h: number): string[][] {
  const half = Math.floor(w / 2);
  const g = Array.from({ length: h }, () => Array<string>(w).fill(' '));
  const set = (x: number, y: number, c: string) => {
    if (y < 1 || y >= h - 1 || x < 1 || x > half) return;
    g[y][x] = c; g[y][w - 1 - x] = c;
  };
  const head = 2 + Math.floor(next() * 2);
  const waist = Math.max(3, Math.floor(h * (0.24 + next() * 0.24)));
  const headScale = 0.42 + next() * 0.34;
  const bodyScale = 0.5 + next() * 0.42;
  const widths = Array.from({ length: h }, () => 0);
  const wide = half - 1;
  for (let y = head; y < h - 2; y++) {
    const t = (y - head) / (h - 2 - head);
    const headW = wide * headScale * Math.sin(Math.PI * Math.min(1, (t + 0.12) * 1.5));
    const bodyW = y - head >= waist ? wide * bodyScale * Math.sin(Math.PI * Math.min(0.85, 0.3 + (t - 0.4))) : 0;
    widths[y] = Math.max(2, Math.round(Math.max(headW, bodyW)));
    for (let i = 0; i <= widths[y]; i++) set(half - i, y, 'b');
  }
  // Ears, horns or crest.
  const ears = Math.floor(next() * 3);
  const earX = half - Math.max(1, widths[head + 1] - 1);
  if (ears === 0) for (let i = 0; i < 3; i++) set(earX - (i > 1 ? 1 : 0), head - i, 'b');
  if (ears === 1) { set(earX, head - 1, 'b'); set(earX, head, 'b'); set(earX - 1, head - 1, 'b'); }
  if (ears === 2) { set(half, head - 1, 'c'); set(half, head - 2, 'c'); set(half - 1, head - 1, 'c'); }
  // Arms or wings, then feet.
  const armY = head + waist + 1;
  const reach = 2 + Math.floor(next() * 2);
  const lift = next() < 0.5 ? -1 : 1;
  for (let i = 1; i <= reach; i++) {
    const x = half - widths[armY] - i;
    for (let k = 0; k < (i === reach ? 1 : 2); k++) set(x, armY + (i > 1 ? lift : 0) + k, 'b');
  }
  for (let i = 0; i < 2; i++) set(half - Math.max(2, widths[h - 3]) + i, h - 2, 'b');
  // Belly, markings, lower shade.
  for (let y = head + waist; y < h - 3; y++) for (let i = 0; i < widths[y] - 2; i++) set(half - i, y, 'l');
  for (let n = 0; n < 5; n++) {
    const y = head + 1 + Math.floor(next() * (h - head - 4));
    const x = half - Math.floor(next() * widths[y]);
    if (g[y][x] === 'b') set(x, y, 'c');
  }
  for (let x = 1; x <= half; x++) for (let y = h - 2; y > 0; y--) if (g[y][x] !== ' ') { set(x, y, 's'); break; }
  const eyeY = head + 2 + Math.floor(next() * 1.5);
  const eyeX = half - (widths[eyeY] > 3 ? 2 : 1);
  set(eyeX, eyeY, 'k');
  set(eyeX, eyeY - 1, 'w');
  if (next() < 0.6) set(half, eyeY + 2, 'k');
  return outline(g);
}

/** Surrounds everything drawn with ink. */
function outline(g: string[][]): string[][] {
  const filled = (x: number, y: number) => { const c = g[y]?.[x]; return c !== undefined && c !== ' '; };
  return g.map((row, y) => row.map((c, x) => (c !== ' ' ? c
    : filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1) ? 'k' : ' ')));
}

/** Head and shoulders with a hashed haircut. */
function portrait(next: () => number): string[][] {
  const g = Array.from({ length: 13 }, () => Array<string>(16).fill(' '));
  const set = (x: number, y: number, c: string) => { g[y][x] = c; g[y][15 - x] = c; };
  const long = next() < 0.5;
  const fringe = 3 + Math.floor(next() * 2);
  for (let y = 1; y < 9; y++) for (let x = y === 1 ? 6 : y === 8 ? 6 : 5; x < 8; x++) set(x, y, 'f');
  for (let y = 1; y < (long ? 10 : 5); y++) for (let x = 4; x < (y < fringe ? 8 : 5); x++) if (!(y === 1 && x === 4)) set(x, y, 'h');
  if (next() < 0.5) g[fringe][5 + Math.floor(next() * 5)] = 'h';
  set(6, 5, 'k');
  if (next() < 0.5) set(6, 4, 'h');
  set(7, 7, 'm');
  for (let y = 9; y < 13; y++) for (let x = Math.max(1, 6 - (y - 8) * 2); x < 8; x++) set(x, y, 'b');
  set(7, 9, 'f'); set(7, 10, 'l'); set(6, 9, 'l'); set(3, 12, 's'); set(4, 12, 's');
  return outline(g);
}

const SIZES = { card: [63, 88], leader: [64, 64], tile: [32, 32], splash: [160, 90] } as const;

export function placeholder(key: string, palette?: ArtPalette): string {
  const slot = (/^art:(card|leader|tile|splash)/.exec(key)?.[1] ?? 'tile') as keyof typeof SIZES;
  const [w, h] = SIZES[slot];
  const next = rng(key);
  const p = palette ?? PALETTES[Math.floor(next() * PALETTES.length)];
  const colors: Record<string, string> = {
    b: p.color, l: mix(p.color, PAPER, 0.55), s: mix(p.color, p.dark, 0.5), c: mix(p.color, p.dark, 0.75), k: INK, w: PAPER,
    f: ['#e2b48c', '#c68e63', '#8f5f43', '#f0cda6'][Math.floor(next() * 4)], h: slot === 'leader' ? ['#2b2622', '#6b3f2a', '#b9813f', '#8d8a86', '#7a2419', '#25344b'][Math.floor(next() * 6)] : p.dark, m: mix(p.dark, '#c68e63', 0.4),
  };
  const sky = mix(p.color, PAPER, 0.72);
  const far = mix(p.color, PAPER, 0.5);
  const floor = mix(p.color, p.dark, 0.35);
  let body = rect(0, 0, w, h, sky);
  let label: { top: number; max: number };

  if (slot === 'card') {
    const horizon = 48;
    for (let i = 0; i < 3; i++) body += rect(0, i * 6, w, 6, mix(far, sky, (i + 1) / 4));
    // Low hills behind, then the ground.
    for (let x = 0; x < w; x += 3) {
      const rise = Math.round((Math.sin((x + next() * 2) / 8 + key.length) + 1) * 2) * 3;
      body += rect(x, horizon - rise, 3, rise, far);
    }
    body += rect(0, horizon, w, h - horizon, floor) + rect(0, horizon, w, 3, mix(floor, p.dark, 0.3));
    body += rect(9, 55, 45, 6, mix(floor, p.dark, 0.6)) + rect(15, 52, 33, 3, mix(floor, p.dark, 0.6));
    const [cw, ch] = [[17, 15], [13, 15], [19, 12], [13, 11], [17, 13]][Math.floor(next() * 5)];
    body += grid(critter(next, cw, ch), colors, (w - cw * 3) / 2, 61 - ch * 3, 3);
    label = { top: 73, max: 15 };
  } else if (slot === 'leader') {
    for (let i = 0; i < 16; i++) if ((i + key.length) % 4 === 0) body += rect(i * 4, 0, 8, h, far);
    body += grid(portrait(next), colors, 0, 0, 4);
    body += rect(0, 52, w, 12, INK);
    label = { top: 61, max: 15 };
  } else if (slot === 'splash') {
    body += rect(0, 0, w, h, p.dark);
    for (let x = 0; x < w; x += 8) {
      const a = 8 + Math.floor(next() * 7) * 5;
      body += rect(x, h - a, 8, a, x % 16 ? floor : p.color);
    }
    body += rect(20, 26, 120, 24, INK);
    label = { top: 42, max: 28 };
  } else {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) body += rect(x * 8, y * 8, 8, 8, far);
    body += rect(0, 5, w, 22, INK);
    label = { top: 26, max: 7 };
  }

  const lines = wrapKey(key, label.max);
  const y0 = slot === 'card' || slot === 'tile' ? label.top - lines.length * 6 : label.top - lines.length * 6 + 1;
  if (slot === 'card') body += rect(0, y0 - 2, w, lines.length * 6 + 3, INK);
  const print = lines.map((line, i) => glyphPath(line, Math.floor((w - (line.length * 4 - 1)) / 2), y0 + i * 6)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 4}" height="${h * 4}" shape-rendering="crispEdges" data-key="${key.replace(/[&<>"]/g, '')}">${body}<path fill="${PAPER}" d="${print}"/></svg>`;
}
