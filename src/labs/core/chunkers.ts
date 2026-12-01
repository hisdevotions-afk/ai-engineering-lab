import { splitSentences } from './text';

export type ChunkStrategy = 'fixed' | 'sentence' | 'recursive';
export interface Chunk {
  index: number;
  start: number;
  end: number;
  text: string;
}

const mk = (text: string, ranges: [number, number][]): Chunk[] =>
  ranges
    .filter(([s, e]) => text.slice(s, e).trim().length > 0)
    .map(([s, e], index) => ({ index, start: s, end: e, text: text.slice(s, e) }));

/** Recua o início até o começo de uma palavra, para o overlap não cortar palavras ao meio. */
function snapBack(text: string, pos: number): number {
  let p = Math.max(0, pos);
  while (p > 0 && p < text.length && /\S/.test(text[p - 1]!) && /\S/.test(text[p]!)) p--;
  return p;
}

function withOverlap(text: string, base: [number, number][], overlap: number): [number, number][] {
  return base.map(([s, e], i) =>
    i === 0 || overlap <= 0 ? [s, e] : [snapBack(text, s - overlap), e],
  );
}

/** 1. Tamanho fixo (em caracteres), avançando `size - overlap` a cada pedaço. */
export function chunkFixed(text: string, size: number, overlap: number): Chunk[] {
  size = Math.max(10, size);
  const step = Math.max(1, size - Math.min(Math.max(0, overlap), size - 1));
  const ranges: [number, number][] = [];
  for (let s = 0; s < text.length; s += step) {
    ranges.push([s, Math.min(text.length, s + size)]);
    if (s + size >= text.length) break;
  }
  return mk(text, ranges);
}

/** 2. Por sentença: agrupa sentenças inteiras até caber em `size` caracteres. */
export function chunkSentence(text: string, size: number, overlap: number): Chunk[] {
  const base: [number, number][] = [];
  let cur: [number, number] | null = null;
  for (const s of splitSentences(text)) {
    if (cur && s.end - cur[0] > size) {
      base.push(cur);
      cur = null;
    }
    cur = cur ? [cur[0], s.end] : [s.start, s.end];
  }
  if (cur) base.push(cur);
  return mk(text, withOverlap(text, base, overlap));
}

const SEPARATORS = ['\n\n', '\n', '. ', ' '];

/** 3. Recursivo: tenta quebrar em parágrafos; o que ainda for grande quebra em linhas, sentenças, palavras. */
export function chunkRecursive(text: string, size: number, overlap: number): Chunk[] {
  const pieces: [number, number][] = [];
  const split = (s: number, e: number, level: number): void => {
    if (e - s <= size || level >= SEPARATORS.length) {
      if (e - s > size) for (let p = s; p < e; p += size) pieces.push([p, Math.min(e, p + size)]);
      else pieces.push([s, e]);
      return;
    }
    const sep = SEPARATORS[level]!;
    let from = s;
    for (let at = text.indexOf(sep, from); at !== -1 && at < e; at = text.indexOf(sep, from)) {
      split(from, Math.min(at + sep.length, e), level + 1);
      from = at + sep.length;
    }
    if (from < e) split(from, e, level + 1);
  };
  split(0, text.length, 0);
  // junta pedaços vizinhos pequenos enquanto couberem
  const merged: [number, number][] = [];
  for (const [s, e] of pieces) {
    const last = merged[merged.length - 1];
    if (last && e - last[0] <= size && last[1] === s) last[1] = e;
    else merged.push([s, e]);
  }
  return mk(text, withOverlap(text, merged, overlap));
}

export function chunkText(
  strategy: ChunkStrategy,
  text: string,
  size: number,
  overlap: number,
): Chunk[] {
  if (strategy === 'fixed') return chunkFixed(text, size, overlap);
  if (strategy === 'sentence') return chunkSentence(text, size, overlap);
  return chunkRecursive(text, size, overlap);
}
