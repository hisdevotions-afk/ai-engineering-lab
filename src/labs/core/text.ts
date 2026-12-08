/** Utilidades de texto PT-BR: normalização, tokenização e tokens aproximados. */
export const STOPWORDS = new Set(
  'a o as os um uma uns umas de do da dos das em no na nos nas por para com sem e ou que se ao aos à às é são foi ser há como mais menos já não sua seu suas seus qual quais quando onde quem meu minha me eu você'
    .split(' ')
    .map((w) => stripAccents(w)),
);

export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function tokenize(text: string, removeStop = true): string[] {
  const words = stripAccents(text.toLowerCase()).match(/[a-z0-9]+/g) ?? [];
  return removeStop ? words.filter((w) => !STOPWORDS.has(w)) : words;
}

/** Tokens aproximados (≈ 1 token a cada 4 caracteres; regra do inglês; em português costuma dar ≈ 3 caracteres por token). */
export function approxTokens(text: string): number {
  return Math.max(0, Math.ceil(text.length / 4));
}

/** Divide em sentenças mantendo as posições originais. */
export function splitSentences(text: string): { start: number; end: number; text: string }[] {
  const out: { start: number; end: number; text: string }[] = [];
  // o ponto de numeração de títulos ("2. Entrega") não encerra sentença
  // pontuação colada ao que vem depois ("R$ 1.000,00", "3.5", "site.com") não encerra sentença
  const re =
    /(?:[^.!?\n]|[.!?](?=[^\s.!?]))+(?:(?<=(?:^|\n)\d{1,2})\.[^.!?\n]+)?(?:[.!?]+|\n|$)\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0].length === 0) break;
    const t = m[0].trim();
    if (t) out.push({ start: m.index, end: m.index + m[0].trimEnd().length, text: t });
  }
  return out;
}
