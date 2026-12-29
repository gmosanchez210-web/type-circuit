/** Turns an art key into something an <img> can show. The manifest is the only override. */
import { type ArtPalette, placeholder } from './placeholder.ts';

export interface ResolvedArt { src: string; placeholder: boolean }

/** Paths inside public/ only: no scheme, no leading slash, no climbing out. */
export const isLocalArtPath = (path: string) =>
  /^[\w-][\w./ -]*\.(svg|png|webp)$/i.test(path) && !path.split('/').includes('..');

const cache = new Map<string, ResolvedArt>();

export function resolveArt(manifest: Record<string, string>, key: string, palette?: ArtPalette): ResolvedArt {
  const path = Object.hasOwn(manifest, key) ? manifest[key] : undefined;
  if (path !== undefined && isLocalArtPath(path)) return { src: encodeURI(path), placeholder: false };
  const id = `${key}|${palette?.color ?? ''}|${palette?.dark ?? ''}`;
  let art = cache.get(id);
  if (!art) {
    art = { src: `data:image/svg+xml,${encodeURIComponent(placeholder(key, palette))}`, placeholder: true };
    cache.set(id, art);
  }
  return art;
}
