// Conteúdo gerado por LLM: formato enxuto de entrada, validação e conversão em `Concept`.
// TS puro (roda no servidor e no navegador). O LLM nunca escreve ids nem a ordem das opções.
import { buildCurriculum } from '@/engine/curriculum';
import { rng } from '@/engine/practice';
import type {
  AuditNote,
  Concept,
  DiagnosticItem,
  Level,
  Origin,
  PracticeItem,
} from '@/engine/types';
import { cid } from '@/engine/types';

export interface WireChoice {
  prompt: string;
  options: string[];
  /** Concepção errada de cada opção; `null` na correta. */
  misconceptions?: (string | null)[];
  correct: number;
  explanation: string;
  level?: Level;
}
export type WireStep =
  | { kind: 'predict'; prompt: string; options: string[]; reveal: string }
  | { kind: 'explain'; markdown: string; altMarkdown: string }
  | { kind: 'check'; item: WireChoice };
export interface WireConcept {
  id: string;
  title: string;
  summary: string;
  prerequisites: string[];
  diagnostic: WireChoice[];
  lesson: WireStep[];
  practice: { context: string; differentContext: boolean; item: WireChoice }[];
  uncertain: string[];
  /** Ideias que a lição ensina; `id` é um slug único no lote. */
  propositions: { id: string; name: string; statement: string }[];
  /** Premissas: ids do lote ou de ideias já conhecidas; a conclusão é uma ideia deste conceito. */
  chains: { premises: string[]; conclusion: string }[];
}
export interface WireBundle {
  concepts: WireConcept[];
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const SLUG = /^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/;
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Extrai o primeiro objeto JSON de um texto, tolerando cercas de código e prosa em volta. */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)?.[1] ?? text;
  const start = fenced.indexOf('{');
  const end = fenced.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Nenhum objeto JSON encontrado.');
  return JSON.parse(fenced.slice(start, end + 1));
}

class Collector {
  errors: string[] = [];
  add(path: string, msg: string) {
    if (this.errors.length < 25) this.errors.push(`${path}: ${msg}`);
  }
  str(v: unknown, path: string, min: number, max: number): string {
    if (typeof v !== 'string') {
      this.add(path, 'deve ser texto');
      return '';
    }
    const t = v.trim();
    if (t.length < min || t.length > max)
      this.add(path, `deve ter entre ${min} e ${max} caracteres (tem ${t.length})`);
    return t;
  }
}

function choice(
  v: unknown,
  path: string,
  c: Collector,
  needLevel: boolean,
  opts: { min: number; max: number } = { min: 3, max: 4 },
): WireChoice | undefined {
  if (typeof v !== 'object' || v === null) return (c.add(path, 'deve ser um objeto'), undefined);
  const o = v as Record<string, unknown>;
  const prompt = c.str(o.prompt, `${path}.prompt`, 10, 500);
  const explanation = c.str(o.explanation, `${path}.explanation`, 20, 600);
  const options: string[] = [];
  if (!Array.isArray(o.options) || o.options.length < opts.min || o.options.length > opts.max)
    c.add(`${path}.options`, `deve ser uma lista com ${opts.min} a ${opts.max} opções`);
  else o.options.forEach((x, i) => options.push(c.str(x, `${path}.options[${i}]`, 1, 220)));
  if (new Set(options.map(norm)).size !== options.length)
    c.add(`${path}.options`, 'as opções devem ser diferentes entre si');
  const correct = o.correct;
  if (
    !Number.isInteger(correct) ||
    (correct as number) < 0 ||
    (correct as number) >= options.length
  )
    c.add(`${path}.correct`, 'deve ser o índice (começando em 0) de uma opção existente');
  else {
    const right = options[correct as number]!;
    const longestOther = Math.max(...options.filter((_, i) => i !== correct).map((x) => x.length));
    if (right.length > 40 && right.length > longestOther * 1.6)
      c.add(
        `${path}.options`,
        'a opção correta é bem mais longa que as outras e se denuncia; equilibre o tamanho e o grão das opções',
      );
  }
  let misconceptions: (string | null)[] | undefined;
  if (o.misconceptions !== undefined) {
    if (!Array.isArray(o.misconceptions) || o.misconceptions.length !== options.length)
      c.add(`${path}.misconceptions`, 'deve ter uma entrada por opção (null na correta)');
    else
      misconceptions = o.misconceptions.map((m) =>
        typeof m === 'string' && m.trim() ? m.trim() : null,
      );
  }
  let level: Level | undefined;
  if (needLevel) {
    if (o.level !== 1 && o.level !== 2 && o.level !== 3)
      c.add(`${path}.level`, 'deve ser 1, 2 ou 3');
    else level = o.level;
  }
  return { prompt, options, misconceptions, correct: o.correct as number, explanation, level };
}

function lesson(v: unknown, path: string, c: Collector): WireStep[] {
  if (!Array.isArray(v)) return (c.add(path, 'deve ser uma lista'), []);
  const n = (v.length - 1) / 2;
  if (v.length < 5 || v.length > 7 || !Number.isInteger(n))
    c.add(path, 'deve ter predict + 2 a 3 pares (explain, check): 5 ou 7 passos');
  const steps: WireStep[] = [];
  v.forEach((s, i) => {
    const p = `${path}[${i}]`;
    const o = (typeof s === 'object' && s !== null ? s : {}) as Record<string, unknown>;
    const want = i === 0 ? 'predict' : i % 2 === 1 ? 'explain' : 'check';
    if (o.kind !== want) return c.add(p, `o passo ${i + 1} deve ser "${want}"`);
    if (want === 'predict') {
      const options: string[] = [];
      if (!Array.isArray(o.options) || o.options.length < 2 || o.options.length > 4)
        c.add(`${p}.options`, 'deve ter 2 a 4 opções');
      else o.options.forEach((x, j) => options.push(c.str(x, `${p}.options[${j}]`, 1, 200)));
      steps.push({
        kind: 'predict',
        prompt: c.str(o.prompt, `${p}.prompt`, 10, 400),
        options,
        reveal: c.str(o.reveal, `${p}.reveal`, 20, 600),
      });
    } else if (want === 'explain') {
      steps.push({
        kind: 'explain',
        markdown: c.str(o.markdown, `${p}.markdown`, 40, 1500),
        altMarkdown: c.str(o.altMarkdown, `${p}.altMarkdown`, 40, 1500),
      });
    } else {
      const item = choice(o.item, `${p}.item`, c, false);
      if (item) steps.push({ kind: 'check', item });
    }
  });
  return steps;
}

/** Valida a estrutura e as regras pedagógicas do lote gerado; devolve todos os erros de uma vez. */
export function parseBundle(
  raw: unknown,
  knownIds: ReadonlySet<string>,
  knownPropositions: ReadonlySet<string> = new Set(),
): Parsed<WireBundle> {
  const c = new Collector();
  const root = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const list = root.concepts;
  if (!Array.isArray(list) || list.length < 1 || list.length > 5) {
    c.add('concepts', 'deve ser uma lista com 1 a 5 conceitos (o último é o objetivo)');
    return { ok: false, errors: c.errors };
  }
  const concepts: WireConcept[] = list.map((x, i) => {
    const p = `concepts[${i}]`;
    const o = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
    const id = c.str(o.id, `${p}.id`, 3, 48);
    if (id && !SLUG.test(id)) c.add(`${p}.id`, 'deve ser um slug (a-z, 0-9 e hífen)');
    const prerequisites = Array.isArray(o.prerequisites)
      ? o.prerequisites.filter((q): q is string => typeof q === 'string')
      : (c.add(`${p}.prerequisites`, 'deve ser uma lista (pode ser vazia)'), []);
    if (prerequisites.length > 3) c.add(`${p}.prerequisites`, 'no máximo 3 pré-requisitos diretos');
    const diagnostic: WireChoice[] = [];
    if (!Array.isArray(o.diagnostic) || o.diagnostic.length < 3 || o.diagnostic.length > 4)
      c.add(`${p}.diagnostic`, 'deve ter 3 a 4 itens');
    else
      o.diagnostic.forEach((d, j) => {
        const item = choice(d, `${p}.diagnostic[${j}]`, c, true);
        if (item) diagnostic.push(item);
      });
    if (diagnostic.length && !diagnostic.some((d) => (d.level ?? 0) >= 2))
      c.add(
        `${p}.diagnostic`,
        'pelo menos um item deve ser de nível 2 ou 3 (aplicar ou diagnosticar)',
      );
    const practice: WireConcept['practice'] = [];
    if (!Array.isArray(o.practice) || o.practice.length < 2 || o.practice.length > 3)
      c.add(`${p}.practice`, 'deve ter 2 a 3 problemas');
    else {
      o.practice.forEach((q, j) => {
        const r = (typeof q === 'object' && q !== null ? q : {}) as Record<string, unknown>;
        const item = choice(r.item, `${p}.practice[${j}].item`, c, false);
        if (item)
          practice.push({
            context: c.str(r.context, `${p}.practice[${j}].context`, 3, 80),
            differentContext: r.differentContext === true,
            item,
          });
      });
      if (!practice.some((q) => q.differentContext))
        c.add(`${p}.practice`, 'pelo menos um problema deve ter differentContext = true');
    }
    return {
      id,
      title: c.str(o.title, `${p}.title`, 3, 80),
      summary: c.str(o.summary, `${p}.summary`, 20, 300),
      prerequisites,
      diagnostic,
      lesson: lesson(o.lesson, `${p}.lesson`, c),
      practice,
      uncertain: Array.isArray(o.uncertain)
        ? o.uncertain
            .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
            .slice(0, 8)
        : [],
      ...ideas(o, p, c),
    };
  });

  const propIds = concepts.flatMap((x) => x.propositions.map((q) => q.id));
  if (new Set(propIds).size !== propIds.length)
    c.add('concepts', 'os ids das proposições devem ser únicos no lote');
  concepts.forEach((x, i) =>
    x.chains.forEach((ch, j) => {
      const p = `concepts[${i}].chains[${j}]`;
      if (!x.propositions.some((q) => q.id === ch.conclusion))
        c.add(`${p}.conclusion`, 'deve ser uma proposição deste mesmo conceito');
      for (const q of ch.premises)
        if (q === ch.conclusion) c.add(`${p}.premises`, 'a conclusão não pode ser premissa');
        else if (!propIds.includes(q) && !knownPropositions.has(q))
          c.add(`${p}.premises`, `"${q}" não existe: use um id de proposição do lote ou da lista`);
    }),
  );

  const ids = concepts.map((x) => x.id);
  if (new Set(ids).size !== ids.length) c.add('concepts', 'os ids dos conceitos devem ser únicos');
  concepts.forEach((x, i) => {
    for (const q of x.prerequisites) {
      if (q === x.id)
        c.add(`concepts[${i}].prerequisites`, 'um conceito não pode exigir a si mesmo');
      else if (!ids.includes(q) && !knownIds.has(q))
        c.add(
          `concepts[${i}].prerequisites`,
          `"${q}" não existe: use um id do lote ou da lista de conhecidos`,
        );
    }
  });
  if (c.errors.length === 0) {
    // todo conceito do lote precisa servir ao objetivo (o último), direta ou indiretamente
    const byId = new Map(concepts.map((x) => [x.id, x]));
    const reach = new Set<string>();
    const walk = (id: string) => {
      if (reach.has(id) || !byId.has(id)) return;
      reach.add(id);
      byId.get(id)!.prerequisites.forEach(walk);
    };
    walk(concepts[concepts.length - 1]!.id);
    const orphans = ids.filter((id) => !reach.has(id));
    if (orphans.length)
      c.add('concepts', `fora do caminho do objetivo (último conceito): ${orphans.join(', ')}`);
  }
  return c.errors.length ? { ok: false, errors: c.errors } : { ok: true, value: { concepts } };
}

const PROP_ID = /^[a-z0-9][a-z0-9-]{0,46}[a-z0-9]$/;

function ideas(o: Record<string, unknown>, p: string, c: Collector) {
  const propositions: WireConcept['propositions'] = [];
  if (!Array.isArray(o.propositions) || o.propositions.length < 2 || o.propositions.length > 6)
    c.add(`${p}.propositions`, 'deve ter 2 a 6 proposições');
  else
    o.propositions.forEach((q, j) => {
      const r = (typeof q === 'object' && q !== null ? q : {}) as Record<string, unknown>;
      const id = c.str(r.id, `${p}.propositions[${j}].id`, 2, 48);
      if (id && !PROP_ID.test(id)) c.add(`${p}.propositions[${j}].id`, 'deve ser um slug');
      propositions.push({
        id,
        name: c.str(r.name, `${p}.propositions[${j}].name`, 2, 80),
        statement: c.str(r.statement, `${p}.propositions[${j}].statement`, 10, 400),
      });
    });
  const chains: WireConcept['chains'] = [];
  if (o.chains !== undefined && !Array.isArray(o.chains))
    c.add(`${p}.chains`, 'deve ser uma lista (pode ser vazia)');
  else
    (o.chains ?? []).forEach((q: unknown, j: number) => {
      const r = (typeof q === 'object' && q !== null ? q : {}) as Record<string, unknown>;
      const premises = Array.isArray(r.premises)
        ? r.premises.filter((x): x is string => typeof x === 'string')
        : [];
      if (premises.length === 0)
        c.add(`${p}.chains[${j}].premises`, 'deve ter pelo menos uma premissa');
      chains.push({
        premises,
        conclusion: c.str(r.conclusion, `${p}.chains[${j}].conclusion`, 2, 48),
      });
    });
  return { propositions, chains };
}

/** Embaralha as opções com semente fixa (elimina o viés de posição do modelo) e remapeia o gabarito. */
export function shuffleChoice(item: WireChoice, seed: string): WireChoice {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = rng(h);
  const order = item.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return {
    ...item,
    options: order.map((i) => item.options[i]!),
    misconceptions: item.misconceptions
      ? order.map((i) => item.misconceptions![i] ?? null)
      : undefined,
    correct: order.indexOf(item.correct),
  };
}

const letter = (i: number) => String.fromCharCode(97 + i);

function toItem(id: string, w: WireChoice): Extract<DiagnosticItem, { kind: 'choice' }> {
  const s = shuffleChoice(w, id);
  return {
    id,
    kind: 'choice',
    prompt: s.prompt,
    options: s.options.map((text, i) => ({
      id: letter(i),
      text,
      misconception: s.misconceptions?.[i] ?? undefined,
    })),
    correct: letter(s.correct),
    explanation: s.explanation,
    ...(w.level ? { level: w.level } : {}),
  };
}

export interface BuildContext {
  topic: string;
  model: string;
  now: number;
  audit: Origin['audit'];
  core: Concept[];
}

/** Converte o lote validado em `Concept`s e confere a DAG junto com o núcleo. Lança se inválida. */
export function toConcepts(
  bundle: WireBundle,
  ctx: BuildContext,
): { concepts: Concept[]; goal: string } {
  const idOf = (slug: string) => `ia-${slug}`;
  const slugs = new Set(bundle.concepts.map((x) => x.id));
  // ideias geradas ganham prefixo próprio; ids de ideias do núcleo passam como estão
  const props = new Set(bundle.concepts.flatMap((x) => x.propositions.map((q) => q.id)));
  const propOf = (id: string) => (props.has(id) ? `ia:${id}` : id);
  const concepts = bundle.concepts.map((w): Concept => {
    const id = idOf(w.id);
    const practice: PracticeItem[] = w.practice.map((q, i) => {
      const item = toItem(`${id}-p${i + 1}`, q.item);
      return { id: item.id, context: q.context, differentContext: q.differentContext, item };
    });
    let checks = 0;
    return {
      id: cid(id),
      title: w.title,
      summary: w.summary,
      prerequisites: w.prerequisites.map((p) => cid(slugs.has(p) ? idOf(p) : p)),
      diagnostic: w.diagnostic.map((d, i) => toItem(`${id}-d${i + 1}`, d)),
      lesson: w.lesson.map((s) => {
        if (s.kind === 'predict')
          return {
            kind: 'predict',
            prompt: s.prompt,
            options: s.options.map((text, i) => ({ id: letter(i), text })),
            reveal: s.reveal,
          };
        if (s.kind === 'explain')
          return { kind: 'explain', markdown: s.markdown, altMarkdown: s.altMarkdown };
        return { kind: 'check', item: toItem(`${id}-c${++checks}`, s.item) };
      }),
      practice,
      propositions: w.propositions.map((q) => ({ ...q, id: propOf(q.id) })),
      chains: w.chains.map((ch) => ({
        premises: ch.premises.map(propOf),
        conclusion: propOf(ch.conclusion),
      })),
      origin: {
        kind: 'open',
        topic: ctx.topic,
        model: ctx.model,
        generatedAt: ctx.now,
        audit: ctx.audit,
        uncertain: w.uncertain,
      },
    };
  });
  // lança em ciclo ou pré-requisito inexistente; o lote novo substitui conceitos de mesmo id
  const fresh = new Set(concepts.map((x) => x.id));
  buildCurriculum([...ctx.core.filter((x) => !fresh.has(x.id)), ...concepts]);
  return { concepts, goal: concepts[concepts.length - 1]!.id };
}

export type { AuditNote };
