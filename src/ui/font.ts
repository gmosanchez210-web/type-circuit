/** Two original bitmap fonts, drawn for this project. Rows are strings; # is ink. */
type Glyph = string[];
const parse = (src: string, rows: number): Record<string, Glyph> => Object.fromEntries(
  src.trim().split('\n').map((line) => {
    const [key, body] = [line[0], line.slice(2).trim().split(' ')];
    const w = body[0].length;
    return [key, [...body, ...Array<string>(rows - body.length).fill('.'.repeat(w))]];
  }),
);

/** Mixed case. 6px capitals, 4px x-height, 2px descender. */
const BODY = parse(`
A .##. #..# #..# #### #..# #..#
B ###. #..# ###. #..# #..# ###.
C .### #... #... #... #... .###
D ###. #..# #..# #..# #..# ###.
E #### #... ###. #... #... ####
F #### #... ###. #... #... #...
G .### #... #.## #..# #..# .###
H #..# #..# #### #..# #..# #..#
I ### .#. .#. .#. .#. ###
J ..## ...# ...# ...# #..# .##.
K #..# #.#. ##.. ##.. #.#. #..#
L #... #... #... #... #... ####
M #...# ##.## #.#.# #.#.# #...# #...#
N #..# ##.# ##.# #.## #.## #..#
O .##. #..# #..# #..# #..# .##.
P ###. #..# #..# ###. #... #...
Q .##. #..# #..# #..# #.#. .#.#
R ###. #..# #..# ###. #.#. #..#
S .### #... .##. ...# ...# ###.
T ##### ..#.. ..#.. ..#.. ..#.. ..#..
U #..# #..# #..# #..# #..# .##.
V #...# #...# #...# .#.#. .#.#. ..#..
W #...# #...# #.#.# #.#.# ##.## #...#
X #..# #..# .##. .##. #..# #..#
Y #...# .#.#. ..#.. ..#.. ..#.. ..#..
Z #### ...# ..#. .#.. #... ####
a .... .... .### #..# #..# .###
b #... #... ###. #..# #..# ###.
c ... ... .## #.. #.. .##
d ...# ...# .### #..# #..# .###
e .... .... .##. #### #... .###
f .## #.. ### #.. #.. #..
g .... .... .### #..# #..# .### ...# ###.
h #... #... ###. #..# #..# #..#
i # . # # # #
j .# .. .# .# .# .# .# #.
k #... #... #.#. ##.. ##.. #.#.
l # # # # # #
m ..... ..... ####. #.#.# #.#.# #.#.#
n .... .... ###. #..# #..# #..#
o .... .... .##. #..# #..# .##.
p .... .... ###. #..# #..# ###. #... #...
q .... .... .### #..# #..# .### ...# ...#
r ... ... #.# ##. #.. #..
s .... .... .### ##.. ..## ###.
t .#. .#. ### .#. .#. .##
u .... .... #..# #..# #..# .###
v ... ... #.# #.# #.# .#.
w ..... ..... #.#.# #.#.# #.#.# .#.#.
x ... ... #.# .#. .#. #.#
y .... .... #..# #..# #..# .### ...# ###.
z .... .... #### ..#. .#.. ####
0 .##. #..# #.## ##.# #..# .##.
1 .#. ##. .#. .#. .#. ###
2 .##. #..# ...# ..#. .#.. ####
3 ###. ...# .##. ...# ...# ###.
4 #..# #..# #..# #### ...# ...#
5 #### #... ###. ...# ...# ###.
6 .##. #... ###. #..# #..# .##.
7 #### ...# ..#. ..#. .#.. .#..
8 .##. #..# .##. #..# #..# .##.
9 .##. #..# #..# .### ...# .##.
. . . . . . #
, .. .. .. .. .# .# #.
: . . # . . #
; .. .. .# .. .. .# #.
! # # # # . #
? ###. ...# .##. .#.. .... .#..
' # # . . . .
" #.# #.# ... ... ... ...
- ... ... ... ### ... ...
+ ... .#. ### .#. ... ...
= ... ### ... ### ... ...
/ ..# ..# .#. .#. #.. #..
( .# #. #. #. #. .#
) #. .# .# .# .# #.
% #..# ...# ..#. .#.. #... #..#
& .#.. #.#. .#.. #.#. #..# .##.
* ... #.# .#. #.# ... ...
> #.. .#. ..# ..# .#. #..
< ..# .#. #.. #.. .#. ..#
_ .... .... .... .... .... ####
# .#.#. ##### .#.#. .#.#. ##### .#.#.
é ..#.. ..... .###. ##### #.... .#### ..... .....
♀ .###. #...# #...# .###. ..#.. .###. ..#.. ..#..
`, 8);

/** 3x5 capitals for counters and labels. */
const TINY = parse(`
A .#. #.# ### #.# #.#
B ##. #.# ##. #.# ##.
C .## #.. #.. #.. .##
D ##. #.# #.# #.# ##.
E ### #.. ##. #.. ###
F ### #.. ##. #.. #..
G .## #.. #.# #.# .##
H #.# #.# ### #.# #.#
I # # # # #
J ..# ..# ..# #.# .#.
K #.# #.# ##. #.# #.#
L #.. #.. #.. #.. ###
M #...# ##.## #.#.# #...# #...#
N #..# ##.# #.## #..# #..#
O ### #.# #.# #.# ###
P ### #.# ### #.. #..
Q ### #.# #.# ### ..#
R ##. #.# ##. #.# #.#
S .## #.. .#. ..# ##.
T ### .#. .#. .#. .#.
U #.# #.# #.# #.# ###
V #.# #.# #.# #.# .#.
W #...# #...# #.#.# ##.## #...#
X #.# #.# .#. #.# #.#
Y #.# #.# .#. .#. .#.
Z ### ..# .#. #.. ###
0 ### #.# #.# #.# ###
1 .# ## .# .# .#
2 ##. ..# .#. #.. ###
3 ##. ..# .#. ..# ##.
4 #.# #.# ### ..# ..#
5 ### #.. ##. ..# ##.
6 .## #.. ### #.# ###
7 ### ..# ..# .#. .#.
8 ### #.# ### #.# ###
9 ### #.# ### ..# ##.
. . . . . #
, .. .. .. .# #.
: . # . # .
! # # # . #
? ##. ..# .#. ... .#.
' # # . . .
- ... ... ### ... ...
+ ... .#. ### .#. ...
/ ..# ..# .#. #.. #..
( .# #. #. #. .#
) #. .# .# .# #.
% #.# ..# .#. #.. #.#
* ... #.# .#. #.# ...
> #.. .#. ..# .#. #..
< ..# .#. #.. .#. ..#
= ... ### ... ### ...
& .#. #.. .## #.# .##
_ ... ... ... ... ###
É ..#. ###. #... ##.. ###.
♀ .#. #.# .#. ### .#.
`, 5);

export type FontName = 'body' | 'tiny';
const FONTS = { body: { glyphs: BODY, h: 8, line: 9, space: 3 }, tiny: { glyphs: TINY, h: 5, line: 7, space: 2 } };

const fold = (text: string, font: FontName) => {
  // A character the font draws itself keeps its shape (é, ♀); everything else loses its accents.
  const kept = [...text].map((ch) => (FONTS[font].glyphs[ch] ? ch : ch.normalize('NFD').replace(/\p{M}/gu, ''))).join('');
  const plain = kept.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/×/g, 'x');
  return font === 'tiny' ? plain.toUpperCase() : plain;
};
const glyph = (font: FontName, ch: string) => FONTS[font].glyphs[ch] ?? FONTS[font].glyphs['?'];

export function measure(text: string, font: FontName = 'body'): number {
  let w = 0;
  for (const ch of fold(text, font)) w += ch === ' ' ? FONTS[font].space + 1 : glyph(font, ch)[0].length + 1;
  return Math.max(0, w - 1);
}

export function wrap(text: string, width: number, font: FontName = 'body'): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && measure(next, font) > width) { out.push(line); line = word; } else line = next;
    }
    out.push(line);
  }
  return out;
}

export function clip(text: string, width: number, font: FontName = 'body'): string {
  if (measure(text, font) <= width) return text;
  let t = text;
  while (t && measure(`${t}.`, font) > width) t = t.slice(0, -1);
  return `${t.trimEnd()}.`;
}

/** One SVG path for a block of lines, merging horizontal runs. */
export function layout(lines: string[], font: FontName, align: 'left' | 'center' | 'right' = 'left') {
  const f = FONTS[font];
  const widths = lines.map((l) => measure(l, font));
  const width = Math.max(1, ...widths);
  let d = '';
  lines.forEach((line, i) => {
    let x = align === 'left' ? 0 : Math.floor((width - widths[i]) / (align === 'center' ? 2 : 1));
    for (const ch of fold(line, font)) {
      if (ch === ' ') { x += f.space + 1; continue; }
      const g = glyph(font, ch);
      g.forEach((row, y) => {
        for (const m of row.matchAll(/#+/g)) d += `M${x + m.index} ${i * f.line + y}h${m[0].length}v1h-${m[0].length}z`;
      });
      x += g[0].length + 1;
    }
  });
  return { d, width, height: (lines.length - 1) * f.line + f.h };
}
