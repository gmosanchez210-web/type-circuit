/**
 * Writes the shipped pixel art: 37 map tiles, the title splash, and the manifest that points at them.
 * Everything is drawn here from scratch. Cards and leader portraits are left unmapped on purpose, so
 * they use generated placeholders until the art pass.
 *
 * Running this resets the manifest entries for tiles and splash but keeps any others you added.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const C: Record<string, string> = {
  k: '#1b2430', K: '#2f3c4c', g: '#53606b', G: '#87919a', w: '#efe6cc', W: '#d6cba9',
  o: '#d8562f', O: '#7a2419', n: '#ef8f4c', t: '#2e8c8f', T: '#144a57', u: '#6fb8b0',
  y: '#e3b23c', Y: '#a87a22', m: '#6f9150', M: '#3f5f3a', l: '#86a862', s: '#d9c08c', S: '#bfa36c',
  f: '#e2b48c', F: '#b97f5a', b: '#8a5a3a', B: '#573624', p: '#7d5a86',
  v: '#8d5fb0', V: '#553673', r: '#c7748a', R: '#7f3f54', i: '#4a57a0', I: '#2b3263', a: '#7d8fa3', A: '#4d5d70',
  h: '#b23a3a', H: '#6b1c26', c: '#cfeaf2',
};

type Grid = string[][];
class Canvas {
  g: Grid;
  constructor(readonly w: number, readonly h: number, fill = ' ') {
    this.g = Array.from({ length: h }, () => Array<string>(w).fill(fill));
  }
  px(x: number, y: number, c: string) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y][x] = c; return this; }
  rect(x: number, y: number, w: number, h: number, c: string) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, c);
    return this;
  }
  dots(c: string, ...at: [number, number][]) { for (const [x, y] of at) this.px(x, y, c); return this; }
  /** Stamps text rows; spaces are transparent. */
  stamp(rows: string[], x = 0, y = 0) {
    rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== ' ') this.px(x + i, y + j, c); }));
    return this;
  }
  /** Greedy rectangle merge, so each file stays small. */
  svg(): string {
    const used = this.g.map((r) => r.map((c) => c === ' '));
    const paths = new Map<string, string>();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (used[y][x]) continue;
      const c = this.g[y][x];
      let w = 1;
      while (x + w < this.w && !used[y][x + w] && this.g[y][x + w] === c) w++;
      let h = 1;
      while (y + h < this.h && this.g[y + h].slice(x, x + w).every((d, i) => d === c && !used[y + h][x + i])) h++;
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) used[j][i] = true;
      paths.set(c, (paths.get(c) ?? '') + `M${x} ${y}h${w}v${h}h-${w}z`);
    }
    const body = [...paths].map(([c, d]) => {
      if (!C[c]) throw new Error(`No color for "${c}"`);
      return `<path fill="${C[c]}" d="${d}"/>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}" shape-rendering="crispEdges">${body}</svg>\n`;
  }
}
const tile = (fill = ' ') => new Canvas(16, 16, fill);
const ground = () => tile('m').dots('M', [3, 4], [4, 3], [11, 10], [12, 9]).dots('l', [5, 4], [13, 10], [8, 13], [1, 11], [10, 2]);

const tree = [
  '     kkkkkk     ',
  '   kkmmllmmkk   ',
  '  kmmmllllmmmk  ',
  ' kmmllllmmmmmmk ',
  ' kmllllmmmmmMmk ',
  'kmmlllmmmmmMMmMk',
  'kmmllmmmMmmmMMMk',
  'kmmmmmmMMmmmmMMk',
  'kMmmMmmmmmMmMMMk',
  ' kMMMMmmMMMMMMk ',
  ' kMMMMMMMMMMMMk ',
  '  kkMMMMMMMMkk  ',
  '    kkkbBkkk    ',
  '      kbBk      ',
  '     kbbBBk     ',
  '     kkkkkk     ',
];
const sign = [
  ' kkkkkkkkkkkkkk ',
  ' kssssssssssssk ',
  ' kskkkkskkkkssk ',
  ' kssssssssssssk ',
  ' kskkskkkkkskSk ',
  ' ksssssssssssSk ',
  ' kSSSSSSSSSSSSk ',
  ' kkkkkkkkkkkkkk ',
  '      kbBk      ',
  '      kbBk      ',
  '      kbBk      ',
  '     MkbBkM     ',
  '      MMMM      ',
];
const terminal = [
  '  kkkkkkkkkkkk  ',
  ' kGGGGGGGGGGGgk ',
  ' kGkkkkkkkkkkgk ',
  ' kGkTTTTTTTTkgk ',
  ' kGkTuuTuTTTkgk ',
  ' kGkTTTTTTTTkgk ',
  ' kGkTuTuuuTTkgk ',
  ' kGkTTTTTTTTkgk ',
  ' kGkkkkkkkkkkgk ',
  ' kGggggggggyogk ',
  ' kkkkkkkkkkkkkk ',
  '  kKggggggggKk  ',
  '  kKgwgwgwggKk  ',
  '  kKggggggggKk  ',
  '  kkkkkkkkkkkk  ',
];
// First hall leader: broad, bald on top, leather apron, orange scarf.
const leaderOne = [
  '     kkkkkk     ',
  '    kffffffk    ',
  '   kffffffffk   ',
  '   kBffffffBk   ',
  '   kBfkffkfBk   ',
  '   kBffffffBk   ',
  '   kkBBBBBBkk   ',
  '  kookBBBBkook  ',
  ' kwwooooooooowk ',
  ' kwwkbbbbbbkwwk ',
  ' kffkbbybbbkffk ',
  ' kffkbbbbbbkffk ',
  '  kkkbbBBbbkkk  ',
  '    kbBBBBbk    ',
  '    kKKkkKKk    ',
  '    kkkkkkkk    ',
];
// Second hall leader: tall, long dark hair, teal coat, gate staff.
const leaderTwo = [
  '     kkkkkk     ',
  '    kKKKKKKk    ',
  '   kKKKKKKKKk ky',
  '   kKKFFFFKKk ky',
  '   kKFkFFkFKk ks',
  '   kKFFFFFFKk ks',
  '   kKKFFFFKKk ks',
  '   kKtuuuutKk ks',
  '  kKttttttttKkks',
  '  kttTttttTttFks',
  '  kttTttttTtkkks',
  '  kFkTtyytTk  ks',
  '   kkTttttTk  ks',
  '    kTttttTk  ks',
  '    kTttttTk  ks',
  '    kkkkkkkk  kk',
];
// Player: mustard cap, cream jacket, teal satchel.
const down = [
  '     kkkkkk     ',
  '    kyyyyyyk    ',
  '   kyyyyyyyyk   ',
  '   kYYYYYYYYk   ',
  '   kBffffffBk   ',
  '   kffkffkffk   ',
  '   kffkffkffk   ',
  '    kffffffk    ',
  '   kkwwwwwwkk   ',
  '  kwwtwwwwwwwk  ',
  '  kwwwtwwwwwwk  ',
  '  kfkwwtttwkfk  ',
  '   kkwwtTtwkk   ',
  '    kKKKKKKk    ',
  '    kKKkkKKk    ',
  '    kkk  kkk    ',
];
const up = [
  '     kkkkkk     ',
  '    kyyyyyyk    ',
  '   kyyyyyyyyk   ',
  '   kyyyyyyyyk   ',
  '   kyyyYYyyyk   ',
  '   kBBBBBBBBk   ',
  '   kBBBBBBBBk   ',
  '    kBBBBBBk    ',
  '   kkwwwwwwkk   ',
  '  kwwwwwwwtwwk  ',
  '  kwwwwwwtwwwk  ',
  '  kfkwwwtwwkfk  ',
  '   kkWWWWWWkk   ',
  '    kKKKKKKk    ',
  '    kKKkkKKk    ',
  '    kkk  kkk    ',
];
const left = [
  '     kkkkkk     ',
  '    kyyyyyyk    ',
  '   kyyyyyyyyk   ',
  ' kkYYYYYyyyyk   ',
  '  kkffffBBBBk   ',
  '   kfkfffBBBk   ',
  '   kfkfffBBBk   ',
  '    kffffBBk    ',
  '     kwwwwkk    ',
  '    kwwwwwwwk   ',
  '    kwwkwwttk   ',
  '    kwwkwwtTk   ',
  '    kkfkWWkk    ',
  '     kKKKKk     ',
  '     kKKKKk     ',
  '    kkkkkkk     ',
];
const mirror = (rows: string[]) => rows.map((r) => [...r.padEnd(16)].reverse().join(''));

const path = () => tile('s').dots('S', [2, 3], [3, 3], [11, 5], [6, 9], [7, 9], [13, 12], [4, 13]).dots('w', [9, 2], [2, 7], [12, 9], [8, 14]);
function water() {
  const c = tile('t');
  c.rect(2, 3, 4, 1, 'u').rect(1, 4, 1, 1, 'u').rect(6, 4, 1, 1, 'u').rect(10, 8, 4, 1, 'u').rect(9, 9, 1, 1, 'u').rect(14, 9, 1, 1, 'u');
  return c.rect(3, 12, 4, 1, 'u').rect(2, 13, 1, 1, 'u').rect(9, 1, 5, 1, 'T').rect(1, 8, 5, 1, 'T').rect(10, 13, 5, 1, 'T');
}
function brick(c: Canvas, base: string, mortar: string, light: string, x0 = 0, y0 = 0, w = 16, h = 16) {
  c.rect(x0, y0, w, h, base);
  for (let y = 0; y < h; y += 4) {
    c.rect(x0, y0 + y + 3, w, 1, mortar);
    for (let x = (y / 4) % 2 ? 7 : 3; x < w; x += 8) c.rect(x0 + x, y0 + y, 1, 3, mortar);
    for (let x = (y / 4) % 2 ? 0 : 4; x < w; x += 8) c.rect(x0 + x, y0 + y, 2, 1, light);
  }
  return c;
}
const wall = () => brick(tile(), 'W', 'S', 'w').rect(0, 0, 16, 1, 'k').rect(0, 14, 16, 2, 'g');
function roof() {
  const c = tile('g').rect(0, 0, 16, 1, 'k');
  for (let y = 1; y < 15; y += 4) for (let x = -2 + (((y - 1) / 4) % 2) * 2; x < 16; x += 4) {
    c.rect(x, y, 4, 4, 'g').rect(x, y + 3, 4, 1, 'K').rect(x + 3, y, 1, 3, 'K').px(x, y, 'G').px(x + 1, y, 'G');
  }
  return c.rect(0, 14, 16, 1, 'K').rect(0, 15, 16, 1, 'k');
}
const door = () => wall().rect(1, 1, 14, 15, 'k').rect(2, 2, 12, 14, 'y').rect(4, 4, 8, 12, 'k')
  .rect(4, 10, 8, 6, 'O').rect(5, 12, 6, 4, 'o').rect(6, 14, 4, 2, 'n').rect(3, 3, 1, 12, 'Y').rect(12, 3, 1, 12, 'Y').rect(3, 3, 10, 1, 'Y');
function sealed() {
  const c = wall().rect(1, 1, 14, 15, 'k').rect(2, 2, 12, 14, 'g');
  brick(c, 'G', 'K', 'W', 4, 4, 8, 12);
  return c.rect(3, 7, 10, 3, 'k').rect(4, 8, 8, 1, 'b').rect(5, 6, 6, 5, 'k').rect(6, 7, 4, 3, 'w').dots('o', [7, 8], [8, 8]);
}
const flowers = () => ground().stamp([' w ', 'wyw', ' w '], 2, 6).stamp([' n ', 'nyn', ' n '], 10, 3).stamp([' w ', 'wyw', ' w '], 9, 11).dots('M', [3, 9], [11, 6], [10, 14]);
const floor = () => tile('W').rect(0, 0, 8, 8, 'w').rect(8, 8, 8, 8, 'w').rect(0, 7, 8, 1, 'W').rect(8, 15, 8, 1, 'W').dots('S', [8, 7], [15, 0], [7, 8], [0, 15]);
const inner = () => tile('K').rect(0, 0, 16, 2, 'k').rect(0, 2, 16, 1, 'g').rect(0, 11, 16, 1, 'k').rect(0, 12, 16, 3, 'b').rect(0, 12, 16, 1, 'F').rect(0, 15, 16, 1, 'k')
  .rect(2, 5, 4, 4, 'g').rect(3, 6, 2, 2, 'K').rect(10, 5, 4, 4, 'g').rect(11, 6, 2, 2, 'K').dots('B', [4, 13], [12, 13]);
const gate = () => floor().stamp([
  '  kkkkkkkkkkkk  ', '  kGGGGGGGGGgk  ', '  kkkkkkkkkkkk  ', '   kgGkkkkgKk   ', '   kgkuttTkKk   ', '   kgkuttTkKk   ', '   kgkuttTkKk   ',
  '   kgkutuTkKk   ', '   kgkuttTkKk   ', '   kgkuutTkKk   ', '   kgkuttTkKk   ', '  kkkutttTTkkk  ', '  kGkuuttttkgk  ', '  kGGkkkkkkggk  ', '  kkkkkkkkkkkk  ',
]);
const brazier = () => floor().stamp([
  '       o        ', '      oo  o     ', '    o ono o     ', '    oonnoo      ', '   oonynnoo     ', '   onyywyno     ', '   onywwyno     ', '  kkkkkkkkkk    ',
  '  kOooooooOk    ', '  kGgggggggk    ', '   kGgggggk     ', '    kkggkk      ', '     kGgk       ', '    kGgggk      ', '    kkkkkk      ',
], 2);
const carpet = () => tile('O').rect(0, 0, 16, 1, 'O').stamp(['   o   ', '  ooo  ', ' oo oo ', 'oo   oo', ' oo oo ', '  ooo  ', '   o   '], 4, 4).dots('y', [7, 7], [0, 0], [15, 0], [0, 15], [15, 15]);
const mat = () => floor().rect(1, 3, 14, 11, 'k').rect(2, 4, 12, 9, 'T').rect(3, 5, 10, 7, 't').stamp(['  ww  ', '  ww  ', 'wwwwww', ' wwww ', '  ww  '], 5, 6);

// Leaders of halls 3 to 8, the rival, then one prop per hall.
const grower = [
  '      kkkk      ',
  '     kssssk     ',
  '    kssssssk    ',
  '  kkkOOOOOOkkk  ',
  ' kssssssssssssk ',
  '  kkSSSSSSSSkk  ',
  '   kffkffkffk   ',
  '    kffffffk    ',
  '   kkmmwwmmkk   ',
  '  kmmmmmmmmmmk  ',
  '  kmMmmmmkkkkkk ',
  '  kfkmmmkonnokfk',
  '   kkmMmkbFbFkk ',
  '    kmmmkFbFbk  ',
  '    kBBkkkkkkk  ',
  '    kkk  kkk    ',
];
const mason = [
  '     kkkkkk     ',
  '    kGGkkGGk    ',
  '   kGGkywkGGk   ',
  '  kkaakyykaakk  ',
  '   kfkffffkfk   ',
  '   kffffffffk   ',
  '   kGwwwwwwGk   ',
  ' kkkkwwwwwwkkkk ',
  'kaaaakkkkkkaaaak',
  'kaaaaaaaaaaaaaak',
  'kaAaaaaaaaaaaAak',
  'kffkaaaaaakkkkkk',
  'kffkbbbbbbkGGGGk',
  ' kkkAAAAAAkgkkgk',
  '   kKKKkkKKkbkk ',
  '   kkkk  kkkkk  ',
];
const wirer = [
  '    k kk kk     ',
  '   kBkBBkBBk    ',
  '   kBBBBBBBBk   ',
  '   kBBffffBBk   ',
  '   kkkkkkkkkk   ',
  '   kkuwkkuwkk   ',
  '   kfkkffkkfk   ',
  '    kffffffk    ',
  '    kkyyyykk    ',
  '   kyykyykyyk   ',
  '  kyykyyyykyyk  ',
  ' kkkkkYYYYkkkkk ',
  ' konokyyyykonok ',
  ' knonkykkyknonk ',
  ' kkkkkYkkYkkkkk ',
  '     kkkkkk     ',
];
const weaver = [
  '      kkkk      ',
  '     kGwGGk     ',
  '     kGGGGk     ',
  '    kkkkkkkk    ',
  '   kGwGGGGGGk   ',
  '   kGffffffGk   ',
  '   kGfkffkfGk   ',
  '    kffffffk    ',
  '   kkvvffvvkk   ',
  '  kvvvvvvvvvvk  ',
  '  kywywywywywk  ',
  ' kvvvvvvvvvvvvk ',
  ' kVVVVVVVVVVVVk ',
  'kwywywywywywywyk',
  'kvvvvvvvvvvvvvvk',
  'kkkkkkkkkkkkkkkk',
];
const ringer = [
  '     kkkkkk     ',
  '    kSSSSSSk    ',
  '   kSffffffSk   ',
  ' kkkSfkffkfSkkk ',
  ' krkkffffffkkrk ',
  ' krrRkffffkRrrk ',
  ' kkrrRkkkkRrrkk ',
  '   krrrwwrrrkkkk',
  '  krrrrwwrrrrkfk',
  '  krRrrwwrrRkkkk',
  '  kfkRrwwrRkkyyk',
  '   kkRrwwrRkyywk',
  '    krrwwrrkYYYk',
  '    krRwwRrkkokk',
  '   krrRwwRrrkk  ',
  '   kkkkkkkkkk   ',
];
const hooded = [
  '       kk       ',
  '      kiik      ',
  '     kiiiik     ',
  '    kiiIIiik    ',
  '   kiiIkkIiik   ',
  '   kiIkkkkIik   ',
  '   kiIckkcIik   ',
  '   kiIkkkkIik   ',
  '   kkiIkkIikk   ',
  '  kiikiIIikiik  ',
  ' kiiIkiiiikIiik ',
  ' kiIkiiiiiikIik ',
  ' kkkkiIiiIikkkk ',
  ' kcykiIiiIik    ',
  ' kyykiIiiIiik   ',
  ' kkkkkkkkkkkk   ',
];
const rival = [
  '   kk kk kkk    ',
  '  khhkhhkhhhk   ',
  '  khhhhhhhhhhk  ',
  ' khhhhhhhhhhk   ',
  '  khHhhhHhhHk   ',
  '   kHfkffkfHk   ',
  '   kHffffffHk   ',
  '    kffffkfk    ',
  '  kkGGkwwkGGkk  ',
  ' kGGGGkwwkGGGGk ',
  ' kttttkwwkttttk ',
  ' kgGGGkwwkGGGgk ',
  ' kffkkkkkkkkffk ',
  '  kkkhywhkKkkk  ',
  '    kkkkkkKk    ',
  '    kkk  kkk    ',
];
const sapling = [
  '     kkkkk      ',
  '   kkmmllmkk    ',
  '  kmmommmlomk   ',
  '  kmlmmommmmk   ',
  ' kmmommmmlmomk  ',
  ' kMmmmlommmmMk  ',
  '  kMommmmmoMk   ',
  '   kkMMkbMkk    ',
  '     kkbk       ',
  '      kbk       ',
  '   kkkkbkkkkk   ',
  '   kFFFFFFFFk   ',
  '   kkkkkkkkkk   ',
  '    kbbbbbbk    ',
  '    kBbbbbBk    ',
  '    kkkkkkkk    ',
];
const block = [
  '   kkkkkkkkkk   ',
  '  kGGGGGGGGGak  ',
  ' kGwGGGGGGGakk  ',
  ' kkkkkkkkkkkAk  ',
  ' kaaaaaaaaakAk  ',
  ' kaaAaaaaaakAk  ',
  ' kaAaaaaaAakAk  ',
  ' kaaaaaaAaakAk  ',
  ' kaaaaaaaaakAk  ',
  ' kaAaaaAaaakkk  ',
  ' kkkkkkkkkkkbbk ',
  'kFFFFFFFFFFFFFk ',
  'kkkkkkkkkkkkkkk ',
  '  kgGk   kgGk   ',
  '  kGgk   kGgk   ',
  '   kk     kk    ',
];
const coil = [
  ' y    kkkk    y ',
  '  y  kwGGGk  y  ',
  ' yy  kGGGgk  yy ',
  '  y   kkkk   y  ',
  '   y  kook  y   ',
  '     kkkkkk     ',
  '     knoooOk    ',
  '     kkkkkkk    ',
  '     knoooOk    ',
  '     kkkkkkk    ',
  '     knoooOk    ',
  '     kkkkkkk    ',
  '   kkkKggKkkkk  ',
  '   kGggggggggk  ',
  '   kgKKyyKKKgk  ',
  '   kkkkkkkkkkk  ',
];
const frame = [
  ' kkkkkkkkkkkkkk ',
  ' kFbbbbbbbbbbFk ',
  ' kkkkkkkkkkkkkk ',
  ' kbkvwvwvwvwkbk ',
  ' kbkvwvwvwvwkbk ',
  ' kbkvwvwvwvwkbk ',
  ' kbkkkkkkkkkkbk ',
  ' kbkyvyvyvyvkbk ',
  ' kbkVyVyVyVykbk ',
  ' kbkvvvvvvvvkbk ',
  ' kbkyVyVyVyVkbk ',
  ' kkkkkkkkkkkkkk ',
  ' kFbbbbbbbbbbFk ',
  ' kkkkkkkkkkkkkk ',
  '  kBk      kBk  ',
  '  kkk      kkk  ',
];
const bell = [
  ' kkkkkkkkkkkkkk ',
  ' kFbbbbbbbbbbFk ',
  ' kkkbkkkkkkkbkk ',
  '  kbk kyyk kbk  ',
  '  kbkkkyykkkbk  ',
  '  kbkkyyyykkbk  ',
  '  kbkywyyyYkbk  ',
  '  kbkywyyyYkbk  ',
  '  kbkywyyyYkbk  ',
  '  kbkywyyyYkbk  ',
  '  kkyywyyyyYkk  ',
  '  kkYYYYYYYYkk  ',
  '  kkkkkRRkkkkk  ',
  '  kbk kRRk kbk  ',
  ' kkbkk kk kkbkk ',
  ' kkkkk    kkkkk ',
];
const lamp = [
  '      kkkk      ',
  '     kgGGgk     ',
  '    kkkkkkkk    ',
  '    kKkiikKk    ',
  '    kKiiiiKk    ',
  '    kKicciKk    ',
  '    kKicciKk    ',
  '    kKiciiKk    ',
  '    kkkkkkkk    ',
  '     kgKKgk     ',
  '      kGgk      ',
  '      kgKk      ',
  '      kgKk      ',
  '      kgKk      ',
  '    kkkggkkk    ',
  '    kkkkkkkk    ',
];

/** Shop window in the same wall: awning, lit counter, three cards on show. */
function shopfront(): Canvas {
  const c = wall().rect(0, 1, 16, 14, 'k').rect(1, 6, 14, 6, 'O').rect(1, 10, 14, 2, 'n');
  for (let x = 0; x < 16; x++) {
    const stripe = (x >> 1) % 2 ? 'w' : 'y';
    c.rect(x, 1, 1, 4, stripe).px(x, 4, (x >> 1) % 2 ? 'W' : 'Y');
    if ((x >> 1) % 2 === 0) c.px(x, 5, 'Y');
  }
  c.rect(0, 0, 16, 1, 'k');
  for (const [x, a] of [[3, 'o'], [7, 't'], [11, 'v']] as [number, string][]) c.rect(x - 1, 7, 4, 5, 'k').rect(x, 8, 2, 3, 'w').rect(x, 9, 2, 1, a);
  return c.rect(0, 12, 16, 1, 'F').rect(0, 13, 16, 1, 'b').rect(0, 14, 16, 2, 'g');
}

const tiles: Canvas[] = [
  ground(), path(), ground().stamp(tree), water(), wall(), roof(), door(), sealed(), ground().stamp(sign, 0, 1),
  ground().stamp(terminal, 0, 1), flowers(), floor(), inner(), tile().stamp(leaderOne), tile().stamp(leaderTwo),
  gate(), brazier(), carpet(), mat(), tile().stamp(down), tile().stamp(up), tile().stamp(left), tile().stamp(mirror(left)),
  ...[grower, mason, wirer, weaver, ringer, hooded, rival].map((rows) => tile().stamp(rows)),
  ...[sapling, block, coil, frame, bell, lamp].map((rows) => floor().stamp(rows)),
  shopfront(),
];

/** Title scene: a kiln mouth on the left, still water on the right, one ring joining them. */
function splash(): Canvas {
  const W = 320, H = 180, horizon = 118;
  const c = new Canvas(W, H, 'k');
  const dither = (x: number, y: number, t: number) => t > ([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y >> 1) % 4 * 4 + (x >> 1) % 4] + 0.5) / 16;
  // Sky glow from each side, in dithered bands.
  for (let y = 0; y < horizon; y++) for (let x = 0; x < W; x++) {
    const heat = 1 - Math.hypot(x - 46, (y - 112) * 1.15) / 150;
    const cool = 1 - Math.hypot(x - 286, (y - 118) * 1.3) / 150;
    if (dither(x, y, heat * 1.7 - 0.75)) c.px(x, y, 'o');
    else if (dither(x, y, heat * 1.6)) c.px(x, y, 'O');
    else if (dither(x, y, cool * 1.5 - 0.7)) c.px(x, y, 't');
    else if (dither(x, y, cool * 1.4)) c.px(x, y, 'T');
  }
  for (const [x, y] of [[120, 14], [148, 30], [172, 10], [196, 26], [228, 12], [262, 20], [300, 8], [104, 32], [20, 10], [70, 18], [244, 38]]) c.rect(x, y, 2, 2, 'w');
  // Far hills.
  for (let x = 0; x < W; x += 2) {
    const top = Math.round((horizon - 12 - 9 * Math.sin(x / 37) - 5 * Math.sin(x / 13 + 2)) / 2) * 2;
    c.rect(x, top, 2, horizon - top, 'K');
  }
  // Ground and water meet in the middle.
  for (let y = horizon; y < H; y++) for (let x = 0; x < W; x++) {
    const shore = 160 + Math.round(Math.sin(y / 6) * 5) * 2;
    if (x < shore) c.px(x, y, dither(x, y, 1.15 - Math.hypot(x - 52, (y - 128) * 2) / 118) ? 'O' : 'B');
    else c.px(x, y, dither(x, y, 1 - (y - horizon) / 70) ? 't' : 'T');
    if (x >= shore && x < shore + 4) c.px(x, y, 'u');
  }
  for (const [x, y, w] of [[196, 126, 26], [244, 132, 40], [186, 142, 18], [270, 146, 34], [214, 154, 44], [288, 162, 24], [190, 168, 30]]) c.rect(x, y, w, 2, 'u');
  // The kiln: a stepped brick dome with a lit mouth and a chimney.
  c.rect(74, 36, 18, 44, 'k').rect(76, 38, 14, 42, 'b').rect(76, 38, 4, 42, 'F').rect(72, 34, 22, 6, 'k').rect(74, 36, 18, 2, 'F');
  for (let y = 0; y < 72; y += 2) {
    const half = Math.round(Math.sqrt(1 - ((72 - y) / 74) ** 2) * 46 / 2) * 2 + 4;
    c.rect(52 - half - 2, 58 + y, half * 2 + 4, 2, 'k').rect(52 - half, 58 + y, half * 2, 2, 'b').rect(52 - half, 58 + y, Math.round(half / 4) * 2, 2, 'F');
    if (y % 8 === 6) c.rect(52 - half, 58 + y, half * 2, 2, 'B');
    else for (let x = 52 - half + (y % 16 < 8 ? 6 : 14); x < 52 + half; x += 16) c.rect(x, 58 + y, 2, 2, 'B');
  }
  for (let y = 0; y < 42; y += 2) {
    const half = Math.round(Math.sqrt(Math.max(0, 1 - ((42 - y) / 44) ** 2)) * 22 / 2) * 2 + 2;
    c.rect(52 - half - 4, 88 + y, half * 2 + 8, 2, 'k').rect(52 - half, 88 + y, half * 2, 2, 'O');
    if (y > 8) c.rect(52 - half + 4, 88 + y, half * 2 - 8, 2, 'o');
    if (y > 18) c.rect(52 - half + 8, 88 + y, half * 2 - 16, 2, 'n');
    if (y > 28) c.rect(52 - half + 12, 88 + y, half * 2 - 24, 2, 'y');
  }
  for (const [x, y] of [[60, 28], [84, 24], [90, 14], [80, 8], [98, 6], [112, 52], [118, 70], [106, 84]]) c.rect(x, y, 2, 2, 'n');
  // Sluice gate standing in the water.
  c.rect(238, 66, 60, 8, 'k').rect(240, 68, 56, 4, 'G');
  for (const x of [240, 288]) c.rect(x - 2, 72, 12, 60, 'k').rect(x, 74, 8, 56, 'g').rect(x, 74, 2, 56, 'G');
  c.rect(250, 84, 36, 24, 'k').rect(252, 86, 32, 20, 'T').rect(252, 92, 32, 2, 'k').rect(252, 100, 32, 2, 'k').rect(266, 72, 4, 14, 'k');
  c.rect(252, 108, 32, 22, 'u');
  for (let x = 254; x < 284; x += 6) c.rect(x, 108, 2, 22, 'w');
  c.rect(246, 128, 44, 4, 'w');
  // The circuit ring: eight stations, the first two lit.
  const cx = 160, cy = 86, r = 44;
  for (let y = -r - 6; y <= r + 6; y += 2) for (let x = -r - 6; x <= r + 6; x += 2) {
    const d = Math.hypot(x + 1, y + 1);
    if (d < r + 5 && d > r - 5) c.rect(cx + x, cy + y, 2, 2, 'k');
    if (d < r + 2.4 && d > r - 2.4) c.rect(cx + x, cy + y, 2, 2, x < 0 ? 'o' : 't');
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI * 5 / 8;
    const x = cx + Math.round(Math.cos(a) * r / 2) * 2, y = cy + Math.round(Math.sin(a) * r / 2) * 2;
    c.rect(x - 8, y - 6, 16, 12, 'k').rect(x - 6, y - 8, 12, 16, 'k').rect(x - 6, y - 4, 12, 8, i < 2 ? 'y' : 'g').rect(x - 4, y - 6, 8, 12, i < 2 ? 'y' : 'g');
    c.rect(x - 4, y - 4, 4, 2, i < 2 ? 'w' : 'G');
  }
  // A single card floating in the middle.
  c.rect(144, 64, 32, 44, 'k').rect(146, 62, 28, 48, 'k').rect(146, 64, 28, 44, 'w').rect(148, 66, 12, 40, 'o').rect(160, 66, 12, 40, 't');
  for (let y = 0; y < 20; y += 2) { const h = Math.min(y, 18 - y) + 2; c.rect(160 - h, 76 + y, h * 2, 2, 'w'); }
  c.rect(156, 82, 8, 8, 'k');
  return c;
}

mkdirSync('public/art/tiles', { recursive: true });
const file = 'public/art/manifest.json';
const manifest: Record<string, string> = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
tiles.forEach((t, i) => {
  writeFileSync(`public/art/tiles/${i + 1}.svg`, t.svg());
  manifest[`art:tile:${i + 1}`] = `art/tiles/${i + 1}.svg`;
});
writeFileSync('public/art/splash.svg', splash().svg());
manifest['art:splash:title'] = 'art/splash.svg';
writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
console.log(`Wrote ${tiles.length} tiles, the splash and ${Object.keys(manifest).length} manifest entries.`);
