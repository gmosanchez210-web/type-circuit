import { art } from '../content.ts';

/** A portrait cropped to the head and drawn as a map sprite, so every face on the map matches its VS card. */
export function MapFace({ face, label, x, y, size = 16 }: { face: string; label: string; x: number; y: number; size?: number }) {
  const pad = (16 - size) / 2;
  return (
    <div
      className="at facepix" role="img" aria-label={label}
      style={{ left: x * 16 + pad, top: y * 16 + pad, width: size, height: size, backgroundImage: `url(${art(face)})` }}
    />
  );
}
