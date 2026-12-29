import { describe, expect, it } from 'vitest';
import { glyphPath, placeholder, wrapKey } from './placeholder.ts';
import { resolveArt } from './resolve.ts';

const box = (svg: string) => /viewBox="0 0 (\d+) (\d+)"/.exec(svg)!.slice(1).map(Number);

describe('placeholder', () => {
  it('draws the same picture for a key and different ones for different keys', () => {
    expect(placeholder('art:card:one')).toBe(placeholder('art:card:one'));
    const strip = (k: string) => placeholder(k).replace(/<path.*/, '').replace(/data-key="[^"]*"/, '');
    expect(strip('art:card:one')).not.toBe(strip('art:card:two'));
  });
  it('uses the exact aspect ratio of each slot', () => {
    const ratio = (k: string) => { const [w, h] = box(placeholder(k)); return w / h; };
    expect(ratio('art:card:x')).toBe(63 / 88);
    expect(ratio('art:leader:1')).toBe(1);
    expect(ratio('art:tile:1')).toBe(1);
    expect(ratio('art:splash:title')).toBe(16 / 9);
  });
  it('prints the whole key inside the picture', () => {
    for (const [key, max] of [['art:card:a-very-long-card-name-here', 15], ['art:tile:12', 7], ['art:leader:2', 15], ['art:splash:title', 28]] as const) {
      const svg = placeholder(key);
      const lines = wrapKey(key, max);
      expect(lines.join('')).toBe(key);
      const [w, h] = box(svg);
      const print = /<path fill="[^"]+" d="([^"]+)"/.exec(svg)![1];
      expect(print.split('M').length).toBe(glyphPath(key, 0, 0).split('M').length);
      for (const [, x, y] of print.matchAll(/M(-?\d+) (-?\d+)/g)) {
        expect(Number(x)).toBeGreaterThanOrEqual(0); expect(Number(x)).toBeLessThan(w);
        expect(Number(y)).toBeGreaterThanOrEqual(0); expect(Number(y)).toBeLessThan(h);
      }
    }
  });
  it('takes a palette, and uses no <text> or outside references', () => {
    const svg = placeholder('art:card:x', { color: '#123456', dark: '#010203' });
    expect(svg).toContain('#123456');
    expect(svg).not.toMatch(/<text|<image|href/);
  });
});

describe('resolveArt', () => {
  const key = 'art:card:x';
  it('uses the manifest when it has the key', () => {
    expect(resolveArt({ [key]: 'art/cards/x.png' }, key)).toEqual({ src: 'art/cards/x.png', placeholder: false });
  });
  it('falls back to a cached placeholder when the key is missing', () => {
    const a = resolveArt({}, key);
    expect(a.placeholder).toBe(true);
    expect(a.src).toMatch(/^data:image\/svg\+xml,/);
    expect(resolveArt({}, key)).toBe(a);
    expect(resolveArt({}, key, { color: '#123456', dark: '#010203' }).src).not.toBe(a.src);
  });
  it('rejects anything that is not a local image path', () => {
    for (const bad of ['https://example.com/x.png', '//example.com/x.png', 'data:image/png;base64,AA', '/etc/x.png', '../x.png', 'art/../../x.png', 'x.js', '']) {
      expect(resolveArt({ [key]: bad }, key).placeholder).toBe(true);
    }
  });
});
