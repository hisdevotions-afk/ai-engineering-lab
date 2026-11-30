import { normalize } from './vec';
import { stripAccents } from './text';

/**
 * Embedding DIDÁTICO por hashing de n-gramas de caracteres.
 * Frases com palavras/pedaços de palavras em comum ficam próximas. NÃO entende sentido:
 * "carro" e "automóvel" não se parecem. Modelos reais aprendem isso com dados.
 */
export const HASH_DIMS = 256;

function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function hashEmbed(text: string, dims = HASH_DIMS): number[] {
  const v = new Array<number>(dims).fill(0);
  const words = stripAccents(text.toLowerCase()).match(/[a-z0-9]+/g) ?? [];
  for (const w of words) {
    const padded = `<${w}>`;
    for (const n of [3, 4]) {
      for (let i = 0; i + n <= padded.length; i++) {
        const h = fnv1a(padded.slice(i, i + n));
        v[h % dims]! += (h >>> 16) & 1 ? 1 : -1;
      }
    }
  }
  return normalize(v);
}
